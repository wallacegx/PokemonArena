#!/usr/bin/env python3
"""Generate 5 biome-organized, borderless 32x32 Super Tilesets (Gen 1..Gen 5)
from the downloaded official region maps and register them in
public/assets/firered_sources/index.json.
from the downloaded official region maps using exact tile grids and perceptual
deduplication, and register them in public/assets/firered_sources/index.json.
"""

from __future__ import annotations

import colorsys
import hashlib
import json
import math
from pathlib import Path
from PIL import Image

PROJECT_ROOT = Path(__file__).resolve().parent.parent
FIRERED_DIR = PROJECT_ROOT / "public" / "assets" / "firered_sources"
REGION_DIR = PROJECT_ROOT / "public" / "assets" / "region_sources"
INDEX_PATH = FIRERED_DIR / "index.json"

COLS = 16
TILE_SRC = 16
TILE_OUT = 32
MAX_PER_BIOME = 256
MAX_PER_BIOME = 192

BIOME_DEFS = [
    ("grass", "🌿 Gramas & Florestas"),
    ("water", "🌊 Água & Gelo"),
    ("earth", "🏜️ Terra, Areia & Madeira"),
    ("accent", "🌸 Flores, Telhados & Lava"),
    ("stone", "🪨 Cavernas, Estradas & Pisos"),
]

GEN_SPECS = [
    {
        "gen": 1,
        "id": "super_tileset_g1",
        "name": "Super Tileset Gen 1 — FireRed",
        "version": "FRLG",
        "dir": FIRERED_DIR,
        "glob": "fr_*.png",
        "require_aligned": True,
        "min_freq": 4,
        "tile_src": 32,
        "require_aligned": False,
        "min_freq": 3,
        "fallback_freq": 2,
        "dedup_dist": 9.0,
    },
    {
        "gen": 2,
        "id": "super_tileset_g2",
        "name": "Super Tileset Gen 2 — HGSS",
        "version": "HGSS",
        "dir": REGION_DIR / "g2",
        "glob": "*.png",
        "require_aligned": False,
        "tile_src": 16,
        "require_aligned": True,
        "min_freq": 3,
        "fallback_freq": 2,
        "dedup_dist": 13.5,
    },
    {
        "gen": 3,
        "id": "super_tileset_g3",
        "name": "Super Tileset Gen 3 — Emerald",
        "version": "Emerald",
        "dir": REGION_DIR / "g3",
        "glob": "*.png",
        "tile_src": 16,
        "require_aligned": True,
        "min_freq": 3,
        "fallback_freq": 2,
        "dedup_dist": 8.5,
    },
    {
        "gen": 4,
        "id": "super_tileset_g4",
        "name": "Super Tileset Gen 4 — Platinum",
        "version": "Platinum",
        "dir": REGION_DIR / "g4",
        "glob": "*.png",
        "require_aligned": False,
        "tile_src": 16,
        "require_aligned": True,
        "min_freq": 3,
        "fallback_freq": 2,
        "dedup_dist": 13.5,
    },
    {
        "gen": 5,
        "id": "super_tileset_g5",
        "name": "Super Tileset Gen 5 — Black 2 / White 2",
        "version": "B2W2",
        "dir": REGION_DIR / "g5",
        "glob": "*.png",
        "require_aligned": False,
        "tile_src": 16,
        "require_aligned": True,
        "min_freq": 3,
        "fallback_freq": 2,
        "dedup_dist": 13.5,
    },
]


def classify_tile(raw_rgba: bytes) -> tuple[str, float, float] | None:
    """Validate and classify a 16x16 RGBA tile into one of the 5 biomes."""
def tile_signature(im_tile: Image.Image) -> tuple[int, ...]:
    """Return a 48-int (4x4 RGB) perceptual signature for near-duplicate filtering."""
    thumb = im_tile.convert("RGB").resize((4, 4), Image.Resampling.BOX)
    return tuple(thumb.tobytes())


