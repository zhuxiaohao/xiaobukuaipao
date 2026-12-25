#!/usr/bin/env python3
"""
宠物立绘自动化抠图、居中归一化、压缩与拼图预览脚本（零云依赖，基于 Pillow）
用法：
  python scripts/process_pet_assets.py --check          # 仅校验 frontend/public/assets/pets/ 中 20 张立绘
  python scripts/process_pet_assets.py --src <in> --dst <out> [--remove-bg] [--max-kb 80]
  python scripts/process_pet_assets.py --charts           # 生成 evolution_chart_<species>.jpg 拼图预览
"""
import argparse
import io
import os
import sys
from collections import deque
from PIL import Image, ImageDraw, ImageFilter

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PETS_DIR = os.path.join(BASE_DIR, "frontend", "public", "assets", "pets")
SPECIES = ("dino", "lion", "owl", "unicorn")
CANVAS_SIZE = 512
CONTENT_MAX = 440


def is_bg_pixel(rgb, threshold=236, max_diff=24):
    r, g, b = rgb[:3]
    if r >= threshold and g >= threshold and b >= threshold:
        return True
    # 浅灰白纸底/轻微边缘光晕
    if min(r, g, b) >= 218 and (max(r, g, b) - min(r, g, b)) <= max_diff:
        return True
    return False


def remove_white_bg_floodfill(im: Image.Image) -> Image.Image:
    """从四条边界泛洪去除纯白/浅灰背景，保护角色内部高光与眼白。"""
    rgba = im.convert("RGBA")
    w, h = rgba.size
    px = rgba.load()
    visited = [[False] * w for _ in range(h)]
    q = deque()

    def push(x, y):
        if 0 <= x < w and 0 <= y < h and not visited[y][x]:
            r, g, b, a = px[x, y]
            if a <= 15 or is_bg_pixel((r, g, b)):
                visited[y][x] = True
                q.append((x, y))

    for x in range(w):
        push(x, 0)
        push(x, h - 1)
    for y in range(h):
        push(0, y)
        push(w - 1, y)

    while q:
        x, y = q.popleft()
        r, g, b, a = px[x, y]
        px[x, y] = (r, g, b, 0)
        for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if 0 <= nx < w and 0 <= ny < h and not visited[ny][nx]:
                nr, ng, nb, na = px[nx, ny]
                if na <= 15 or is_bg_pixel((nr, ng, nb)):
                    visited[ny][nx] = True
                    q.append((nx, ny))

    # 对透明边缘做 1px 柔和去白边（降低亮白半透明像素 Alpha）
    out = rgba.copy()
    opx = out.load()
    for y in range(1, h - 1):
        for x in range(1, w - 1):
            r, g, b, a = px[x, y]
            if a > 0 and min(r, g, b) >= 225 and (max(r, g, b) - min(r, g, b)) <= 22:
                has_trans = any(px[nx, ny][3] == 0 for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)))
                if has_trans:
                    opx[x, y] = (r, g, b, int(a * 0.25))
    return out


def clean_alpha_specks(im: Image.Image, alpha_thresh=18) -> Image.Image:
    """清理原图四周极淡的半透明杂点，避免 bounding box 偏大导致角色缩小。"""
    rgba = im.convert("RGBA")
    w, h = rgba.size
    px = rgba.load()
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a < alpha_thresh:
                px[x, y] = (0, 0, 0, 0)
    return rgba


def center_on_canvas(im: Image.Image, canvas_size=CANVAS_SIZE, content_max=CONTENT_MAX) -> Image.Image:
    rgba = clean_alpha_specks(im)
    alpha = rgba.split()[3]
    bbox = alpha.getbbox()
    if not bbox:
        raise ValueError("图片全透明，未检测到角色主体")
    crop = rgba.crop(bbox)
    cw, ch = crop.size
    scale = content_max / max(cw, ch)
    nw = max(1, int(round(cw * scale)))
    nh = max(1, int(round(ch * scale)))
    resized = crop.resize((nw, nh), Image.Resampling.LANCZOS)
    canvas = Image.new("RGBA", (canvas_size, canvas_size), (0, 0, 0, 0))
    ox = (canvas_size - nw) // 2
    oy = (canvas_size - nh) // 2
    canvas.paste(resized, (ox, oy), resized)
    return canvas


