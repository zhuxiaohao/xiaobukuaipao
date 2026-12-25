#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""两段式发布：本机改代码 -> 构建机打包 -> 线上上线。

流程：
  1. sync    : 本机源码 + 后台题库 curriculum.json + 音频增量 -> 构建机 /opt/otherProject
  2. build   : 构建机执行 docker build -t xiaobu-backend:2.0 .
  3. ship    : 构建机 docker save | gzip | ssh -> 线上 docker load
  4. mirror  : 构建机 rsync 源码/题库/音频 -> 线上 /opt/otherProject
  5. cutover : 线上 docker-compose up -d --no-build --force-recreate backend
  6. verify  : 健康检查 + 公网资源 + 镜像 ID + 音频抽检

用法：
  python scripts/pipeline_deploy.py                  # 全流程
  python scripts/pipeline_deploy.py --dry-run        # 只看本机要同步的源码清单
  python scripts/pipeline_deploy.py --only sync      # 只做本机 -> 构建机
  python scripts/pipeline_deploy.py --only build     # 只做构建机 docker build
  python scripts/pipeline_deploy.py --only ship      # 镜像+源码到线上并切换+验证
  python scripts/pipeline_deploy.py --skip-build     # 复用构建机已有镜像（不做 build）
  python scripts/pipeline_deploy.py --skip-audio     # 音频没变时跳过，加速
  python scripts/pipeline_deploy.py --verify-only    # 只做线上验证

配置：
  .deploy.pipeline.json  —— 构建机（10.1.7.65）配置
  .deploy.json           —— 线上服务器配置（已 gitignore）
"""

import argparse
import base64
import io
import json
import os
import sys
import tarfile
import time
import urllib.parse
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

_pytools = ROOT / ".workbuddy" / "pytools"
if _pytools.is_dir() and str(_pytools) not in sys.path:
    sys.path.insert(0, str(_pytools))

try:
    import paramiko
except ImportError:
    sys.exit("缺少 paramiko：请先执行 python -m pip install --target .workbuddy/pytools paramiko")

quote = urllib.parse.quote


def _abs_key(p):
    p = Path(p)
    return str(p if p.is_absolute() else ROOT / p)


def load_configs():
    prod_path = ROOT / ".deploy.json"
    pipe_path = ROOT / ".deploy.pipeline.json"
    if not prod_path.is_file():
        sys.exit(f"找不到配置文件 {prod_path}")
    if not pipe_path.is_file():
        sys.exit(f"找不到配置文件 {pipe_path}")
    prod = json.loads(prod_path.read_text(encoding="utf-8"))
    build = json.loads(pipe_path.read_text(encoding="utf-8"))
    prod["keyPath"] = _abs_key(prod["keyPath"])
    build["keyPath"] = _abs_key(build["keyPath"])
    return build, prod


def collect_files(cfg):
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
    pkey_path = cfg["keyPath"]
    try:
        pkey = paramiko.Ed25519Key.from_private_key_file(pkey_path)
    except paramiko.SSHException:
        pkey = paramiko.RSAKey.from_private_key_file(pkey_path)
    client.connect(
        cfg["host"], port=int(cfg.get("port", 22)), username=cfg["user"], pkey=pkey,
        timeout=25, banner_timeout=25, auth_timeout=25,
    )
    return client


def run_remote(client, script, timeout=3600, quiet=False):
    chan = client.get_transport().open_session()
    chan.settimeout(timeout)
    # 把脚本作为 bash 参数（base64 解码后 eval）传入，不用 stdin：
    # 脚本里的 ssh/rsync 子进程若读 stdin 会把后续脚本吃掉。
    b64 = base64.b64encode(script.encode("utf-8")).decode("ascii")
    chan.exec_command(f"bash -c 'eval \"$(echo {b64} | base64 -d)\"'")
    out, err = bytearray(), bytearray()
    deadline = time.time() + timeout
    while True:
        moved = False
        while chan.recv_ready():
            out += chan.recv(65536)
            moved = True
        while chan.recv_stderr_ready():
            err += chan.recv_stderr(65536)
            moved = True
        if chan.exit_status_ready() and not chan.recv_ready() and not chan.recv_stderr_ready():
            break
        if time.time() > deadline:
            chan.close()
            return -9, out.decode("utf-8", "replace"), err.decode("utf-8", "replace") + "\n<remote timeout>"
        if not moved:
            time.sleep(0.05)
    code = chan.recv_exit_status()
    o, e = out.decode("utf-8", "replace"), err.decode("utf-8", "replace")
    if not quiet:
        if o.strip():
            print(o.rstrip(), flush=True)
        if e.strip():
            print("[stderr]", e.strip()[:1500], flush=True)
    return code, o, e


def upload(client, payload, filename):
    remote_tmp = f"/tmp/{filename}"
    sftp = client.open_sftp()
    with sftp.open(remote_tmp, "wb") as f:
        f.write(payload)
    sftp.close()
    print(f"[上传] {len(payload) / 1024:.0f} KB -> {remote_tmp}", flush=True)
    return remote_tmp


# --------------------------------------------------------------------------
# 1. 本机 -> 构建机
# --------------------------------------------------------------------------
def sync_to_build(build, files, ts):
    client = connect(build)
    try:
        payload = build_tarball(files)
        tmp = upload(client, payload, f"xiaobu-src-{ts}.tar.gz")
        code, out, err = run_remote(client, f"""set -e
