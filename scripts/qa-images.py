#!/usr/bin/env python3
"""
QA checker for public/images/shoes/*.webp.
Runs with plain system Python 3 + Pillow (no numpy/scipy required).

Checks per WebP:
- Exact dimensions 480x280, mode RGBA
- File size < 100 KB
- All 4 corners strictly transparent (alpha == 0)
- Disconnected foreground components (fail if 2nd > 1500 px)
- Internal transparent holes (fail if max enclosed hole > 250 px)
- Upper-60% opaque luminance & dark-pixel ratio -> is_dark_photo

Flags:
- --sync-dark-meta   Update `isDarkPhoto` in src/data/categories/running/shoes.json
- --report <path>    Write JSON metrics report
- --json             Print JSON summary
"""
from __future__ import annotations

import argparse
import json
from collections import Counter, deque
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
IMG_DIR = ROOT / "public" / "images" / "shoes"
SHOES_JSON = ROOT / "src" / "data" / "categories" / "running" / "shoes.json"

EXPECT_W, EXPECT_H = 480, 280
MAX_KB = 100.0
SPLIT_FAIL_PX = 1500
SPLIT_WARN_PX = 80
HOLE_FAIL_PX = 250


def analyze_components(alpha: list[int], w: int, h: int) -> tuple[int, int, int]:
    """Return (num_components, largest_px, second_largest_px) for alpha > 20."""
    visited = bytearray(w * h)
    sizes: list[int] = []
    q: deque[int] = deque()

    for idx in range(w * h):
        if visited[idx] or alpha[idx] <= 20:
            continue
        visited[idx] = 1
        cnt = 1
        q.append(idx)
        while q:
            cur = q.popleft()
            x = cur % w
            y = cur // w
            if x > 0:
                n = cur - 1
                if not visited[n] and alpha[n] > 20:
                    visited[n] = 1
                    cnt += 1
                    q.append(n)
            if x + 1 < w:
                n = cur + 1
                if not visited[n] and alpha[n] > 20:
                    visited[n] = 1
                    cnt += 1
                    q.append(n)
            if y > 0:
                n = cur - w
                if not visited[n] and alpha[n] > 20:
                    visited[n] = 1
                    cnt += 1
                    q.append(n)
            if y + 1 < h:
                n = cur + w
                if not visited[n] and alpha[n] > 20:
                    visited[n] = 1
                    cnt += 1
                    q.append(n)
        sizes.append(cnt)

    if not sizes:
        return 0, 0, 0
    sizes.sort(reverse=True)
    return len(sizes), sizes[0], (sizes[1] if len(sizes) > 1 else 0)


def analyze_internal_holes(alpha: list[int], w: int, h: int) -> tuple[int, int, int]:
    """Return (hole_count, total_hole_px, max_hole_px) for transparent (alpha <= 20) cavities not touching border."""
    ext = bytearray(w * h)
    q: deque[int] = deque()

    def seed(idx: int) -> None:
        if not ext[idx] and alpha[idx] <= 20:
            ext[idx] = 1
            q.append(idx)

    for x in range(w):
        seed(x)
        seed((h - 1) * w + x)
    for y in range(h):
        seed(y * w)
        seed(y * w + (w - 1))

    while q:
        cur = q.popleft()
        x = cur % w
        y = cur // w
        if x > 0:
            seed(cur - 1)
        if x + 1 < w:
            seed(cur + 1)
        if y > 0:
            seed(cur - w)
        if y + 1 < h:
            seed(cur + w)

    seen = bytearray(w * h)
    hole_sizes: list[int] = []
    for idx in range(w * h):
        if ext[idx] or seen[idx] or alpha[idx] > 20:
            continue
        seen[idx] = 1
        cnt = 1
        q.append(idx)
        while q:
            cur = q.popleft()
            x = cur % w
            y = cur // w
            if x > 0:
                n = cur - 1
                if not ext[n] and not seen[n] and alpha[n] <= 20:
                    seen[n] = 1
                    cnt += 1
                    q.append(n)
            if x + 1 < w:
                n = cur + 1
                if not ext[n] and not seen[n] and alpha[n] <= 20:
                    seen[n] = 1
                    cnt += 1
                    q.append(n)
            if y > 0:
                n = cur - w
                if not ext[n] and not seen[n] and alpha[n] <= 20:
                    seen[n] = 1
                    cnt += 1
                    q.append(n)
            if y + 1 < h:
                n = cur + w
                if not ext[n] and not seen[n] and alpha[n] <= 20:
                    seen[n] = 1
                    cnt += 1
                    q.append(n)
        if cnt >= 4:
            hole_sizes.append(cnt)

    if not hole_sizes:
        return 0, 0, 0
    return len(hole_sizes), sum(hole_sizes), max(hole_sizes)


