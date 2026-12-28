#!/usr/bin/env python3
"""智能增量发布：自动判断改动范围（学生端前端 / 管理后台前端 / 后端接口 / 数据 / 音频）。

用法:
    python scripts/deploy_remote.py                  # 自动判断（推荐，对比远端上次发布 SHA）
    python scripts/deploy_remote.py --dry-run        # 只打印判定结果、动作与文件清单
    python scripts/deploy_remote.py --mode frontend  # 强制仅发布学生端前端（不重启容器）
    python scripts/deploy_remote.py --mode admin     # 强制仅发布管理后台前端（不重启容器）
    python scripts/deploy_remote.py --mode backend   # 强制仅发布后端接口并重建容器
    python scripts/deploy_remote.py --mode full      # 强制全量发布（含前端构建与容器重建）
    python scripts/deploy_remote.py --sync-only      # 只同步不重建容器
    python scripts/deploy_remote.py --verify-only    # 只做线上验证
    python scripts/deploy_remote.py --skip-audio     # 强制跳过音频增量同步
    python scripts/deploy_remote.py --no-local-build # 复用本地已有 dist / admin-dist

说明:
- 配合 docker-compose.yml 的 frontend/dist 与 frontend/admin-dist 只读挂载，
  只改前端或管理后台时，本地构建并原子替换远端静态目录，完全不重启 backend 容器（零中断、秒级生效）。
- 配置在 .deploy.json，登录用 SSH 私钥，不存密码。
"""
import argparse
import io
import json
import shutil
import subprocess
import sys
import tarfile
import time
import urllib.parse
from pathlib import Path

quote = urllib.parse.quote

ROOT = Path(__file__).resolve().parent.parent

# paramiko 装在 .workbuddy/pytools，避开系统 Python 与 C 盘空间不足
_pytools = ROOT / ".workbuddy" / "pytools"
if _pytools.is_dir() and str(_pytools) not in sys.path:
    sys.path.insert(0, str(_pytools))

try:
    import paramiko
except ImportError:
    sys.exit("缺少 paramiko：请先执行 python -m pip install --target .workbuddy/pytools paramiko")


LAST_SHA_REL = ".deploy-backup/last_deployed_sha"
BACKEND_TRIGGER_FILES = {
    "Dockerfile",
    "docker-compose.yml",
    "Caddyfile",
    "package.json",
    "package-lock.json",
    ".dockerignore",
}
BACKEND_TRIGGER_PREFIXES = (
    "backend/server/",
    "scripts/",
    "shared/",
    "frontend/src/data/",
)
IGNORE_PREFIXES = ("doc/", ".agents/", ".workbuddy/", "deploy/", "smoke-shots/")
IGNORE_FILES = {".gitignore", ".env.example", "README.md", "DEPLOY.md", "capacitor.config.json"}


def load_config():
    cfg_path = ROOT / ".deploy.json"
    if not cfg_path.exists():
        sys.exit(f"找不到配置文件 {cfg_path}")
    cfg = json.loads(cfg_path.read_text(encoding="utf-8"))
    key = Path(cfg["keyPath"])
    if not key.is_absolute():
        key = ROOT / key
    cfg["keyPath"] = str(key)
    return cfg


def run_local(cmd):
    print(f"$ {' '.join(cmd)}", flush=True)
    r = subprocess.run(cmd, cwd=ROOT)
    if r.returncode != 0:
        sys.exit(f"本地命令失败（exit={r.returncode}）：{' '.join(cmd)}")


def git_output(args):
    r = subprocess.run(["git", *args], cwd=ROOT, capture_output=True, text=True, encoding="utf-8", errors="replace")
    if r.returncode != 0:
        return None
    return r.stdout.strip()


def get_head_sha():
    return git_output(["rev-parse", "HEAD"]) or ""


def get_changed_files_since(base_sha):
    """返回相对 base_sha 到 HEAD 的变更文件路径列表；若 base_sha 无效则返回 None。"""
    if not base_sha or git_output(["cat-file", "-t", base_sha]) != "commit":
        return None
    out = git_output(["-c", "core.quotepath=false", "diff", "--name-only", f"{base_sha}..HEAD"])
    if out is None:
        return None
    return sorted({line.strip().replace("\\", "/") for line in out.splitlines() if line.strip()})