mkdir -p {build['remoteDir']}/backend/data {build['remoteDir']}/backend/audio
tar -xzf {tmp} -C {build['remoteDir']}
rm -f {tmp}
echo "构建机源码已解压（{len(files)} 个文件）"
""")
        if code != 0:
            sys.exit(f"同步到构建机失败，exit={code}")

        # 后台题库
        local_cur = ROOT / "backend" / "data" / "curriculum.json"
        if local_cur.is_file():
            sftp = client.open_sftp()
            sftp.put(str(local_cur), f"{build['remoteDir']}/backend/data/curriculum.json")
            sftp.close()
            print("[同步] 构建机 curriculum.json 已上传", flush=True)
    finally:
        client.close()


def sync_audio_to_build(build, ts):
    """音频按文件名增量传到构建机。"""
    local_dir = ROOT / "backend" / "audio"
    manifest_path = local_dir / "manifest.json"
    if not manifest_path.is_file():
        print("[跳过] 音频 manifest 不存在", flush=True)
        return
    client = connect(build)
    try:
        code, out, err = run_remote(
            client,
            f"find {build['remoteDir']}/backend/audio -maxdepth 1 -name '*.mp3' -printf '%f\\n' 2>/dev/null | sort",
            quiet=True,
        )
        remote_names = set(out.split())
        local_mp3s = sorted(p for p in local_dir.glob("*.mp3") if p.is_file())
        missing = [p for p in local_mp3s if p.name not in remote_names]
        print(f"[音频→构建机] 本地 {len(local_mp3s)} / 构建机 {len(remote_names)} / 缺失 {len(missing)}", flush=True)
        buf = io.BytesIO()
        with tarfile.open(fileobj=buf, mode="w:gz", compresslevel=6) as tf:
            for p in missing:
                tf.add(str(p), arcname=f"audio/{p.name}")
            tf.add(str(manifest_path), arcname="audio/manifest.json")
        tmp = upload(client, buf.getvalue(), f"xiaobu-audio-{ts}.tar.gz")
        code, out, err = run_remote(client, f"""set -e
tar -xzf {tmp} -C {build['remoteDir']}/backend
rm -f {tmp}
echo "构建机音频已更新：$(ls {build['remoteDir']}/backend/audio/*.mp3 | wc -l) 个 mp3"
""")
        if code != 0:
            sys.exit(f"音频同步到构建机失败，exit={code}")
    finally:
        client.close()


# --------------------------------------------------------------------------
# 2. 构建机打包
# --------------------------------------------------------------------------
def build_image(build):
    client = connect(build)
    try:
        script = f"""set -e