def _pixel_data(img: Image.Image) -> list:
    return list(img.get_flattened_data() if hasattr(img, "get_flattened_data") else img.getdata())


def analyze_upper_color(rgba: Image.Image) -> dict:
    """Measure luminance, dark ratio, and vivid ratio on opaque pixels in the upper 52% of the shoe bbox."""
    w, h = rgba.size
    px = _pixel_data(rgba)
    xs = []
    ys = []
    all_lums = []
    for i, (r, g, b, a) in enumerate(px):
        if a > 128:
            xs.append(i % w)
            ys.append(i // w)
            all_lums.append(0.2126 * r + 0.7152 * g + 0.0722 * b)

    if not xs:
        return {
            "meanLum": 255.0,
            "upLum": 255.0,
            "upDarkPct": 0.0,
            "upWhitePct": 0.0,
            "upVividPct": 0.0,
            "domRgb": [255, 255, 255],
            "isDarkPhoto": False,
        }

    y0, y1 = min(ys), max(ys)
    cutoff_y = y0 + (y1 - y0) * 0.52

    up_lums = []
    up_dark = 0
    up_white = 0
    up_vivid = 0
    buckets: Counter[tuple[int, int, int]] = Counter()
    for i, (r, g, b, a) in enumerate(px):
        if a > 128:
            y = i // w
            if y <= cutoff_y:
                lum = 0.2126 * r + 0.7152 * g + 0.0722 * b
                mx, mn = max(r, g, b), min(r, g, b)
                up_lums.append(lum)
                if lum < 90:
                    up_dark += 1
                if lum > 210 and (mx - mn) <= 22:
                    up_white += 1
                if (mx - mn) > 70 and mx > 135:
                    up_vivid += 1
                buckets[(r // 24 * 24 + 12, g // 24 * 24 + 12, b // 24 * 24 + 12)] += 1

    up_n = max(1, len(up_lums))
    mean_lum = sum(all_lums) / len(all_lums)
    up_lum = sum(up_lums) / up_n
    up_dark_pct = (up_dark / up_n) * 100.0
    up_white_pct = (up_white / up_n) * 100.0
    up_vivid_pct = (up_vivid / up_n) * 100.0
    dom_rgb = list(buckets.most_common(1)[0][0]) if buckets else [128, 128, 128]
    # Sample upper 52% to avoid thick white midsoles diluting dark uppers,
    # while excluding vivid saturated bright colorways (orange/bright blue/red).
    is_dark = (
        (up_lum < 102.0 and up_dark_pct >= 52.0 and up_vivid_pct < 35.0)
        or (up_lum < 85.0 and up_dark_pct >= 45.0 and up_vivid_pct < 45.0)
    )

    return {
        "meanLum": round(mean_lum, 1),
        "upLum": round(up_lum, 1),
        "upDarkPct": round(up_dark_pct, 1),
        "upWhitePct": round(up_white_pct, 1),
        "upVividPct": round(up_vivid_pct, 1),
        "domRgb": dom_rgb,
        "isDarkPhoto": bool(is_dark),
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="QA shoe WebP cutouts.")
    parser.add_argument("--sync-dark-meta", action="store_true", help="Write isDarkPhoto to shoes.json")
    parser.add_argument("--report", type=str, default="", help="Optional path to save JSON report")
    parser.add_argument("--json", action="store_true", help="Print JSON summary")
    args = parser.parse_args()

    shoes = json.loads(SHOES_JSON.read_text(encoding="utf-8"))
    errors: list[str] = []
    warnings: list[str] = []
    metrics: dict[str, dict] = {}

    missing = []
    dark_count = 0
    for shoe in shoes:
        slug = shoe["slug"]
        p = IMG_DIR / f"{slug}.webp"
        if not p.exists():
            missing.append(slug)
            continue

        size_kb = p.stat().st_size / 1024.0
        im = Image.open(p)
        dim_ok = im.size == (EXPECT_W, EXPECT_H)
        mode_ok = im.mode == "RGBA"
        rgba = im.convert("RGBA")
        w, h = rgba.size
        alpha = _pixel_data(rgba.getchannel("A"))
        corners = [alpha[0], alpha[w - 1], alpha[(h - 1) * w], alpha[h * w - 1]]
        corners_ok = all(c == 0 for c in corners)

        n_comps, main_px, second_px = analyze_components(alpha, w, h)
        hole_cnt, hole_total, hole_max = analyze_internal_holes(alpha, w, h)
        color = analyze_upper_color(rgba)
        if color["isDarkPhoto"]:
            dark_count += 1

        entry = {
            "sizeKb": round(size_kb, 1),
            "size": [w, h],
            "mode": im.mode,
            "corners": corners,
            "components": n_comps,
            "mainPx": main_px,
            "secondPx": second_px,
            "holeCount": hole_cnt,
            "holeTotalPx": hole_total,
            "holeMaxPx": hole_max,
            **color,
        }
        metrics[slug] = entry

        if not dim_ok:
            errors.append(f"{slug}: dim {im.size} != ({EXPECT_W}, {EXPECT_H})")
        if not mode_ok:
            errors.append(f"{slug}: mode {im.mode} != RGBA")
        if size_kb >= MAX_KB:
            errors.append(f"{slug}: size {size_kb:.1f}KB >= {MAX_KB:.0f}KB")
        if not corners_ok:
            errors.append(f"{slug}: opaque corners {corners}")
        if second_px > SPLIT_FAIL_PX:
            errors.append(f"{slug}: split component 2nd={second_px}px > {SPLIT_FAIL_PX}px")
        elif second_px > SPLIT_WARN_PX:
            warnings.append(f"{slug}: disconnected speck 2nd={second_px}px")
        if hole_max > HOLE_FAIL_PX:
            errors.append(f"{slug}: internal hole max={hole_max}px (total={hole_total}px, n={hole_cnt})")

    if missing:
        warnings.append(f"{len(missing)} missing WebP files: {missing}")

    if args.sync_dark_meta:
        changed = 0
        for shoe in shoes:
            slug = shoe["slug"]
            if slug in metrics:
                val = metrics[slug]["isDarkPhoto"]
                if shoe.get("isDarkPhoto") != val:
                    shoe["isDarkPhoto"] = val
                    changed += 1
        SHOES_JSON.write_text(json.dumps(shoes, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        print(f"Synced isDarkPhoto on {len(metrics)} shoes ({changed} changed) in {SHOES_JSON.relative_to(ROOT)}")

    if args.report:
        rp = Path(args.report)
        rp.parent.mkdir(parents=True, exist_ok=True)
        rp.write_text(json.dumps({"missing": missing, "errors": errors, "warnings": warnings, "metrics": metrics}, indent=2), encoding="utf-8")

    if args.json:
        print(json.dumps({
            "total": len(metrics),
            "missing": len(missing),
            "darkCount": dark_count,
            "errorCount": len(errors),
            "warningCount": len(warnings),
            "errors": errors,
            "warnings": warnings,
        }, indent=2))
    else:
        print(f"QA checked {len(metrics)}/{len(shoes)} WebP files | isDarkPhoto=True: {dark_count} | errors: {len(errors)} | warnings: {len(warnings)}")
        for w in warnings:
            print(f"  WARN: {w}")
        for e in errors:
            print(f"  FAIL: {e}")

    return 1 if errors else 0


if __name__ == "__main__":
    raise SystemExit(main())