def classify_changes(paths):
    """把变更文件路径分类为独立的发布动作集合。"""
    result = {
        "frontend": False,
        "admin": False,
        "backend": False,
        "data": False,
        "audio": False,
        "ignored": [],
        "matched": {
            "frontend": [],
            "admin": [],
            "backend": [],
            "data": [],
            "audio": [],
        },
    }
    for raw in paths:
        p = raw.strip().replace("\\", "/").lstrip("./")
        if not p:
            continue
        if p.startswith(IGNORE_PREFIXES) or p in IGNORE_FILES or p.endswith(".md"):
            result["ignored"].append(p)
            continue
        if p.startswith("backend/audio/"):
            result["audio"] = True
            result["matched"]["audio"].append(p)
            continue
        if p.startswith("backend/data/"):
            result["data"] = True
            result["matched"]["data"].append(p)
            continue
        if p.startswith("frontend/admin/"):
            result["admin"] = True
            result["matched"]["admin"].append(p)
            continue
        if p in BACKEND_TRIGGER_FILES or p.startswith(BACKEND_TRIGGER_PREFIXES):
            result["backend"] = True
            result["matched"]["backend"].append(p)
            # frontend/src/data/ 与 shared/ 同时被学生端构建消费
            if p.startswith("frontend/src/data/") or p.startswith("shared/"):
                result["frontend"] = True
                result["matched"]["frontend"].append(p)
            if p.startswith("shared/"):
                result["admin"] = True
                result["matched"]["admin"].append(p)
            continue
        if p.startswith("frontend/"):
            result["frontend"] = True
            result["matched"]["frontend"].append(p)
            continue
        # 未识别的代码/配置文件保守归入后端，避免漏发
        result["backend"] = True
        result["matched"]["backend"].append(p)
    return result


def plan_from_mode(mode, last_sha=None):
    """根据 mode 或自动 diff 生成发布计划。"""
    if mode != "auto":
        return {
            "reason": f"手动指定 --mode {mode}",
            "frontend": mode in ("frontend", "full"),
            "admin": mode in ("admin", "full"),
            "backend": mode in ("backend", "full"),
            "data": mode in ("backend", "full"),
            "audio": mode == "full",
            "matched": {},
            "ignored": [],
        }

    if not last_sha:
        return {
            "reason": "远端尚无上次发布 SHA，首次执行全量发布",
            "frontend": True,
            "admin": True,
            "backend": True,
            "data": True,
            "audio": False,
            "matched": {},
            "ignored": [],
        }

    changed = get_changed_files_since(last_sha)
    if changed is None:
        return {
            "reason": f"无法定位远端基线提交 {last_sha[:8]}，回退全量发布",
            "frontend": True,
            "admin": True,
            "backend": True,
            "data": True,
            "audio": False,
            "matched": {},
            "ignored": [],
        }

    head_sha = get_head_sha()
    if not changed and last_sha == head_sha:
        return {
            "reason": f"HEAD ({head_sha[:7]}) 与线上已发布版本一致，无代码改动",
            "frontend": False,
            "admin": False,
            "backend": False,
            "data": False,
            "audio": False,
            "matched": {},
            "ignored": [],
        }

    c = classify_changes(changed)
    if not any([c["frontend"], c["admin"], c["backend"], c["data"], c["audio"]]):
        return {
            "reason": f"自 {last_sha[:7]} 起仅改动文档/忽略文件（{len(c['ignored'])} 个），无需发布",
            "frontend": False,
            "admin": False,
            "backend": False,
            "data": False,
            "audio": False,
            "matched": c["matched"],
            "ignored": c["ignored"],
        }

    parts = [name for name in ("frontend", "admin", "backend", "data", "audio") if c[name]]
    return {
        "reason": f"自 {last_sha[:7]}..{head_sha[:7]} 自动判定为：{' + '.join(parts)}",
        "frontend": c["frontend"],
        "admin": c["admin"],
        "backend": c["backend"],
        "data": c["data"],
        "audio": c["audio"],
        "matched": c["matched"],
        "ignored": c["ignored"],
    }