cd {build['remoteDir']}
echo "== 构建机 docker build =="
docker build \\
  --network host \\
  --build-arg NPM_REGISTRY={build.get('npmRegistry', 'https://registry.npmmirror.com')} \\
  --build-arg APT_MIRROR={build.get('aptMirror', 'mirrors.aliyun.com')} \\
  --build-arg PIP_INDEX_URL={build.get('pipIndexUrl', 'https://mirrors.aliyun.com/pypi/simple')} \\
  -t {build.get('image', 'xiaobu-backend:2.0')} . 2>&1 | tail -25
docker inspect -f 'BUILD_IMAGE_ID={{{{.Id}}}}' {build.get('image', 'xiaobu-backend:2.0')}
"""
        code, out, err = run_remote(client, script, timeout=3600)
        if code != 0:
            sys.exit(f"构建机 docker build 失败，exit={code}")
        image_id = ""
        for line in out.splitlines():
            if line.startswith("BUILD_IMAGE_ID="):
                image_id = line.split("=", 1)[1].strip()
        if not image_id:
            sys.exit("未取到构建机镜像 ID")
        print(f"[构建完成] 镜像 ID {image_id}", flush=True)
        return image_id
    finally:
        client.close()


# --------------------------------------------------------------------------
# 3. 构建机 -> 线上 镜像传输
# --------------------------------------------------------------------------
def ship_image(build, prod):
    client = connect(build)
    try:
        ssh_key = build.get("sshKeyOnBuild", "/root/.ssh/xiaobu_build")
        image = build.get("image", "xiaobu-backend:2.0")
        trust_new_host = os.environ.get("XIAOBU_TRUST_NEW_HOST") == "1"
        trust_step = (
            f'ssh-keygen -F {prod["host"]} -f /root/.ssh/known_hosts >/dev/null 2>&1 || (ssh-keyscan -H {prod["host"]} >> /root/.ssh/known_hosts 2>/dev/null && echo "[ssh] 已写入新主机指纹，请人工核对")'
            if trust_new_host
            else f'ssh-keygen -F {prod["host"]} -f /root/.ssh/known_hosts >/dev/null 2>&1 || (echo "[ssh] known_hosts 缺少 {prod["host"]} 指纹；如需首次信任请设置 XIAOBU_TRUST_NEW_HOST=1" >&2; exit 1)'
        )
        script = f"""set -e
{trust_step}
echo "== 镜像传输（构建机 -> 线上，docker save | gzip | ssh | docker load） =="
docker save {image} | gzip -1 | ssh -i {ssh_key} -o BatchMode=yes -o StrictHostKeyChecking=yes -o ConnectTimeout=15 {prod['user']}@{prod['host']} 'gunzip | docker load' 2>&1 | tail -5
docker inspect -f 'BUILD_IMAGE_ID={{{{.Id}}}}' {image}
"""
        code, out, err = run_remote(client, script, timeout=3600)
        if code != 0:
            sys.exit(f"镜像传输失败，exit={code}")
        image_id = ""
        for line in out.splitlines():
            if line.startswith("BUILD_IMAGE_ID="):
                image_id = line.split("=", 1)[1].strip()
        print(f"[镜像已到线上] {image_id}", flush=True)
        return image_id
    finally:
        client.close()


# --------------------------------------------------------------------------
# 4. 构建机 -> 线上 源码/题库/音频 同步 + 首次迁移
# --------------------------------------------------------------------------
EXCLUDES_RSYNC = [
    "node_modules",
    "frontend/dist",
    "frontend/admin-dist",
    "frontend/dev-dist",
    "backend/data/packs.json",
    "backend/data/audit.jsonl",
    "backend/data/seed.json",
    "backend/data/curriculum.json.tmp",
    ".deploy-backup",
    ".workbuddy",
    ".env",
    "doc",
    "smoke-shots",
    "*.log",
    "*.pyc",
    "__pycache__",
]


def bootstrap_prod(prod):
    """线上首次迁移：从旧目录复制 .env 与运行数据到 remoteDir。"""
    client = connect(prod)
    try:
        remote_dir = prod["remoteDir"]
        candidates = prod.get("legacyDirs") or [
            prod.get("legacyDir", ""),
            "/opt/otherProject/xiaobukuaipao",
            "/opt/otherProject",
            "/opt/xiaobukuaipao",
        ]
        candidates = [c for c in candidates if c and c != remote_dir]
        script = f"""set -e