def sig_distance(a: tuple[int, ...], b: tuple[int, ...]) -> float:
    """Mean L1 channel difference across 4x4 RGB pixels (48 values)."""
    return sum(abs(x - y) for x, y in zip(a, b)) / 48.0


def classify_tile(raw_rgba: bytes, tile_src: int) -> tuple[str, float, float] | None:
    """Validate and classify a tile_src x tile_src RGBA tile into one of the 5 biomes."""
    total_px = tile_src * tile_src
    total_bytes = total_px * 4
    sum_r = sum_g = sum_b = 0
    dark_px = 0
    white_px = 0
    unique_rgb: set[tuple[int, int, int]] = set()
    # 256 pixels * 4 bytes
    for i in range(0, 1024, 4):

    for i in range(0, total_bytes, 4):
        a = raw_rgba[i + 3]
        if a < 240:
            return None
        r = raw_rgba[i]
        g = raw_rgba[i + 1]
        b = raw_rgba[i + 2]
        sum_r += r
        sum_g += g
        sum_b += b
        if r < 14 and g < 14 and b < 14:
            dark_px += 1
        elif r > 242 and g > 242 and b > 242:
            white_px += 1
        if len(unique_rgb) < 4:
            unique_rgb.add((r, g, b))

    if len(unique_rgb) < 2:
        return None
    if dark_px / total_px > 0.55 or white_px / total_px > 0.55:
        return None

    avg_r = sum_r / 256.0
    avg_g = sum_g / 256.0
    avg_b = sum_b / 256.0
    if avg_r > 246 and avg_g > 246 and avg_b > 246:
    avg_r = sum_r / total_px
    avg_g = sum_g / total_px
    avg_b = sum_b / total_px
    if avg_r > 244 and avg_g > 244 and avg_b > 244:
        return None
    if avg_r < 10 and avg_g < 10 and avg_b < 10:
    if avg_r < 14 and avg_g < 14 and avg_b < 14:
        return None

    h, s, v = colorsys.rgb_to_hsv(avg_r / 255.0, avg_g / 255.0, avg_b / 255.0)
    hue_deg = h * 360.0

    if s < 0.16:
        biome = "stone"
    elif 65.0 <= hue_deg < 165.0:
        biome = "grass"
    elif 165.0 <= hue_deg < 255.0:
        biome = "water"
    elif 15.0 <= hue_deg < 65.0:
        biome = "earth"
    else:
        biome = "accent"

    return (biome, hue_deg, v * 255.0)


def select_perceptually_distinct(
    candidates: list[tuple[bytes, int, float, float, tuple[int, ...]]],
    limit: int,
    dedup_dist: float,
) -> list[tuple[bytes, int, float, float, tuple[int, ...]]]:
    """Select up to `limit` diverse tiles keeping highest-frequency representative first."""
    chosen: list[tuple[bytes, int, float, float, tuple[int, ...]]] = []
    accepted_sigs: list[tuple[int, ...]] = []
    for rec in candidates:
        sig = rec[4]
        if any(sig_distance(sig, s) < dedup_dist for s in accepted_sigs):
            continue
        chosen.append(rec)
        accepted_sigs.append(sig)
        if len(chosen) >= limit:
            break
    return chosen