def collect_files(cfg):
    """收集要上传的源码文件（排除构建产物、数据、依赖）。"""
    exclude_dirs = {e.strip("/") for e in cfg.get("exclude", []) if "/" not in e.strip("/")}
    exclude_paths = {e.strip("/") for e in cfg.get("exclude", []) if "/" in e.strip("/")}

    def is_excluded(rel):
        parts = rel.split("/")
        if parts[0] in exclude_dirs:
            return True
        for i in range(1, len(parts)):
            if "/".join(parts[:i + 1]) in exclude_paths:
                return True
        return rel.endswith((".log", ".pyc"))

    files = []
    for name in cfg.get("syncFiles", []):
        p = ROOT / name
        if p.is_file():
            files.append(name)
    for top in cfg.get("syncDirs", []):
        base = ROOT / top
        if not base.exists():
            continue
        for p in base.rglob("*"):
            if not p.is_file():
                continue
            rel = p.relative_to(ROOT).as_posix()
            if not is_excluded(rel):
                files.append(rel)
    return sorted(set(files))


def build_tarball(files):
    buf = io.BytesIO()
    with tarfile.open(fileobj=buf, mode="w:gz", compresslevel=6) as tf:
        for rel in files:
            p = ROOT / rel
            info = tf.gettarinfo(str(p), arcname=rel)
            info.uid = info.gid = 0
            info.uname = info.gname = "root"
            with open(p, "rb") as fh:
                tf.addfile(info, fh)
    buf.seek(0)
    return buf.read()


def build_dir_tarball(local_dir, arc_prefix):
    buf = io.BytesIO()
    with tarfile.open(fileobj=buf, mode="w:gz", compresslevel=6) as tf:
        for p in sorted(local_dir.rglob("*")):
            if not p.is_file():
                continue
            rel = p.relative_to(local_dir).as_posix()
            arc = f"{arc_prefix}/{rel}"
            info = tf.gettarinfo(str(p), arcname=arc)
            info.uid = info.gid = 0
            info.uname = info.gname = "root"
            with open(p, "rb") as fh:
                tf.addfile(info, fh)
    buf.seek(0)
    return buf.read()


def connect(cfg):
    client = paramiko.SSHClient()
    client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
    try:
        pkey = paramiko.Ed25519Key.from_private_key_file(cfg["keyPath"])
    except paramiko.SSHException:
        pkey = paramiko.RSAKey.from_private_key_file(cfg["keyPath"])
    client.connect(
        cfg["host"], port=int(cfg.get("port", 22)), username=cfg["user"], pkey=pkey,
        timeout=25, banner_timeout=25, auth_timeout=25,
    )
    return client


def run_remote(client, script, timeout=1800):
    chan = client.get_transport().open_session()
    chan.settimeout(timeout)
    chan.exec_command("bash -s")
    chan.sendall(script.encode("utf-8"))
    chan.shutdown_write()
    out, err = b"", b""
    while True:
        if chan.recv_ready():
            out += chan.recv(65536)
        if chan.recv_stderr_ready():
            err += chan.recv_stderr(65536)
        if chan.exit_status_ready() and not chan.recv_ready() and not chan.recv_stderr_ready():
            break
        if chan.closed:
            break
    code = chan.recv_exit_status()
    return code, out.decode("utf-8", "replace"), err.decode("utf-8", "replace")


def read_remote_last_sha(cfg, client):
    code, out, _ = run_remote(client, f"cat {cfg['remoteDir']}/{LAST_SHA_REL} 2>/dev/null || true")
    return out.strip() if code == 0 else ""


def write_remote_last_sha(cfg, client, sha):
    if not sha:
        return
    run_remote(client, f"mkdir -p {cfg['remoteDir']}/.deploy-backup && printf '%s' '{sha}' > {cfg['remoteDir']}/{LAST_SHA_REL}")
    print(f"[基线] 已记录线上版本 SHA: {sha[:7]}", flush=True)


def upload(client, payload, filename):
    remote_tmp = f"/tmp/{filename}"
    sftp = client.open_sftp()
    with sftp.open(remote_tmp, "wb") as f:
        f.write(payload)
    sftp.close()
    print(f"[上传] {len(payload) / 1024:.0f} KB -> {remote_tmp}", flush=True)
    return remote_tmp