if [ ! -f {remote_dir}/.env ]; then
  mkdir -p {remote_dir}/backend/data {remote_dir}/backend/audio
  SRC=""
  for d in {' '.join(candidates)}; do
    if [ -f "$d/.env" ]; then SRC="$d"; break; fi
  done
  if [ -z "$SRC" ]; then echo "找不到可迁移的 .env（旧目录均不存在），请手动创建 {remote_dir}/.env"; exit 1; fi
  echo "== 首次迁移：$SRC -> {remote_dir} =="
  cp -a "$SRC/.env" {remote_dir}/.env
  for f in curriculum.json packs.json audit.jsonl seed.json; do
    [ -f "$SRC/backend/data/$f" ] && cp -a "$SRC/backend/data/$f" {remote_dir}/backend/data/ || true
  done
  if [ -d "$SRC/backend/audio" ]; then
    cp -a "$SRC/backend/audio/." {remote_dir}/backend/audio/ || true
  fi
  echo "已复制 .env / data / audio"
else
  echo "线上目录已初始化：{remote_dir}"
fi
"""
        code, out, err = run_remote(client, script)
        if code != 0:
            sys.exit(f"线上初始化失败，exit={code}")
    finally:
        client.close()


def mirror_build_to_prod(build, prod):
    client = connect(build)
    try:
        ssh_key = build.get("sshKeyOnBuild", "/root/.ssh/xiaobu_build")
        excl = " ".join(f"--exclude='{e}'" for e in EXCLUDES_RSYNC)
        script = f"""set -e
ssh -n -i {ssh_key} -o BatchMode=yes -o StrictHostKeyChecking=yes -o ConnectTimeout=15 {prod['user']}@{prod['host']} 'mkdir -p {prod["remoteDir"]}/backend/data {prod["remoteDir"]}/backend/audio' </dev/null
echo "== 构建机 -> 线上 rsync（源码 + curriculum.json + 音频增量） =="
rsync -azc {excl} \\
  -e "ssh -i {ssh_key} -o BatchMode=yes -o StrictHostKeyChecking=yes -o ConnectTimeout=15" \\
  {build['remoteDir']}/ {prod['user']}@{prod['host']}:{prod['remoteDir']}/ </dev/null
ssh -n -i {ssh_key} -o BatchMode=yes -o StrictHostKeyChecking=yes -o ConnectTimeout=15 {prod['user']}@{prod['host']} \\
  "test -f {prod['remoteDir']}/docker-compose.yml && echo '线上源码已同步：' \\$(ls {prod['remoteDir']} | wc -l) '个顶层条目 / mp3' \\$(ls {prod['remoteDir']}/backend/audio/*.mp3 2>/dev/null | wc -l) '个'" </dev/null
"""
        code, out, err = run_remote(client, script, timeout=1800)
        if code != 0:
            sys.exit(f"构建机 -> 线上 rsync 失败，exit={code}")
        if "线上源码已同步" not in out:
            sys.exit("构建机 -> 线上 rsync 未确认到文件（检查 ssh/rsync）")
    finally:
        client.close()


# --------------------------------------------------------------------------
# 5. 线上切换容器
# --------------------------------------------------------------------------
def cutover_prod(prod, ts):
    client = connect(prod)
    try:
        compose = prod.get("composeCmd", "docker-compose")
        service = prod.get("service", "backend")
        remote_dir = prod["remoteDir"]
        old_dir = prod.get("legacyDir", "/opt/xiaobukuaipao")
        cname = prod.get("containerName", "xiaobu-backend")
        script = f"""set -o pipefail
mkdir -p {remote_dir}/.deploy-backup
cp -f {remote_dir}/backend/data/curriculum.json {remote_dir}/.deploy-backup/curriculum-{ts}.json 2>/dev/null || true