def save_compressed_png(im: Image.Image, dst: str, max_kb=80):
    """先尝试无损 optimize，超预算则使用 FASTOCTREE 量化调色板逐级压缩至 <= max_kb。"""
    max_bytes = max_kb * 1024
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    buf = io.BytesIO()
    im.save(buf, format="PNG", optimize=True, compress_level=9)
    best = buf.getvalue()
    if len(best) > max_bytes:
        for colors in (256, 192, 160, 128, 96, 64):
            q = im.quantize(colors=colors, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.FLOYDSTEINBERG)
            b = io.BytesIO()
            q.save(b, format="PNG", optimize=True, compress_level=9)
            data = b.getvalue()
            best = data
            if len(data) <= max_bytes:
                break
    with open(dst, "wb") as f:
        f.write(best)
    return len(best)


def process_file(src: str, dst: str, remove_bg: bool = False, max_kb: int = 80):
    im = Image.open(src).convert("RGBA")
    w, h = im.size
    corners_opaque = sum(1 for pt in ((0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)) if im.getpixel(pt)[3] > 20)
    if remove_bg or corners_opaque > 0:
        im = remove_white_bg_floodfill(im)
    centered = center_on_canvas(im, CANVAS_SIZE, CONTENT_MAX)
    size_bytes = save_compressed_png(centered, dst, max_kb=max_kb)
    print(f"  ✔ {os.path.basename(dst):22s}  {CANVAS_SIZE}x{CANVAS_SIZE}  {size_bytes / 1024:5.1f} KB")
    return size_bytes


def build_charts():
    for sp in SPECIES:
        paths = [os.path.join(PETS_DIR, f"{sp}_stage_{i}.png") for i in range(1, 6)]
        if not all(os.path.exists(p) for p in paths):
            print(f"  ⚠ 跳过拼图 {sp}（缺少阶段文件）")
            continue
        chart = Image.new("RGB", (1200, 320), (250, 246, 237))
        draw = ImageDraw.Draw(chart)
        for i, p in enumerate(paths):
            im = Image.open(p).convert("RGBA")
            im.thumbnail((216, 216), Image.Resampling.LANCZOS)
            cx = i * 240 + (240 - im.width) // 2
            cy = 24 + (236 - im.height) // 2
            chart.paste(im, (cx, cy), im)
            draw.text((i * 240 + 96, 276), f"Stage {i + 1}", fill=(90, 62, 43))
        out = os.path.join(PETS_DIR, f"evolution_chart_{sp}.jpg")
        chart.save(out, format="JPEG", quality=88, optimize=True)
        print(f"  ✔ 生成拼图 {os.path.basename(out)} ({os.path.getsize(out) / 1024:.1f} KB)")


def check_all(max_kb=80):
    errors = []
    total_kb = 0.0
    for sp in SPECIES:
        for i in range(1, 6):
            p = os.path.join(PETS_DIR, f"{sp}_stage_{i}.png")
            if not os.path.exists(p):
                errors.append(f"缺失文件: {sp}_stage_{i}.png")
                continue
            im = Image.open(p).convert("RGBA")
            w, h = im.size
            kb = os.path.getsize(p) / 1024
            total_kb += kb
            corners = [im.getpixel((0, 0))[3], im.getpixel((w - 1, 0))[3], im.getpixel((0, h - 1))[3], im.getpixel((w - 1, h - 1))[3]]
            if (w, h) != (CANVAS_SIZE, CANVAS_SIZE):
                errors.append(f"{sp}_stage_{i}.png 尺寸 {w}x{h} != {CANVAS_SIZE}x{CANVAS_SIZE}")
            if any(a != 0 for a in corners):
                errors.append(f"{sp}_stage_{i}.png 四角未透明: {corners}")
            if kb > max_kb:
                errors.append(f"{sp}_stage_{i}.png 体积 {kb:.1f}KB > {max_kb}KB")
            print(f"  - {sp}_stage_{i}.png  {w}x{h}  alpha={corners}  {kb:5.1f} KB")
    if errors:
        print("\n❌ 宠物立绘门禁失败：")
        for e in errors:
            print("  -", e)
        sys.exit(1)
    print(f"\n✅ 全部 20 张宠物立绘通过门禁（512×512、透明四角、均 <= {max_kb}KB，总计 {total_kb:.1f} KB）")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--src", help="输入图片路径")
    parser.add_argument("--dst", help="输出 PNG 路径")
    parser.add_argument("--remove-bg", action="store_true", help="强制执行白底泛洪抠图")
    parser.add_argument("--max-kb", type=int, default=80, help="单图最大 KB")
    parser.add_argument("--charts", action="store_true", help="生成 4 张物种进化拼图")
    parser.add_argument("--check", action="store_true", help="校验全部 20 张立绘")
    args = parser.parse_args()

    if args.src and args.dst:
        process_file(args.src, args.dst, remove_bg=args.remove_bg, max_kb=args.max_kb)
    if args.charts:
        build_charts()
    if args.check:
        check_all(max_kb=args.max_kb)


if __name__ == "__main__":
    main()