def build_local_dist(need_frontend, need_admin):
    npm_bin = shutil.which("npm") or "npm"
    if need_frontend and need_admin:
        print("[本地构建] 学生端 + 管理后台 (npm run build:all)", flush=True)
        run_local([npm_bin, "run", "build:all"])
    elif need_frontend:
        print("[本地构建] 仅学生端前端 (npm run build)", flush=True)
        run_local([npm_bin, "run", "build"])
    elif need_admin:
        print("[本地构建] 仅管理后台前端 (npm run build:admin)", flush=True)
        run_local([npm_bin, "run", "build:admin"])


def do_sync_static_dir(cfg, client, local_rel, label, ts):
    """原子替换远端前端静态目录（先解压到 staging，再切换并保留上一份备份）。"""
    local_dir = ROOT / local_rel
    if not (local_dir / "index.html").is_file():
        sys.exit(f"缺少构建产物 {local_dir / 'index.html'}，请先构建或移除 --no-local-build")
    name = local_dir.name
    payload = build_dir_tarball(local_dir, name)
    remote_tmp = upload(client, payload, f"xiaobu-{name}-{ts}.tar.gz")
    script = f"""set -e
cd {cfg['remoteDir']}
mkdir -p .deploy-backup frontend
rm -rf frontend/.{name}.new
mkdir -p frontend/.{name}.new
tar -xzf {remote_tmp} -C frontend/.{name}.new --strip-components=1
rm -f {remote_tmp}
if [ -d "frontend/{name}" ]; then
  rm -rf ".deploy-backup/{name}.prev"
  mv "frontend/{name}" ".deploy-backup/{name}.prev"
fi
mv "frontend/.{name}.new" "frontend/{name}"
chmod -R a+rX "frontend/{name}"
echo "{label} 已原子更新（无需重启后端容器）"
"""
    code, out, err = run_remote(client, script)
    print(out.strip(), flush=True)
    if err.strip():
        print("[stderr]", err.strip()[:1000])
    if code != 0:
        sys.exit(f"{label} 同步失败，exit={code}")


def do_sync_data(cfg, client, ts):
    """后台题库上传，先备份远端。"""
    local = ROOT / "backend" / "data" / "curriculum.json"
    if not local.is_file():
        print("[跳过] 后台题库文件不存在")
        return
    sftp = client.open_sftp()
    sftp.put(str(local), f"{cfg['remoteDir']}/backend/data/curriculum.json")
    sftp.close()
    run_remote(client, f"cp -f {cfg['remoteDir']}/backend/data/curriculum.json {cfg['remoteDir']}/.deploy-backup/curriculum-{ts}.json 2>/dev/null || true")
    print("[同步] 后台题库 curriculum.json 已上传", flush=True)


def do_sync_audio(cfg, client, ts):
    """音频增量：只传远端缺失的 mp3 + manifest.json。"""
    local_dir = ROOT / "backend" / "audio"
    manifest_path = local_dir / "manifest.json"
    if not manifest_path.is_file():
        print("[跳过] 音频 manifest 不存在")
        return
    code, out, _ = run_remote(client, f"find {cfg['remoteDir']}/backend/audio -maxdepth 1 -name '*.mp3' -printf '%f\\n' 2>/dev/null | sort")
    remote_names = set(out.split())
    local_mp3s = sorted(p for p in local_dir.glob("*.mp3") if p.is_file())
    missing = [p for p in local_mp3s if p.name not in remote_names]
    print(f"[音频] 本地 {len(local_mp3s)} / 远端 {len(remote_names)} / 缺失 {len(missing)}", flush=True)

    buf = io.BytesIO()
    with tarfile.open(fileobj=buf, mode="w:gz", compresslevel=6) as tf:
        for p in missing:
            tf.add(str(p), arcname=f"audio/{p.name}")
        tf.add(str(manifest_path), arcname="audio/manifest.json")
    tmp = upload(client, buf.getvalue(), f"xiaobu-audio-{ts}.tar.gz")
    code, out, err = run_remote(client, f"""set -e
cd {cfg['remoteDir']}
mkdir -p .deploy-backup
cp -f backend/audio/manifest.json .deploy-backup/manifest-{ts}.json 2>/dev/null || true
tar -xzf {tmp} -C backend
rm -f {tmp}
echo "音频已更新：$(ls backend/audio/*.mp3 | wc -l) 个 mp3"
""")
    print(out.strip(), flush=True)
    if err.strip():
        print("[stderr]", err.strip()[:500])
    if code != 0:
        sys.exit(f"音频同步失败 exit={code}")


