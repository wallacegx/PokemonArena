#!/usr/bin/env python3
"""Import the transparent FireRed/LeafGreen Overworld NPCs sheet from the Godot
project into a 32x32-aligned RGBA Props sheet (`npc_frlg_personagens.png`) and
register it under `category: "props"` in `public/assets/firered_sources/index.json`.

Each NPC frame is packed at native 1:1 pixel scale inside a 32x64px (1x2 tile)
cell (or 64x64px for wider frames) with feet anchored on the bottom edge so it
stamps cleanly onto Layer 2 (Objetos) in MapEditorModal.
"""

from __future__ import annotations

import json
from pathlib import Path
from PIL import Image

GODOT_NPC_PATH = Path(
    r"C:\pokemon-autobattler-arena\Assets\Imagens\Trainers & Non-Playable Characters"
    r"\Game Boy Advance - Pokemon FireRed _ LeafGreen - Trainers & Non-Playable Characters - Overworld NPCs_fixed_transparent_cropped.png"
)
PROJECT_ROOT = Path(__file__).resolve().parent.parent
OUT_PNG_PATH = PROJECT_ROOT / "public" / "assets" / "tilesets_pro" / "npc_frlg_personagens.png"
INDEX_PATH = PROJECT_ROOT / "public" / "assets" / "firered_sources" / "index.json"

TILE = 32
COLS = 12  # 384px wide (matches MapEditorModal non-map tileset preview cleanly)
ENTRY_ID = "props_npc_frlg_personagens"


def strip_white_grid_lines(im: Image.Image) -> Image.Image:
    """Remove contiguous horizontal/vertical white separator bars (>= 18px long)
    from the source sheet without erasing white clothing pixels inside sprites.
    """
    out = im.copy()
    w, h = out.size
    px = out.load()

    def is_white(rgba: tuple[int, int, int, int]) -> bool:
        return rgba[3] > 10 and rgba[0] >= 245 and rgba[1] >= 245 and rgba[2] >= 245

    to_clear: set[tuple[int, int]] = set()
    min_run = 18

    # Contiguous horizontal pure-white runs >= 18px
    for y in range(h):
        run: list[tuple[int, int]] = []
        for x in range(w):
            if is_white(px[x, y]):
                run.append((x, y))
            else:
                if len(run) >= min_run:
                    to_clear.update(run)
                run.clear()
        if len(run) >= min_run:
            to_clear.update(run)

    # Contiguous vertical pure-white runs >= 18px
    for x in range(w):
        run = []
        for y in range(h):
            if is_white(px[x, y]):
                run.append((x, y))
            else:
                if len(run) >= min_run:
                    to_clear.update(run)
                run.clear()
        if len(run) >= min_run:
            to_clear.update(run)

    for cx, cy in to_clear:
        px[cx, cy] = (0, 0, 0, 0)

    return out


def find_y_bands(im: Image.Image) -> list[tuple[int, int]]:
    w, h = im.size
    px = im.load()
    bands: list[tuple[int, int]] = []
    in_band = False
    y0 = 0
    for y in range(h):
        has_px = any(px[x, y][3] > 10 for x in range(w))
        if has_px and not in_band:
            in_band = True
            y0 = y
        elif not has_px and in_band:
            in_band = False
            if y - y0 >= 12:
                bands.append((y0, y))
    if in_band and h - y0 >= 12:
        bands.append((y0, h))
    return bands


def find_x_spans(im: Image.Image, y0: int, y1: int) -> list[tuple[int, int]]:
    w, _ = im.size
    px = im.load()
    raw_spans: list[tuple[int, int]] = []
    in_x = False
    x0 = 0
    for x in range(w):
        has_px = any(px[x, y][3] > 10 for y in range(y0, y1))
        if has_px and not in_x:
            in_x = True
            x0 = x
        elif not has_px and in_x:
            in_x = False
            raw_spans.append((x0, x))
    if in_x:
        raw_spans.append((x0, w))

    # Merge tiny edge fragments or tight internal splits without exceeding 44px width
    merged: list[tuple[int, int]] = []
    for sx0, sx1 in raw_spans:
        if merged and sx0 - merged[-1][1] <= 3 and (sx1 - sx0 <= 8 or merged[-1][1] - merged[-1][0] <= 8):
            if sx1 - merged[-1][0] <= 44:
                merged[-1] = (merged[-1][0], sx1)
                continue
        if sx1 - sx0 >= 8:
            merged.append((sx0, sx1))
    return merged


