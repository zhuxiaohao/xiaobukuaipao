#!/usr/bin/env python3
"""一键发布：源码 + 后台题库 + 音频增量同步到生产服务器并重建容器。

用法:
    python scripts/deploy_remote.py                # 全量发布（源码 + 数据 + 音频 + 重建 + 验证）
    python scripts/deploy_remote.py --dry-run      # 只列出要同步的源码文件
    python scripts/deploy_remote.py --sync-only    # 只同步不重建
    python scripts/deploy_remote.py --verify-only  # 只做线上验证
    python scripts/deploy_remote.py --skip-audio   # 音频没变时跳过，加速发布

「做完自动推送」由本脚本保证：backend/data 与 backend/audio 虽不在源码 tar 里，
这里单独处理——后台题库每次上传（很小），音频按文件名增量只传缺失的。
配置在 .deploy.json，登录用 SSH 私钥（.workbuddy/deploy_ssh/id_ed25519），不存密码。
"""
import argparse
import io
import json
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


def upload(client, payload, filename):
    remote_tmp = f"/tmp/{filename}"
    sftp = client.open_sftp()
    with sftp.open(remote_tmp, "wb") as f:
        f.write(payload)
    sftp.close()
    print(f"[上传] {len(payload) / 1024:.0f} KB -> {remote_tmp}", flush=True)
    return remote_tmp


def do_sync_data(cfg, client, ts):
    """后台题库每次上传（很小），先备份远端。"""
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
    code, out, err = run_remote(client, f"find {cfg['remoteDir']}/backend/audio -maxdepth 1 -name '*.mp3' -printf '%f\\n' 2>/dev/null | sort")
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
if [ -d frontend/dist ]; then tar -czf .deploy-backup/dist-{ts}.tgz frontend/dist frontend/admin-dist 2>/dev/null || true; fi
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


def do_verify(cfg, client):
    public = cfg["publicUrl"].rstrip("/")
    # 只用写字表/认读字（会出题的字），课文标题里的「虹/刘/兰」等不出题、无音频，不纳入校验
    audio_chars = ["爱", "祖", "读", "吧", "天", "地", "人", "两", "条", "宽", "丽", "哥", "反", "村", "拿", "游"]
    audio_lines = "\n".join(
        f"printf '%s -> ' '/audio/hz_{quote(c)}.mp3'; curl -s -o /dev/null -w '%{{http_code}}\\n' -m 15 \"{public}/audio/hz_{quote(c)}.mp3\""
        for c in audio_chars
    )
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
echo "== 后台同步 revision =="
curl -s -m 10 {public}/manage-api/sync/manifest | head -c 180; echo
echo "== 功能标记 =="
JS=$(curl -s -m 10 {cfg['publicUrl']} | grep -oE 'assets/index-[A-Za-z0-9_-]+\\.js' | head -1)
BODY=$(curl -s -m 20 "{public}/$JS")
for k in 闯关乐园 专注时刻 看讲解 护盾 连击 math_bridge 我上学了 快乐读书吧 听音摘字 去外婆家 数星星的孩子 刘胡兰 表内乘法 校园小导游; do
  case "$BODY" in *"$k"*) echo "  $k = true" ;; *) echo "  $k = false" ;; esac
done
echo "== 音频抽检 =="
{audio_lines}
"""
    code, out, err = run_remote(client, script)
    print(out.strip(), flush=True)
    if err.strip():
        print("[stderr]", err.strip()[:1000])
    if code != 0:
        sys.exit(f"验证失败，exit={code}")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true", help="只列出要同步的源码文件")
    ap.add_argument("--sync-only", action="store_true", help="只同步不重建")
    ap.add_argument("--verify-only", action="store_true", help="只做线上验证")
    ap.add_argument("--skip-audio", action="store_true", help="音频没变时跳过，加速发布")
    args = ap.parse_args()

    cfg = load_config()
    files = collect_files(cfg)
    print(f"[清单] {len(files)} 个源码文件，目标 {cfg['user']}@{cfg['host']}:{cfg['remoteDir']}")
    if args.dry_run:
        for f in files:
            print(" ", f)
        return

    ts = time.strftime("%Y%m%d-%H%M%S")
    print(f"[连接] {cfg['user']}@{cfg['host']} ...")
    client = connect(cfg)
    try:
        if not args.verify_only:
            do_sync_data(cfg, client, ts)
            if not args.skip_audio:
                do_sync_audio(cfg, client, ts)
            do_sync(cfg, client, files, ts)
            if not args.sync_only:
                do_build(cfg, client)
        do_verify(cfg, client)
    finally:
        client.close()
    print("[完成] 线上已生效")


if __name__ == "__main__":
    main()
