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
    """前 2 次使用主音色；第 3 次起轮换同语种备用音色，降低单音色断流或限流导致的失败率。"""
    if attempt <= 2:
        return primary
    pool = ZH_FALLBACK_VOICES if primary.startswith("zh-") else EN_FALLBACK_VOICES
    candidates = [v for v in pool if v != primary] or list(pool)
    return candidates[(attempt - 3) % len(candidates)]


def calc_backoff(attempt: int) -> float:
    """较长指数退避 + 抖动，避免 edge-tts 1006 限流后立刻重连撞上限流窗口。"""
    return min(60.0, 4.0 * (2 ** (attempt - 1))) + random.uniform(0.5, 1.5)


def load_existing_manifest(out_dir: str) -> dict:
    manifest_path = os.path.join(out_dir, "manifest.json")
    if not os.path.exists(manifest_path):
        return {}
    try:
        with open(manifest_path, "r", encoding="utf-8") as f:
            data = json.load(f)
        return data.get("files", {}) if isinstance(data, dict) else {}
    except Exception:
        return {}


def write_manifest_atomic(total: int, manifest_files: dict, out_dir: str) -> str:
    manifest = {
        "generatedAt": time.strftime("%Y-%m-%d %H:%M:%S"),
        "engine": "edge-tts",
        "namingPattern": "<key>.mp3",
        "total": total,
        "files": manifest_files,
    }
    manifest_path = os.path.join(out_dir, "manifest.json")
    manifest_tmp = f"{manifest_path}.tmp"
    with open(manifest_tmp, "w", encoding="utf-8") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=2)
    os.replace(manifest_tmp, manifest_path)
    return manifest_path


def cleanup_file(path: str):
    try:
        if os.path.exists(path):
            os.remove(path)
    except OSError:
        pass


async def gen_one(entry, out_dir, delay_sec=1.2, max_attempts=6, cooldown_state=None):
    key, text, voice = entry["key"], entry["text"], entry["voice"]
    filename = f"{key}.mp3"
    path = os.path.join(out_dir, filename)
    tmp_path = f"{path}.tmp"
    for attempt in range(1, max_attempts + 1):
        if cooldown_state is not None:
            wait_left = cooldown_state["until"] - time.time()
            if wait_left > 0:
                await asyncio.sleep(wait_left)
        use_voice = pick_voice(voice, attempt)
        try:
            if attempt == 1 and delay_sec > 0:
                await asyncio.sleep(delay_sec + random.uniform(0.2, 0.8))
            communicate = edge_tts.Communicate(text, use_voice)
            await communicate.save(tmp_path)
            if not os.path.exists(tmp_path) or os.path.getsize(tmp_path) == 0:
                raise RuntimeError("生成的音频文件为空")
            os.replace(tmp_path, path)
            if cooldown_state is not None:
                cooldown_state["streak"] = 0
            fb_note = f" (备用音色 {use_voice})" if use_voice != voice else ""
            print(f"  ✔ {filename}  ←  {text}{fb_note}")
            return key, filename, "generated", use_voice
        except Exception as e:  # noqa: BLE001
            cleanup_file(tmp_path)
            print(f"  ✘ {filename} 第 {attempt}/{max_attempts} 次失败 [{use_voice}]：{e}")
            if cooldown_state is not None:
                cooldown_state["streak"] += 1
                if cooldown_state["streak"] >= 3:
                    pause = 30.0 + random.uniform(2.0, 10.0)
                    cooldown_state["until"] = max(cooldown_state["until"], time.time() + pause)
                    cooldown_state["streak"] = 0
                    print(f"  ⏳ 连续触发限流，全局冷却 {pause:.0f}s 后继续...")
            if attempt < max_attempts:
                await asyncio.sleep(calc_backoff(attempt))
    return key, filename, "failed", voice