def main() -> None:
    if not GODOT_NPC_PATH.exists():
        raise FileNotFoundError(f"NPC sheet not found: {GODOT_NPC_PATH}")

    raw_src = Image.open(GODOT_NPC_PATH).convert("RGBA")
    src = strip_white_grid_lines(raw_src)
    bands = find_y_bands(src)

    packed_rows: list[list[tuple[Image.Image, int]]] = []  # (sprite_crop, tile_cols)

    for y0, y1 in bands:
        x_spans = find_x_spans(src, y0, y1)
        if not x_spans:
            continue
        cur_row: list[tuple[Image.Image, int]] = []
        used_cols = 0
        for x0, x1 in x_spans:
            crop = src.crop((x0, y0, x1, y1))
            bbox = crop.getbbox()
            if not bbox:
                continue
            crop = crop.crop(bbox)
            cw, ch = crop.size
            if cw > COLS * TILE or ch > 4 * TILE:
                continue
            need_cols = 2 if cw > TILE else 1
            if used_cols + need_cols > COLS:
                packed_rows.append(cur_row)
                cur_row = []
                used_cols = 0
            cur_row.append((crop, need_cols))
            used_cols += need_cols
        if cur_row:
            packed_rows.append(cur_row)

    # Compute exact tile row heights (2 tiles = 64px by default, more if taller sprite)
    row_tile_heights: list[int] = []
    for row in packed_rows:
        max_h = max(c.size[1] for c, _ in row)
        t_rows = max(2, (max_h + TILE - 1) // TILE)
        row_tile_heights.append(t_rows)

    total_tile_rows = sum(row_tile_heights)
    out_w = COLS * TILE
    out_h = total_tile_rows * TILE
    out_img = Image.new("RGBA", (out_w, out_h), (0, 0, 0, 0))

    cur_tile_y = 0
    for row, t_rows in zip(packed_rows, row_tile_heights):
        cell_h = t_rows * TILE
        cur_col = 0
        for crop, need_cols in row:
            cw, ch = crop.size
            cell_w = need_cols * TILE
            dx = cur_col * TILE + (cell_w - cw) // 2
            dy = cur_tile_y * TILE + (cell_h - ch)
            out_img.alpha_composite(crop, (dx, dy))
            cur_col += need_cols
        cur_tile_y += t_rows

    OUT_PNG_PATH.parent.mkdir(parents=True, exist_ok=True)
    out_img.save(OUT_PNG_PATH, optimize=True)

    index_data = json.loads(INDEX_PATH.read_text(encoding="utf-8"))
    sources = [s for s in index_data.get("sources", []) if s.get("id") != ENTRY_ID]
    new_entry = {
        "id": ENTRY_ID,
        "name": "🧑 Personagens & NPCs (FRLG — 1×2)",
        "category": "props",
        "file": "tilesets_pro/npc_frlg_personagens.png",
        "width": out_w,
        "height": out_h,
        "tileSize": TILE,
    }
    # Insert right after universal_props_coringa if present, else append
    insert_at = len(sources)
    for i, s in enumerate(sources):
        if s.get("category") == "props":
            insert_at = i + 1
    sources.insert(insert_at, new_entry)
    index_data["sources"] = sources
    INDEX_PATH.write_text(json.dumps(index_data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    total_sprites = sum(len(r) for r in packed_rows)
    print(f"Saved {OUT_PNG_PATH.name}: {out_w}x{out_h} ({total_sprites} sprites across {len(packed_rows)} rows)")


if __name__ == "__main__":
    main()