def do_sync(cfg, client, files, ts):
    payload = build_tarball(files)
    remote_tmp = upload(client, payload, f"xiaobu-src-{ts}.tar.gz")
    script = f"""set -e
cd {cfg['remoteDir']}
mkdir -p .deploy-backup
tar -xzf {remote_tmp} -C {cfg['remoteDir']}
rm -f {remote_tmp}
echo "源码已解压（{len(files)} 个文件）"
"""
    code, out, err = run_remote(client, script)
    print(out.strip(), flush=True)
    if err.strip():
        print("[stderr]", err.strip()[:1000])
    if code != 0:
        sys.exit(f"同步失败，exit={code}")


def do_build(cfg, client):
    compose = cfg.get("composeCmd", "docker-compose")
    service = cfg.get("service", "backend")
    script = f"""set -e
cd {cfg['remoteDir']}
echo "== 重新构建镜像并强制替换容器（{compose}） =="
{compose} up -d --build --force-recreate {service} 2>&1 | tail -12
echo "== 等待健康检查 =="
ok=0
for i in $(seq 1 40); do
  if curl -sf -m 3 {cfg['healthUrl']} >/dev/null 2>&1; then ok=1; break; fi
  sleep 2
done
if [ "$ok" != "1" ]; then echo "健康检查超时，最近日志："; {compose} logs --tail 40 {service} 2>&1; exit 1; fi
curl -s -m 5 {cfg['healthUrl']}; echo
"""
    code, out, err = run_remote(client, script, timeout=3600)
    print(out.strip(), flush=True)
    if err.strip():
        print("[stderr]", err.strip()[:1000])
    if code != 0:
        sys.exit(f"构建/启动失败，exit={code}")


def do_verify(cfg, client, verify_audio=True):
    public = cfg["publicUrl"].rstrip("/")
    audio_block = ""
    if verify_audio:
        audio_chars = ["爱", "祖", "读", "吧", "天", "地", "人", "两", "条", "宽", "丽", "哥", "反", "村", "拿", "游"]
        audio_lines = "\n".join(
            f"printf '%s -> ' '/audio/hz_{quote(c)}.mp3'; curl -s -o /dev/null -w '%{{http_code}}\\n' -m 15 \"{public}/audio/hz_{quote(c)}.mp3\""
            for c in audio_chars
        )
        audio_block = f'echo "== 音频抽检 =="\n{audio_lines}'
    script = f"""set -e
cd {cfg['remoteDir']}
echo "== 容器镜像 =="
docker inspect xiaobu-backend --format 'IMAGE={{{{.Config.Image}}}} ID={{{{.Image}}}}'
echo "== 公网首页引用 =="
curl -s -m 10 {cfg['publicUrl']} | grep -oE 'assets/index-[A-Za-z0-9_-]+\\.(js|css)' | sort -u
echo "== 公网资源 =="
for a in $(curl -s -m 10 {cfg['publicUrl']} | grep -oE '/assets/index-[A-Za-z0-9_-]+\\.(js|css)' | sort -u); do
  printf '%s -> ' "$a"; curl -s -o /dev/null -w '%{{http_code}}\\n' -m 15 "{public}$a"
done
echo "== 管理后台 =="
printf '/admin/ -> '; curl -s -o /dev/null -w '%{{http_code}}\\n' -m 10 "{public}/admin/"
echo "== 健康检查 =="
curl -s -m 5 {cfg['healthUrl']}; echo
{audio_block}
"""
    code, out, err = run_remote(client, script)
    print(out.strip(), flush=True)
    if err.strip():
        print("[stderr]", err.strip()[:1000])
    if code != 0:
        sys.exit(f"验证失败，exit={code}")