def build_for_gen(spec: dict) -> dict:
    tile_src = spec["tile_src"]
    dedup_dist = spec["dedup_dist"]
    paths = sorted(spec["dir"].glob(spec["glob"]))
    freq: dict[bytes, int] = {}
    sample_bytes: dict[bytes, bytes] = {}
    used_maps = 0
    row_stride = tile_src * 4
    bl_idx = (tile_src - 1) * row_stride + 3
    br_idx = (tile_src * tile_src - 1) * 4 + 3
    tr_idx = (tile_src - 1) * 4 + 3

    for p in paths:
        try:
            with Image.open(p) as raw_im:
                im = raw_im.convert("RGBA")
        except Exception:
            continue
        w, h = im.size
        if spec["require_aligned"] and (w % TILE_SRC != 0 or h % TILE_SRC != 0):
        if spec["require_aligned"] and (w % tile_src != 0 or h % tile_src != 0):
            continue
        used_maps += 1
        for y in range(0, h - TILE_SRC + 1, TILE_SRC):
            for x in range(0, w - TILE_SRC + 1, TILE_SRC):
                raw = im.crop((x, y, x + TILE_SRC, y + TILE_SRC)).tobytes()
                # Quick corner alpha & uniformity rejection before MD5
                if raw[3] < 240 or raw[63] < 240 or raw[963] < 240 or raw[1023] < 240:
        for y in range(0, h - tile_src + 1, tile_src):
            for x in range(0, w - tile_src + 1, tile_src):
                raw = im.crop((x, y, x + tile_src, y + tile_src)).tobytes()
                if raw[3] < 240 or raw[tr_idx] < 240 or raw[bl_idx] < 240 or raw[br_idx] < 240:
                    continue
                hsh = hashlib.md5(raw).digest()
                freq[hsh] = freq.get(hsh, 0) + 1
                if hsh not in sample_bytes:
                    sample_bytes[hsh] = raw

    min_f = spec["min_freq"]
    fb_f = spec["fallback_freq"]

    # Classify tiles meeting fallback_freq
    by_biome_primary: dict[str, list[tuple[bytes, int, float, float]]] = {
    by_biome_primary: dict[str, list[tuple[bytes, int, float, float, tuple[int, ...]]]] = {
        b_id: [] for b_id, _ in BIOME_DEFS
    }
    by_biome_extra: dict[str, list[tuple[bytes, int, float, float]]] = {
    by_biome_extra: dict[str, list[tuple[bytes, int, float, float, tuple[int, ...]]]] = {
        b_id: [] for b_id, _ in BIOME_DEFS
    }
    by_biome_rare: dict[str, list[tuple[bytes, int, float, float, tuple[int, ...]]]] = {
        b_id: [] for b_id, _ in BIOME_DEFS
    }

    for hsh, count in freq.items():
        if count < fb_f:
            continue
        cls = classify_tile(sample_bytes[hsh])
        raw = sample_bytes[hsh]
        cls = classify_tile(raw, tile_src)
        if cls is None:
            continue
        biome_id, hue_deg, val = cls
        rec = (hsh, count, hue_deg, val)
        im_tile = Image.frombytes("RGBA", (tile_src, tile_src), raw)
        sig = tile_signature(im_tile)
        rec = (hsh, count, hue_deg, val, sig)
        if count >= min_f:
            by_biome_primary[biome_id].append(rec)
        elif count >= fb_f:
            by_biome_extra[biome_id].append(rec)
        else:
            by_biome_extra[biome_id].append(rec)
            by_biome_rare[biome_id].append(rec)

    selected_by_biome: dict[str, list[tuple[bytes, int, float, float]]] = {}
    selected_by_biome: dict[str, list[tuple[bytes, int, float, float, tuple[int, ...]]]] = {}
    for biome_id, _ in BIOME_DEFS:
        prim = sorted(by_biome_primary[biome_id], key=lambda r: -r[1])
        if len(prim) < MAX_PER_BIOME and by_biome_extra[biome_id]:
            extra = sorted(by_biome_extra[biome_id], key=lambda r: -r[1])
            prim.extend(extra[: MAX_PER_BIOME - len(prim)])
        chosen = prim[:MAX_PER_BIOME]
        extra = sorted(by_biome_extra[biome_id], key=lambda r: -r[1])
        chosen = select_perceptually_distinct(prim + extra, MAX_PER_BIOME, dedup_dist)
        if len(chosen) < 32 and by_biome_rare[biome_id]:
            chosen = select_perceptually_distinct(
                prim + extra + by_biome_rare[biome_id], 32, dedup_dist
            )
        if len(chosen) < 24:
            pool = prim + extra + by_biome_rare[biome_id]
            if len(pool) > len(chosen):
                chosen = select_perceptually_distinct(pool, 32, dedup_dist * 0.6)
        chosen.sort(key=lambda r: (round(r[2] / 18.0), round(r[3] / 24.0), -r[1]))
        selected_by_biome[biome_id] = chosen

    # Compute rows layout starting each non-empty biome on a fresh row
    biomes_meta: list[dict] = []
    cur_row = 0
    for biome_id, label in BIOME_DEFS:
        tiles = selected_by_biome[biome_id]
        if not tiles:
            continue
        rows_needed = math.ceil(len(tiles) / COLS)
        biomes_meta.append(
            {
                "id": biome_id,
                "label": label,
                "startRow": cur_row,
                "tileCount": len(tiles),
            }
        )
        cur_row += rows_needed

    total_rows = max(1, cur_row)
    sheet = Image.new("RGBA", (COLS * TILE_OUT, total_rows * TILE_OUT), (0, 0, 0, 0))

    for b_meta in biomes_meta:
        tiles = selected_by_biome[b_meta["id"]]
        start_row = b_meta["startRow"]
        for idx, (hsh, _cnt, _hue, _val) in enumerate(tiles):
            tile_16 = Image.frombytes("RGBA", (TILE_SRC, TILE_SRC), sample_bytes[hsh])
            tile_32 = tile_16.resize((TILE_OUT, TILE_OUT), Image.Resampling.NEAREST)
        for idx, (hsh, _cnt, _hue, _val, _sig) in enumerate(tiles):
            tile_im = Image.frombytes("RGBA", (tile_src, tile_src), sample_bytes[hsh])
            if tile_src != TILE_OUT:
                tile_im = tile_im.resize((TILE_OUT, TILE_OUT), Image.Resampling.NEAREST)
            r = start_row + (idx // COLS)
            c = idx % COLS
            sheet.paste(tile_32, (c * TILE_OUT, r * TILE_OUT))
            sheet.paste(tile_im, (c * TILE_OUT, r * TILE_OUT))

    REGION_DIR.mkdir(parents=True, exist_ok=True)
    out_file = REGION_DIR / f"{spec['id']}.png"
    sheet.save(out_file, format="PNG", optimize=True)
    size_kb = out_file.stat().st_size / 1024.0
    total_tiles = sum(b["tileCount"] for b in biomes_meta)

    print(
        f"Gen {spec['gen']} ({spec['version']:7s}) | maps={used_maps:3d} | "
        f"Gen {spec['gen']} ({spec['version']:8s}) | maps={used_maps:3d} | src={tile_src}px | "
        f"tiles={total_tiles:4d} | sheet={sheet.width}x{sheet.height} ({size_kb:6.1f} KB) | "
        + ", ".join(f"{b['id']}:{b['tileCount']}" for b in biomes_meta)
    )

    return {
        "id": spec["id"],
        "name": spec["name"],
        "category": "tileset",
        "gen": spec["gen"],
        "version": spec["version"],
        "file": f"region_sources/{spec['id']}.png",
        "width": sheet.width,
        "height": sheet.height,
        "tileSize": TILE_OUT,
        "biomes": biomes_meta,
    }


def main() -> None:
    super_entries = [build_for_gen(spec) for spec in GEN_SPECS]

    idx_data = json.loads(INDEX_PATH.read_text(encoding="utf-8"))
    other_entries: list[dict] = []
    for entry in idx_data.get("sources", []):
        eid = entry.get("id", "")
        if eid.startswith("super_tileset_g"):
            continue
        if eid == "tileset_32x32":
            e = dict(entry)
            e["name"] = "Tileset FireRed Clássico (32×32)"
            e["gen"] = 1
            e["version"] = "FRLG"
            other_entries.append(e)
            continue
        other_entries.append(entry)

    merged = super_entries + other_entries
    INDEX_PATH.write_text(
        json.dumps({"sources": merged}, indent=2, ensure_ascii=False) + "\n",
        encoding="utf-8",
    )
    print(f"\nUpdated {INDEX_PATH} ({len(merged)} total sources).")


if __name__ == "__main__":
    main()