rollback() {{
  echo "== 回滚旧容器 =="
  docker rm -f {cname} >/dev/null 2>&1 || true
  if [ "$HAS_OLD" = "1" ]; then
    docker rename {cname}-old {cname} >/dev/null 2>&1 || true
    docker start {cname} >/dev/null 2>&1 || true
    echo "已恢复旧容器（{old_dir}）"
  fi
}}

# 若当前在旧目录运行，先停旧容器并改名保留（便于回滚），再起新容器
HAS_OLD=0
if docker ps -a --format '{{{{.Names}}}}' | grep -qx {cname}; then
  cur_dir=$(docker inspect -f '{{{{index .Config.Labels "com.docker.compose.project.working_dir"}}}}' {cname} 2>/dev/null || true)
  echo "当前容器工作目录: $cur_dir"
  if [ "$cur_dir" != "{remote_dir}" ]; then
    echo "旧目录容器下线并暂存：{cname} -> {cname}-old"
    docker rm -f {cname}-old >/dev/null 2>&1 || true
    docker stop {cname} >/dev/null 2>&1 || true
    docker rename {cname} {cname}-old
    HAS_OLD=1
  fi
fi

cd {remote_dir}
chown -R 1000:1000 {remote_dir}/backend/data {remote_dir}/backend/audio 2>/dev/null || true
echo "== 线上启动新容器（--no-build，使用刚传输的镜像） =="
if ! {compose} up -d --no-build --force-recreate {service} > /tmp/xiaobu-up.log 2>&1; then
  tail -12 /tmp/xiaobu-up.log
  echo "启动命令失败"
  rollback
  exit 1
fi
tail -8 /tmp/xiaobu-up.log

echo "== 等待健康检查 =="
ok=0
for i in $(seq 1 40); do
  if curl -sf -m 3 {prod['healthUrl']} >/dev/null 2>&1; then ok=1; break; fi
  sleep 2
done
if [ "$ok" != "1" ]; then
  echo "健康检查超时，最近日志："
  {compose} logs --tail 40 {service} 2>&1 || true
  rollback
  exit 1
fi
if [ "$HAS_OLD" = "1" ]; then docker rm -f {cname}-old >/dev/null 2>&1 || true; fi
docker inspect -f 'RUNNING_IMAGE_ID={{{{.Image}}}}' {cname}
curl -s -m 5 {prod['healthUrl']}; echo
"""
        code, out, err = run_remote(client, script, timeout=900)
        if code != 0:
            sys.exit(f"线上切换失败，exit={code}")
    finally:
        client.close()


# --------------------------------------------------------------------------
# 6. 线上验证
# --------------------------------------------------------------------------
def verify_prod(prod, expected_image_id=None):
    client = connect(prod)
    try:
        public = prod["publicUrl"].rstrip("/")
        audio_chars = ["爱", "祖", "读", "吧", "天", "地", "人", "两", "条", "宽", "丽", "哥", "反", "村", "拿", "游"]
        audio_lines = "\n".join(
            f"printf '%s -> ' '/audio/hz_{quote(c)}.mp3'; curl -s -o /dev/null -w '%{{http_code}}\\n' -m 15 \"{public}/audio/hz_{quote(c)}.mp3\""
            for c in audio_chars
        )
        script = f"""set -e
cd {prod['remoteDir']}
echo "== 容器镜像 =="
docker inspect {prod.get('containerName', 'xiaobu-backend')} --format 'IMAGE={{{{.Config.Image}}}} ID={{{{.Image}}}}'
echo "== 公网首页引用 =="
curl -s -m 10 {prod['publicUrl']} | grep -oE 'assets/index-[A-Za-z0-9_-]+\\.(js|css)' | sort -u
echo "== 公网资源 =="
for a in $(curl -s -m 10 {prod['publicUrl']} | grep -oE '/assets/index-[A-Za-z0-9_-]+\\.(js|css)' | sort -u); do
  printf '%s -> ' "$a"; curl -s -o /dev/null -w '%{{http_code}}\\n' -m 15 "{public}$a"