def print_plan(plan):
    print(f"[判定] {plan['reason']}", flush=True)
    actions = []
    if plan["frontend"]:
        actions.append("学生端前端(dist)")
    if plan["admin"]:
        actions.append("管理后台(admin-dist)")
    if plan["backend"]:
        actions.append("后端容器重建")
    if plan["data"]:
        actions.append("题库数据")
    if plan["audio"]:
        actions.append("音频增量")
    print(f"[动作] {' / '.join(actions) if actions else '无（跳过发布）'}", flush=True)
    for k, items in plan.get("matched", {}).items():
        if items:
            preview = ", ".join(items[:6]) + (f" ... 等 {len(items)} 个" if len(items) > 6 else "")
            print(f"  - {k}: {preview}", flush=True)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--mode", choices=["auto", "frontend", "admin", "backend", "full"], default="auto", help="发布模式，默认 auto 自动判断")
    ap.add_argument("--dry-run", action="store_true", help="只打印判定结果与要执行的动作")
    ap.add_argument("--sync-only", action="store_true", help="只同步不重建容器")
    ap.add_argument("--verify-only", action="store_true", help="只做线上验证")
    ap.add_argument("--skip-audio", action="store_true", help="跳过音频增量同步")
    ap.add_argument("--no-local-build", action="store_true", help="复用本地已有 frontend/dist 与 frontend/admin-dist")
    ap.add_argument("--base-sha", default="", help="覆盖自动读取的远端上次发布 SHA（便于 dry-run 测试）")
    args = ap.parse_args()

    cfg = load_config()
    if args.verify_only:
        print(f"[连接] {cfg['user']}@{cfg['host']} ...")
        client = connect(cfg)
        try:
            do_verify(cfg, client, verify_audio=True)
        finally:
            client.close()
        return

    if args.dry_run and args.mode == "auto" and args.base_sha:
        plan = plan_from_mode("auto", args.base_sha)
        if args.skip_audio:
            plan["audio"] = False
        print_plan(plan)
        return

    if args.dry_run and args.mode != "auto":
        plan = plan_from_mode(args.mode)
        if args.skip_audio:
            plan["audio"] = False
        print_plan(plan)
        return

    print(f"[连接] {cfg['user']}@{cfg['host']} ...", flush=True)
    client = connect(cfg)
    ts = time.strftime("%Y%m%d-%H%M%S")
    try:
        last_sha = args.base_sha or (read_remote_last_sha(cfg, client) if args.mode == "auto" else "")
        plan = plan_from_mode(args.mode, last_sha)
        if args.skip_audio:
            plan["audio"] = False
        print_plan(plan)

        if args.dry_run:
            return

        head_sha = get_head_sha()
        if not any([plan["frontend"], plan["admin"], plan["backend"], plan["data"], plan["audio"]]):
            print("[跳过] 无需发布", flush=True)
            if head_sha and head_sha != last_sha:
                write_remote_last_sha(cfg, client, head_sha)
            return

        # 1. 本地构建需要更新的前端静态产物
        if not args.no_local_build and (plan["frontend"] or plan["admin"]):
            build_local_dist(plan["frontend"], plan["admin"])

        # 2. 数据与音频（不重启容器）
        if plan["data"]:
            do_sync_data(cfg, client, ts)
        if plan["audio"]:
            do_sync_audio(cfg, client, ts)

        # 3. 原子替换静态产物（必须先于后端重建，确保 volume 挂载目录非空）
        if plan["frontend"]:
            do_sync_static_dir(cfg, client, "frontend/dist", "学生端前端 dist", ts)
        if plan["admin"]:
            do_sync_static_dir(cfg, client, "frontend/admin-dist", "管理后台前端 admin-dist", ts)

        # 4. 后端源码与容器重建
        if plan["backend"]:
            files = collect_files(cfg)
            print(f"[源码] {len(files)} 个文件 -> {cfg['user']}@{cfg['host']}:{cfg['remoteDir']}", flush=True)
            do_sync(cfg, client, files, ts)
            if not args.sync_only:
                do_build(cfg, client)

        # 5. 验证 + 更新线上已发布 SHA
        do_verify(cfg, client, verify_audio=plan["audio"] or plan["backend"])
        write_remote_last_sha(cfg, client, head_sha)
    finally:
        client.close()
    print("[完成] 线上已生效", flush=True)


if __name__ == "__main__":
    main()
