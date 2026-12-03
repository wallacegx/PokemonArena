#!/usr/bin/env python3
"""Strip Spriters-Resource window frames and title bars from FireRed source maps
(`public/assets/firered_sources/fr_*.png`), and calibrate `tileSize` + dimensions
across Gen 1-5 in `public/assets/firered_sources/index.json`.

Idempotent: already-frameless images are left untouched and never double-cropped.
Never modifies `tileset_32x32.png`.
"""

from __future__ import annotations

import json
from pathlib import Path
from PIL import Image

PROJECT_ROOT = Path(__file__).resolve().parent.parent
FIRERED_DIR = PROJECT_ROOT / "public" / "assets" / "firered_sources"
ASSETS_DIR = PROJECT_ROOT / "public" / "assets"
INDEX_PATH = FIRERED_DIR / "index.json"

WHITE = (255, 255, 255)
SR_PURPLE = (140, 140, 206)


def detect_sr_margins(im: Image.Image) -> tuple[int, int, int, int]:
    """Detect Spriters-Resource outer border + top title bar margins (L, T, R, B)."""
    w, h = im.size
    rgb = im.convert("RGB")
    px = rgb.load()

    left = (
        16
        if w > 64
        and px[0, h // 2] == WHITE
        and px[4, h // 2] == SR_PURPLE
        and px[14, h // 2] == WHITE
        else 0
    )
    top = (
        48
        if h > 80
        and px[w // 2, 4] == SR_PURPLE
        and px[w // 2, 46] == WHITE
        else 0
    )
    right = (
        16
        if w > 64
        and px[w - 5, h // 2] == SR_PURPLE
        and px[w - 15, h // 2] == WHITE
        else 0
    )
    bottom = (
        16
        if h > 64
        and px[w // 2, h - 5] == SR_PURPLE
        and px[w // 2, h - 15] == WHITE
        else 0
    )
    return left, top, right, bottom


def strip_firered_frames() -> tuple[int, int]:
    """Strip SR frames from `fr_*.png` files in-place. Returns (cropped, total)."""
    files = sorted(FIRERED_DIR.glob("fr_*.png"))
    cropped_count = 0

    for path in files:
        with Image.open(path) as raw:
            left, top, right, bottom = detect_sr_margins(raw)
            if left == 0 and top == 0 and right == 0 and bottom == 0:
                continue
            w, h = raw.size
            new_box = (left, top, w - right, h - bottom)
            if new_box[2] <= new_box[0] or new_box[3] <= new_box[1]:
                continue
            cropped = raw.crop(new_box)
            cropped.save(path, format="PNG", optimize=True)
            cropped_count += 1

    return cropped_count, len(files)


def update_index_json() -> tuple[int, int]:
    """Refresh map dimensions from disk and set exact tileSize (32 for fr_*, 16 for G2-5)."""
    data = json.loads(INDEX_PATH.read_text(encoding="utf-8"))
    sources = data.get("sources", [])
    updated_maps = 0
    missing_maps = 0

    for entry in sources:
        if entry.get("category") != "map":
            continue
        rel_file = entry.get("file", "")
        disk_path = ASSETS_DIR / rel_file
        if not disk_path.exists():
            missing_maps += 1
            continue

        with Image.open(disk_path) as im:
            entry["width"] = im.width
            entry["height"] = im.height

        gen = int(entry.get("gen") or 1)
        fname = Path(rel_file).name
        if gen == 1 and fname.startswith("fr_"):
            entry["tileSize"] = 32
        elif gen in (2, 3, 4, 5):
            entry["tileSize"] = 16
        updated_maps += 1

    INDEX_PATH.write_text(
        json.dumps({"sources": sources}, indent=2, ensure_ascii=False) + "\n",
        encoding="utf-8",
    )
    return updated_maps, missing_maps


def main() -> None:
    cropped, total = strip_firered_frames()
    updated_maps, missing_maps = update_index_json()
    print(
        f"Stripped SR frames from {cropped}/{total} fr_*.png maps. "
        f"Updated {updated_maps} map entries in index.json (missing={missing_maps})."
    )


if __name__ == "__main__":
    main()