done
echo "== 后台同步 revision =="
curl -s -m 10 {public}/manage-api/sync/manifest | head -c 180; echo
echo "== 功能标记 =="
JS=$(curl -s -m 10 {prod['publicUrl']} | grep -oE 'assets/index-[A-Za-z0-9_-]+\\.js' | head -1)
BODY=$(curl -s -m 20 "{public}/$JS")
for k in 闯关乐园 专注时刻 看讲解 护盾 连击 math_bridge 我上学了 快乐读书吧 听音摘字 去外婆家 数星星的孩子 刘胡兰 表内乘法 校园小导游; do
  case "$BODY" in *"$k"*) echo "  $k = true" ;; *) echo "  $k = false" ;; esac
done
echo "== 音频抽检 =="
{audio_lines}
"""
        code, out, err = run_remote(client, script)
        if code != 0:
            sys.exit(f"线上验证失败，exit={code}")

        if expected_image_id:
            running_id = ""
            for line in out.splitlines():
                if line.startswith("IMAGE=") and "ID=" in line:
                    running_id = line.split("ID=", 1)[1].strip()
            if running_id == expected_image_id:
                print(f"[一致] 线上运行镜像 = 构建机镜像 {running_id[:19]}", flush=True)
            else:
                print(f"[警告] 线上运行镜像 {running_id[:19]} != 构建机镜像 {expected_image_id[:19]}", flush=True)
                sys.exit(1)
    finally:
        client.close()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true", help="只列出本机要同步的源码文件")
    ap.add_argument("--only", choices=["sync", "build", "ship"], help="只执行到某一段")
    ap.add_argument("--skip-build", action="store_true", help="复用构建机已有镜像")
    ap.add_argument("--skip-audio", action="store_true", help="音频没变时跳过")
    ap.add_argument("--verify-only", action="store_true", help="只做线上验证")
    args = ap.parse_args()

    build, prod = load_configs()
    files = collect_files(prod)
    print(f"[清单] {len(files)} 个源码文件", flush=True)
    print(f"[路径] 本机 -> 构建机 {build['user']}@{build['host']}:{build['remoteDir']} -> 线上 {prod['user']}@{prod['host']}:{prod['remoteDir']}", flush=True)
    if args.dry_run:
        for f in files:
            print(" ", f)
        return

    ts = time.strftime("%Y%m%d-%H%M%S")

    if args.verify_only:
        verify_prod(prod)
        return

    # 1. sync
    if args.only != "ship":
        print(f"\n[1/6] 本机 -> 构建机 源码同步", flush=True)
        sync_to_build(build, files, ts)
        if not args.skip_audio:
            sync_audio_to_build(build, ts)
        if args.only == "sync":
            print("[完成] 已同步到构建机", flush=True)
            return

    # 2. build
    expected_id = None
    if args.only == "build":
        build_image(build)
        print("[完成] 构建机镜像已生成", flush=True)
        return
    if args.only == "ship":
        bootstrap_prod(prod)
        expected_id = ship_image(build, prod)
        mirror_build_to_prod(build, prod)
        cutover_prod(prod, ts)
        verify_prod(prod, expected_id)
        print("\n[完成] 镜像传输 + 线上切换成功", flush=True)
        return
    if not args.skip_build:
        print(f"\n[2/6] 构建机打包镜像", flush=True)
        expected_id = build_image(build)

    print(f"\n[3/6] 线上目录初始化/迁移检查", flush=True)
    bootstrap_prod(prod)

    print(f"\n[4/6] 镜像传输 构建机 -> 线上", flush=True)
    shipped_id = ship_image(build, prod)
    expected_id = expected_id or shipped_id

    print(f"\n[5/6] 源码/题库/音频 同步 构建机 -> 线上", flush=True)
    mirror_build_to_prod(build, prod)

    print(f"\n[6/6] 线上切换容器并验证", flush=True)
    cutover_prod(prod, ts)
    verify_prod(prod, expected_id)
    print("\n[完成] 两段式发布成功，线上已生效", flush=True)


if __name__ == "__main__":
    main()
