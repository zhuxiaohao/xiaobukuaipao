#!/usr/bin/env python3
"""一条命令完成「做完自动推送」：本地只做语法校验与跳板上传，打包在构建机完成。

运行：npm run publish   （或 python scripts/publish.py）

默认流程（两段式，本地不打包）：
  1. node --check 关键源码语法（秒级，纯静态检查）
  2. 本机源码 + 后台题库 + 音频增量 -> 构建机（配置来自 .deploy.pipeline.json）
  3. 构建机 docker build 打包镜像
  4. 镜像 save|gzip|ssh -> 线上服务器（配置来自 .deploy.json）docker load
  5. 构建机 rsync 源码/题库/音频 -> 线上目录
  6. 线上 docker-compose 切换容器 + 线上验证

可选：
  --skip-smoke        跳过静态校验后的全部本地检查
  --local-build       额外在本地 build + 冒烟
  --direct            旧直连方式：本机直接同步到线上并在线上构建
  --skip-audio        音频没变时跳过增量上传
  --verify-only       只做线上验证

注：本机 C 盘空间紧张，TMP/TEMP 指到项目内 .workbuddy/tmp。
"""
import argparse
import json
import os
import subprocess
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TMP = ROOT / ".workbuddy" / "tmp"
TMP.mkdir(parents=True, exist_ok=True)

env = os.environ.copy()
env["TMP"] = env["TEMP"] = str(TMP)
env["npm_config_cache"] = str(ROOT / ".workbuddy" / "npm-cache")


def load_deploy_url():
    if os.environ.get("XIAOBU_DEPLOY_URL"):
        return os.environ["XIAOBU_DEPLOY_URL"]
    cfg_path = ROOT / ".deploy.json"
    if cfg_path.exists():
        try:
            cfg = json.loads(cfg_path.read_text(encoding="utf-8"))
            if cfg.get("publicUrl"):
                return str(cfg["publicUrl"])
            if cfg.get("domain"):
                return f"https://{cfg['domain']}/"
        except Exception:
            pass
    return "线上服务"


def run(args, cwd=ROOT, check=True):
    shown = " ".join(args)
    print(f"\n$ {shown}", flush=True)
    r = subprocess.run(args, cwd=cwd, env=env, shell=False)
    if check and r.returncode != 0:
        sys.exit(f"步骤失败（exit={r.returncode}）：{shown}")
    return r.returncode


def node_check():
    print("\n[1/4] 语法校验（静态，不打包）", flush=True)
    for f in [
        "frontend/src/utils/challenge.js",
        "frontend/src/data/textbookToc.js",
        "frontend/src/data/curriculum.js",
        "frontend/src/data/terms/g2_s1.js",
        "scripts/smoke_test.mjs",
    ]:
        run(["node", "--check", f])


def local_build_and_smoke():
    print("\n[本地] 构建前端 + 管理后台", flush=True)
    run(["node", "node_modules/vite/bin/vite.js", "build", "--config", "frontend/vite.config.js"])
    run(["node", "node_modules/vite/bin/vite.js", "build", "--config", "frontend/admin/vite.config.js"])
    print("\n启动本地 preview(4173)...", flush=True)
    preview = subprocess.Popen(
        ["node", "node_modules/vite/bin/vite.js", "preview", "--config", "frontend/vite.config.js", "--port", "4173", "--strictPort"],
        cwd=ROOT, env=env, shell=False,
        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
    )
    try:
        import urllib.request
        for _ in range(15):
            try:
                urllib.request.urlopen("http://127.0.0.1:4173/", timeout=2)
                break
            except Exception:
                time.sleep(1)
        else:
            raise RuntimeError("preview 未就绪")
        run(["node", "scripts/smoke_test.mjs"])
    finally:
        preview.terminate()
        try:
            preview.wait(timeout=10)
        except subprocess.TimeoutExpired:
            preview.kill()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--skip-smoke", action="store_true", help="跳过本地冒烟（默认本机也不打包）")
    ap.add_argument("--local-build", action="store_true", help="在本地额外执行 build + 冒烟（旧行为）")
    ap.add_argument("--direct", action="store_true", help="旧直连方式：本机直接同步到线上并在线上构建（不走构建机）")
    ap.add_argument("--skip-audio", action="store_true", help="音频没变时跳过增量上传")
    ap.add_argument("--verify-only", action="store_true", help="只做线上验证")
    args = ap.parse_args()

    if not args.verify_only:
        node_check()

    if args.local_build and not args.verify_only:
        local_build_and_smoke()

    if args.direct:
        print("\n[2/4] 直连发布（本机 → 线上构建）", flush=True)
        run([sys.executable, "scripts/deploy_remote.py"])
    else:
        print("\n[2/4] 两段式发布（本机跳板 → 构建机打包 → 线上）", flush=True)
        cmd = [sys.executable, "scripts/pipeline_deploy.py"]
        if args.skip_audio:
            cmd.append("--skip-audio")
        if args.verify_only:
            cmd.append("--verify-only")
        run(cmd)

    print(f"\n[完成] 线上已生效：{load_deploy_url()}", flush=True)


if __name__ == "__main__":
    main()