async def main():
    parser = argparse.ArgumentParser(description="小步成长乐园批量音频生成")
    parser.add_argument("--refresh", action="store_true", help="重新从题库导出词表")
    parser.add_argument("--force", action="store_true", help="强制重新生成已存在的 MP3")
    parser.add_argument("--out", default=os.path.join("backend", "audio"), help="MP3 输出目录")
    parser.add_argument("--concurrency", type=int, default=1, help="并发数（默认 1，降低 edge-tts 1006 限流）")
    parser.add_argument("--delay", type=float, default=1.2, help="单条请求基础间隔秒数（默认 1.2s）")
    parser.add_argument("--retries", type=int, default=6, help="单条最大重试次数（默认 6）")
    parser.add_argument("--max-items", type=int, default=0, help="本次最多处理的新增/缺失条数（0 表示不限制）")
    parser.add_argument("--shuffle", action="store_true", help="打乱待生成顺序，避免连续卡在同一批失败词条")
    parser.add_argument("--kinds", default="", help="仅生成指定分类（逗号分隔，如 garden,sentence）")
    args = parser.parse_args()

    out_dir = args.out if os.path.isabs(args.out) else os.path.join(BASE_DIR, args.out)
    os.makedirs(out_dir, exist_ok=True)

    load_wordbank(args.refresh)
    if not os.path.exists(WORD_BANK):
        print("未找到 scripts/wordbank.json，请先运行 node scripts/export_wordbank.mjs")
        sys.exit(1)
    with open(WORD_BANK, "r", encoding="utf-8") as f:
        entries = json.load(f)

    kind_filter = {k.strip() for k in str(args.kinds or "").split(",") if k.strip()}
    prev_files = load_existing_manifest(out_dir)
    manifest_files = {}
    todo = []
    skipped = 0
    for entry in entries:
        key = entry["key"]
        filename = f"{key}.mp3"
        path = os.path.join(out_dir, filename)
        in_scope = (not kind_filter) or (entry.get("kind") in kind_filter)
        if not in_scope:
            if os.path.exists(path) and os.path.getsize(path) > 0:
                prev = prev_files.get(key)
                manifest_files[key] = prev if isinstance(prev, dict) and prev.get("file") == filename else {"file": filename, "text": entry["text"], "voice": entry["voice"]}
            skipped += 1
            continue
        if os.path.exists(path) and not args.force and os.path.getsize(path) > 0:
            prev = prev_files.get(key)
            text_changed = isinstance(prev, dict) and prev.get("text") != entry["text"]
            if text_changed:
                manifest_files[key] = prev
                todo.append(entry)
                continue
            skipped += 1
            if isinstance(prev, dict) and prev.get("file") == filename:
                manifest_files[key] = prev
            else:
                manifest_files[key] = {"file": filename, "text": entry["text"], "voice": entry["voice"]}
        else:
            todo.append(entry)

    if args.shuffle and len(todo) > 1:
        random.shuffle(todo)

    max_items = max(0, args.max_items)
    deferred = 0
    if max_items > 0 and len(todo) > max_items:
        deferred = len(todo) - max_items
        todo = todo[:max_items]

    concurrency = max(1, args.concurrency)
    delay_sec = max(0.0, args.delay)
    retries = max(1, args.retries)
    print(
        f"共 {len(entries)} 条音频词条（已跳过 {skipped}，本批待生成 {len(todo)}，后续待补 {deferred}），"
        f"输出目录：{out_dir} （并发={concurrency}，间隔={delay_sec:.2f}s，重试={retries}）"
    )
    started = time.time()
    stats = {"generated": 0, "skipped": skipped, "failed": 0}
    cooldown_state = {"streak": 0, "until": 0.0}
    queue = asyncio.Queue()
    for entry in todo:
        queue.put_nowait(entry)
    entry_map = {e["key"]: e for e in todo}
    last_flush = 0

    async def worker():
        nonlocal last_flush
        while True:
            try:
                entry = queue.get_nowait()
            except asyncio.QueueEmpty:
                break
            try:
                key, filename, status, used_voice = await gen_one(
                    entry, out_dir, delay_sec, retries, cooldown_state
                )
                stats[status] += 1
                if status == "generated":
                    manifest_files[key] = {
                        "file": filename,
                        "text": entry_map[key]["text"],
                        "voice": used_voice,
                    }
                    if stats["generated"] - last_flush >= 25:
                        last_flush = stats["generated"]
                        write_manifest_atomic(len(entries), manifest_files, out_dir)
            finally:
                queue.task_done()

    try:
        if todo:
            workers = [asyncio.create_task(worker()) for _ in range(min(concurrency, len(todo)))]
            await asyncio.gather(*workers)
    finally:
        manifest_path = write_manifest_atomic(len(entries), manifest_files, out_dir)

    remaining = stats["failed"] + deferred
    print(
        f"完成：新生成 {stats['generated']}，跳过 {stats['skipped']}，失败 {stats['failed']}，"
        f"待补齐 {remaining}，清单有效 {len(manifest_files)}，耗时 {time.time() - started:.1f}s"
    )
    print(f"映射表已写入：{manifest_path}")
    if stats["generated"] == 0 and stats["failed"] > 0:
        sys.exit(1)


if __name__ == "__main__":
    try:
        import edge_tts  # noqa: F401
    except ImportError:
        print("缺少 edge-tts，请先执行：pip install edge-tts")
        sys.exit(1)

    asyncio.run(main())
