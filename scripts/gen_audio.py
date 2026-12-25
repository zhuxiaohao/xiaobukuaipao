#!/usr/bin/env python3
"""
批量生成高清中英文 MP3 音频（基于 edge-tts）
读取词库 frontend/src/data/curriculum.js（通过 scripts/export_wordbank.mjs 导出为 wordbank.json），
自动生成 MP3 到 backend/audio/，并输出映射表 backend/audio/manifest.json。

安装依赖：pip install edge-tts
运行：
  python scripts/gen_audio.py            # 增量生成（已存在的跳过）
  python scripts/gen_audio.py --refresh  # 重新从题库导出词表后再生成
  python scripts/gen_audio.py --force    # 强制重新生成全部 MP3
  python scripts/gen_audio.py --out frontend/public/audio   # 自定义输出目录

生成的音频可通过 Caddy 以 /audio/ 路径访问，前端在家长后台填写
「自托管 MP3 音频基础 URL」如 https://study.yourdomain.com/audio/ 即可生效。
"""
import argparse
import asyncio
import json
import os
import random
import subprocess
import sys
import time

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SCRIPTS_DIR = os.path.join(BASE_DIR, "scripts")
WORD_BANK = os.path.join(SCRIPTS_DIR, "wordbank.json")

ZH_FALLBACK_VOICES = ("zh-CN-YunxiNeural", "zh-CN-XiaoyiNeural")
EN_FALLBACK_VOICES = ("en-US-AriaNeural", "en-US-GuyNeural")


def load_wordbank(refresh: bool):
    need_export = refresh or not os.path.exists(WORD_BANK)
    if not need_export:
        return
    export_script = os.path.join(SCRIPTS_DIR, "export_wordbank.mjs")
    try:
        subprocess.run(["node", export_script], check=True, cwd=BASE_DIR)
    except Exception as e:
        print(f"导出词库失败（请确认已安装 Node.js）：{e}")
        sys.exit(1)


def pick_voice(primary: str, attempt: int) -> str:
    """前 3 次使用主音色；第 4 次起切换同语种备用音色，降低单音色临时断流或过滤导致的失败率。"""
    if attempt <= 3:
        return primary
    pool = ZH_FALLBACK_VOICES if primary.startswith("zh-") else EN_FALLBACK_VOICES
    candidates = [v for v in pool if v != primary] or list(pool)
    return candidates[(attempt - 4) % len(candidates)]


def calc_backoff(attempt: int) -> float:
    """指数退避 + 抖动，避免 1006 限流后立刻重连撞上限流窗口。"""
    return min(20.0, 2.0 * (2 ** (attempt - 1))) + random.uniform(0.3, 0.9)


def cleanup_file(path: str):
    try:
        if os.path.exists(path):
            os.remove(path)
    except OSError:
        pass


async def gen_one(entry, out_dir, force, sem, delay_sec=0.35, max_attempts=5):
    key, text, voice = entry["key"], entry["text"], entry["voice"]
    filename = f"{key}.mp3"
    path = os.path.join(out_dir, filename)
    tmp_path = f"{path}.tmp"
    if os.path.exists(path) and not force and os.path.getsize(path) > 0:
        return key, filename, "skipped", voice
    async with sem:
        for attempt in range(1, max_attempts + 1):
            use_voice = pick_voice(voice, attempt)
            try:
                if attempt == 1 and delay_sec > 0:
                    await asyncio.sleep(delay_sec + random.uniform(0.0, 0.25))
                communicate = edge_tts.Communicate(text, use_voice)
                await communicate.save(tmp_path)
                if not os.path.exists(tmp_path) or os.path.getsize(tmp_path) == 0:
                    raise RuntimeError("生成的音频文件为空")
                os.replace(tmp_path, path)
                fb_note = f" (备用音色 {use_voice})" if use_voice != voice else ""
                print(f"  ✔ {filename}  ←  {text}{fb_note}")
                return key, filename, "generated", use_voice
            except Exception as e:  # noqa: BLE001
                cleanup_file(tmp_path)
                print(f"  ✘ {filename} 第 {attempt}/{max_attempts} 次失败 [{use_voice}]：{e}")
                if attempt < max_attempts:
                    await asyncio.sleep(calc_backoff(attempt))
        return key, filename, "failed", voice


def build_manifest(entries, results, out_dir):
    manifest = {
        "generatedAt": time.strftime("%Y-%m-%d %H:%M:%S"),
        "engine": "edge-tts",
        "namingPattern": "<key>.mp3",
        "total": len(entries),
        "files": {},
    }
    stats = {"generated": 0, "skipped": 0, "failed": 0}
    for entry, (key, filename, status, used_voice) in zip(entries, results):
        stats[status] += 1
        full = os.path.join(out_dir, filename)
        if status in ("generated", "skipped") and os.path.exists(full) and os.path.getsize(full) > 0:
            manifest["files"][key] = {"file": filename, "text": entry["text"], "voice": used_voice}
    return manifest, stats


async def main():
    parser = argparse.ArgumentParser(description="小步成长乐园批量音频生成")
    parser.add_argument("--refresh", action="store_true", help="重新从题库导出词表")
    parser.add_argument("--force", action="store_true", help="强制重新生成已存在的 MP3")
    parser.add_argument("--out", default=os.path.join("backend", "audio"), help="MP3 输出目录")
    parser.add_argument("--concurrency", type=int, default=2, help="并发数（默认 2，降低 edge-tts 1006 限流）")
    parser.add_argument("--delay", type=float, default=0.35, help="单条请求基础间隔秒数")
    parser.add_argument("--retries", type=int, default=5, help="单条最大重试次数")
    args = parser.parse_args()

    out_dir = args.out if os.path.isabs(args.out) else os.path.join(BASE_DIR, args.out)
    os.makedirs(out_dir, exist_ok=True)

    load_wordbank(args.refresh)
    if not os.path.exists(WORD_BANK):
        print("未找到 scripts/wordbank.json，请先运行 node scripts/export_wordbank.mjs")
        sys.exit(1)
    with open(WORD_BANK, "r", encoding="utf-8") as f:
        entries = json.load(f)

    print(
        f"共 {len(entries)} 条音频词条，输出目录：{out_dir} "
        f"（并发={max(1, args.concurrency)}，间隔={args.delay:.2f}s，重试={max(1, args.retries)}）"
    )
    started = time.time()
    sem = asyncio.Semaphore(max(1, args.concurrency))
    results = await asyncio.gather(
        *[gen_one(e, out_dir, args.force, sem, max(0.0, args.delay), max(1, args.retries)) for e in entries]
    )

    manifest, stats = build_manifest(entries, results, out_dir)
    manifest_path = os.path.join(out_dir, "manifest.json")
    manifest_tmp = f"{manifest_path}.tmp"
    with open(manifest_tmp, "w", encoding="utf-8") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=2)
    os.replace(manifest_tmp, manifest_path)

    print(
        f"完成：新生成 {stats['generated']}，跳过 {stats['skipped']}，失败 {stats['failed']}，"
        f"清单有效 {len(manifest['files'])}，耗时 {time.time() - started:.1f}s"
    )
    print(f"映射表已写入：{manifest_path}")


if __name__ == "__main__":
    try:
        import edge_tts  # noqa: F401
    except ImportError:
        print("缺少 edge-tts，请先执行：pip install edge-tts")
        sys.exit(1)

    asyncio.run(main())
