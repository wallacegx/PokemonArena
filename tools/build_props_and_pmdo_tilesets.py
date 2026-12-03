#!/usr/bin/env python3
"""Build two Map Editor upgrades:
1. Universal Transparent Props Kit (`public/assets/tilesets_pro/universal_props_coringa.png`)
   curating genuine transparent floating props (rocks, bushes, pillars, ice, fences, crates)
   into an 8-column 32x32 RGBA spritesheet with category `biomes` jump tags.
2. Compacted PMDO Mystery Dungeon tilesets (`public/assets/tilesets/pmdo_clean/*.png`)
   packed cleanly into 16-column 24x24 RGBA sheets (from existing + iconic DumpAsset biomes),
   and idempotently register both in `public/assets/firered_sources/index.json`.
"""

from __future__ import annotations

import hashlib
import io
import json
import math
import re
import struct
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Any

from PIL import Image

PROJECT_ROOT = Path(__file__).resolve().parent.parent
PRO_ROOT = PROJECT_ROOT / "public" / "assets" / "tilesets_pro"
PMDO_RAW_DIR = PROJECT_ROOT / "public" / "assets" / "tilesets" / "pmdo"
PMDO_CLEAN_DIR = PROJECT_ROOT / "public" / "assets" / "tilesets" / "pmdo_clean"
INDEX_PATH = PROJECT_ROOT / "public" / "assets" / "firered_sources" / "index.json"

PMDO_CONTENTS_URL = "https://api.github.com/repos/audinowho/DumpAsset/contents/Content/Tile"
PMDO_RAW_BASE = "https://raw.githubusercontent.com/audinowho/DumpAsset/master"
HEADERS = {"User-Agent": "PokemonArenaPropsAndPmdoBuilder/1.0"}

PROPS_TILE_SIZE = 32
PROPS_COLS = 8
MAX_PROPS_PER_SECTION = 40

PROP_SECTIONS: list[tuple[str, str, list[str]]] = [
    (
        "rocks",
        "🪨 Pedras & Caverna",
        ["g1/pro_g1_caves.png", "g1/pro_g1_dungeon_cave.png", "g5/pro_g5_bw_cave.png"],
    ),
    (
        "nature",
        "🌿 Arbustos & Natureza",
        ["g1/pro_g1_outside.png", "g1/pro_g1_forest.png", "g3/pro_g3_mk_trees.png"],
    ),
    (
        "structures",
        "🏛️ Ginásio & Ruínas",
        ["g1/pro_g1_gyms.png", "g1/pro_g1_ruins.png", "g1/pro_g1_tower.png", "g5/pro_g5_bw_gym.png"],
    ),
    (
        "ice",
        "❄️ Gelo & Cristais",
        ["g5/pro_g5_bw_ice_cave.png", "g4/pro_g4_pokenet_n6.png"],
    ),
    (
        "props",
        "🪧 Cercas, Caixas & Placas",
        [
            "g3/pro_g3_mk_fences.png",
            "g1/pro_g1_factory.png",
            "g1/pro_g1_interior.png",
            "g5/pro_g5_bw_indoor.png",
        ],
    ),
]

# Download up to ~8 iconic missing PMDO dungeon biomes (grouped by biome theme, max 1-2 per theme)
ICONIC_BIOME_GROUPS: list[tuple[int, list[str]]] = [
    (2, ["DarkCrater", "MtBlaze", "MagmaCavern", "FieryField", "Volcano"]),
    (2, ["BlizzardIsland", "CreviceCave", "MtFreeze", "FrostyForest", "GlacierPalace"]),
    (2, ["CrystalCave", "CrystalCrossing", "LapisCave"]),
    (2, ["SkyTower", "TemporalTower", "TemporalSpire", "SpacialRift", "DistortionWorld", "DarkHill"]),
    (1, ["NorthernDesert", "QuicksandCave", "ShimmerDesert"]),
]

FRIENDLY_PMDO_LABELS: dict[str, str] = {
    "AmpPlains": "Planície Elétrica (Amp Plains)",
    "AppleWoods": "Floresta das Maçãs (Apple Woods)",
    "BarrenValley": "Vale Árido (Barren Valley)",
    "BaseCamp": "Acampamento / Vila (Base Camp)",
    "BeachCave": "Caverna da Praia (Beach Cave)",
    "BeachWaves": "Costa & Ondas (Beach Waves)",
    "BlizzardIsland": "Ilha Nevasca (Blizzard Island)",
    "BrineCave": "Caverna Salina (Brine Cave)",
    "BuriedRelic1": "Relíquia Subterrânea I (Buried Relic)",
    "BuriedRelic2": "Relíquia Subterrânea II (Buried Relic)",
    "BuriedRelic3": "Relíquia Subterrânea III (Buried Relic)",
    "CreviceCave": "Caverna de Gelo (Crevice Cave)",
    "CrystalCave": "Caverna de Cristal (Crystal Cave)",
    "CrystalCrossing": "Cruzamento de Cristal (Crystal Crossing)",
    "DarkCrater": "Cratera de Lava (Dark Crater)",
    "DarkHill": "Colina Sombria (Dark Hill)",
    "DistortionWorld": "Mundo Distorcido (Distortion World)",
    "FieryField": "Campo Flamejante (Fiery Field)",
    "FrostyForest": "Floresta Congelada (Frosty Forest)",
    "GlacierPalace": "Palácio Glacial (Glacier Palace)",
    "LapisCave": "Caverna Lápis (Lapis Cave)",
    "MagmaCavern": "Caverna de Magma (Magma Cavern)",
    "MtBlaze": "Monte das Chamas (Mt. Blaze)",
    "MtFreeze": "Monte Congelado (Mt. Freeze)",
    "NorthernDesert": "Deserto do Norte (Northern Desert)",
    "QuicksandCave": "Caverna de Areia (Quicksand Cave)",
    "ShimmerDesert": "Deserto Cintilante (Shimmer Desert)",
    "SkyTower": "Torre do Céu (Sky Tower)",
    "SpacialRift": "Fenda Espacial (Spacial Rift)",
    "TemporalSpire": "Pináculo Temporal (Temporal Spire)",
    "TemporalTower": "Torre Temporal (Temporal Tower)",
    "Volcano": "Vulcão (Volcano)",
}

PMDO_TILE_SIZE = 24
PMDO_COLS = 16
PMDO_MAX_TILES = 320  # 20 rows max per compacted sheet


def friendly_pmdo_name(stem: str) -> str:
    if stem in FRIENDLY_PMDO_LABELS:
        return FRIENDLY_PMDO_LABELS[stem]
    spaced = re.sub(r"([a-z])([A-Z0-9])", r"\1 \2", stem)
    return spaced.strip()


def is_valid_transparent_prop(tile: Image.Image) -> tuple[bool, float]:
    """Filter strictly for whole, self-contained floating transparent props (no sliced wall/roof halves)."""
    px = list(tile.getdata())
    w, h = tile.size
    if w != PROPS_TILE_SIZE or h != PROPS_TILE_SIZE or len(px) != PROPS_TILE_SIZE * PROPS_TILE_SIZE:
        return False, 0.0

    def is_trans(x: int, y: int) -> bool:
        return px[y * w + x][3] < 32

    # Require strong transparency along left, right, and top 2px edges so sliced wall/building halves are rejected
    left_trans = sum(1 for y in range(h) for x in range(2) if is_trans(x, y)) / (2 * h)
    right_trans = sum(1 for y in range(h) for x in range(w - 2, w) if is_trans(x, y)) / (2 * h)
    top_trans = sum(1 for y in range(2) for x in range(w) if is_trans(x, y)) / (2 * w)
    bottom_trans = sum(1 for y in range(h - 2, h) for x in range(w) if is_trans(x, y)) / (2 * w)

    if left_trans < 0.55 or right_trans < 0.55:
        return False, 0.0
    if top_trans < 0.45 and bottom_trans < 0.45:
        return False, 0.0

    # All 4 extreme outer corners must have at least 1 transparent pixel
    corners = [(0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)]
    if sum(1 for cx, cy in corners if is_trans(cx, cy)) < 3:
        return False, 0.0

    # Opaque body check: enough substance in center, not almost empty and not filling edge-to-edge
    center_opaque = 0
    for y in range(6, h - 6):
        for x in range(6, w - 6):
            if px[y * w + x][3] > 128:
                center_opaque += 1
    if center_opaque < 80:
        return False, 0.0

    opaque_colors: set[tuple[int, int, int]] = set()
    opaque_count = 0
    for r, g, b, a in px:
        if a > 128:
            opaque_count += 1
            opaque_colors.add((r >> 3, g >> 3, b >> 3))

    opaque_ratio = opaque_count / len(px)
    if opaque_ratio < 0.16 or opaque_ratio > 0.78:
        return False, 0.0
    if len(opaque_colors) < 6:
        return False, 0.0

    edge_cleanliness = (left_trans + right_trans + top_trans) / 3.0
    fill_score = 1.0 - abs(opaque_ratio - 0.45) * 1.5
    variety_score = min(1.0, len(opaque_colors) / 26.0)
    return True, edge_cleanliness * 0.4 + fill_score * 0.35 + variety_score * 0.25


def tile_dedup_hash(tile: Image.Image) -> bytes:
    thumb = tile.resize((16, 16), Image.Resampling.NEAREST)
    return hashlib.sha1(thumb.tobytes()).digest()


def build_universal_props_kit() -> dict[str, Any]:
    seen_hashes: set[bytes] = set()
    section_results: list[tuple[str, str, list[Image.Image]]] = []

    for sec_id, sec_label, rel_files in PROP_SECTIONS:
        candidates: list[tuple[float, Image.Image, bytes]] = []
        local_hashes: set[bytes] = set()
        for rel in rel_files:
            path = PRO_ROOT / rel
            if not path.is_file():
                continue
            sheet = Image.open(path).convert("RGBA")
            cols = sheet.width // PROPS_TILE_SIZE
            rows = sheet.height // PROPS_TILE_SIZE
            for r in range(rows):
                for c in range(cols):
                    crop = sheet.crop(
                        (
                            c * PROPS_TILE_SIZE,
                            r * PROPS_TILE_SIZE,
                            (c + 1) * PROPS_TILE_SIZE,
                            (r + 1) * PROPS_TILE_SIZE,
                        )
                    )
                    ok, score = is_valid_transparent_prop(crop)
                    if not ok:
                        continue
                    h = tile_dedup_hash(crop)
                    if h in seen_hashes or h in local_hashes:
                        continue
                    local_hashes.add(h)
                    candidates.append((score, crop, h))

        candidates.sort(key=lambda item: item[0], reverse=True)
        chosen: list[Image.Image] = []
        for _, crop, h in candidates[:MAX_PROPS_PER_SECTION]:
            seen_hashes.add(h)
            chosen.append(crop)

        section_results.append((sec_id, sec_label, chosen))
        print(f"  [Props Kit] {sec_label}: {len(chosen)} props (de {len(candidates)} candidatos)")

    total_rows = 0
    biomes: list[dict[str, Any]] = []
    for sec_id, sec_label, tiles in section_results:
        if not tiles:
            continue
        sec_rows = math.ceil(len(tiles) / PROPS_COLS)
        biomes.append(
            {
                "id": sec_id,
                "label": sec_label,
                "startRow": total_rows,
                "tileCount": len(tiles),
            }
        )
        total_rows += sec_rows

    out_w = PROPS_COLS * PROPS_TILE_SIZE
    out_h = max(PROPS_TILE_SIZE, total_rows * PROPS_TILE_SIZE)
    canvas = Image.new("RGBA", (out_w, out_h), (0, 0, 0, 0))

    cur_row = 0
    for sec_id, sec_label, tiles in section_results:
        if not tiles:
            continue
        for idx, tile in enumerate(tiles):
            c = idx % PROPS_COLS
            r = cur_row + (idx // PROPS_COLS)
            canvas.paste(tile, (c * PROPS_TILE_SIZE, r * PROPS_TILE_SIZE))
        cur_row += math.ceil(len(tiles) / PROPS_COLS)

    out_path = PRO_ROOT / "universal_props_coringa.png"
    canvas.save(out_path, format="PNG")
    print(f"  -> Saved {out_path} ({out_w}x{out_h}, {sum(b['tileCount'] for b in biomes)} props total)")

    return {
        "id": "universal_props_coringa",
        "name": "🪨 Kit Coringa: Props Transparentes (32×32)",
        "category": "props",
        "file": "tilesets_pro/universal_props_coringa.png",
        "width": out_w,
        "height": out_h,
        "tileSize": PROPS_TILE_SIZE,
        "universal": True,
        "version": "Props",
        "biomes": biomes,
    }


def decode_pmdo_tile_bytes(raw: bytes) -> tuple[Image.Image | None, int]:
    if len(raw) < 8:
        return None, 0
    tile_size, tile_count = struct.unpack("<2i", raw[:8])
    if tile_size <= 0 or tile_count <= 0:
        return None, 0
    table_end = 8 + tile_count * 16
    if table_end > len(raw):
        return None, 0
    entries = [struct.unpack("<iiq", raw[8 + i * 16 : 8 + (i + 1) * 16]) for i in range(tile_count)]
    max_x = max(e[0] for e in entries)
    max_y = max(e[1] for e in entries)
    canvas = Image.new("RGBA", ((max_x + 1) * tile_size, (max_y + 1) * tile_size), (0, 0, 0, 0))
    valid = 0
    for x, y, off in entries:
        if off < 0 or off + 8 > len(raw):
            continue
        plen = struct.unpack("<Q", raw[off : off + 8])[0]
        png_bytes = raw[off + 8 : off + 8 + plen]
        if len(png_bytes) != plen or png_bytes[:8] != b"\x89PNG\r\n\x1a\n":
            continue
        tile_img = Image.open(io.BytesIO(png_bytes)).convert("RGBA")
        canvas.paste(tile_img, (x * tile_size, y * tile_size))
        valid += 1
    return (canvas if valid > 0 else None), tile_size


def download_missing_iconic_pmdo_tiles() -> None:
    try:
        req = urllib.request.Request(
            PMDO_CONTENTS_URL,
            headers={**HEADERS, "Accept": "application/vnd.github+json"},
        )
        with urllib.request.urlopen(req, timeout=20) as r:
            items = json.loads(r.read().decode("utf-8"))
    except Exception as exc:
        print(f"  [PMDO] Could not fetch DumpAsset Content/Tile listing ({exc}); using local PMDO sheets.")
        return

    available: dict[str, str] = {}
    for entry in items:
        name = entry.get("name", "")
        rel_path = entry.get("path", "")
        if name.endswith(".tile"):
            stem = Path(name).stem
            available[stem.lower()] = rel_path

    PMDO_RAW_DIR.mkdir(parents=True, exist_ok=True)
    downloaded = 0
    target_downloads = 8

    for max_in_group, candidates in ICONIC_BIOME_GROUPS:
        taken = 0
        for stem in candidates:
            if downloaded >= target_downloads or taken >= max_in_group:
                break
            dest = PMDO_RAW_DIR / f"{stem}.png"
            if dest.is_file():
                taken += 1
                continue
            rel = available.get(stem.lower())
            if not rel:
                continue
            encoded = "/".join(urllib.parse.quote(p) for p in rel.split("/"))
            url = f"{PMDO_RAW_BASE}/{encoded}"
            try:
                with urllib.request.urlopen(urllib.request.Request(url, headers=HEADERS), timeout=25) as r:
                    raw = r.read()
                img, tile_size = decode_pmdo_tile_bytes(raw)
                if img is not None and tile_size == PMDO_TILE_SIZE:
                    img.save(dest, format="PNG")
                    downloaded += 1
                    taken += 1
                    print(f"  [PMDO] Downloaded {stem}.tile -> {dest.name} ({img.width}x{img.height})")
                else:
                    print(f"  [PMDO] Skipped {stem}.tile (tile_size={tile_size})")
            except Exception as exc:
                print(f"  [PMDO] Failed {stem}.tile: {exc}")


def compact_pmdo_tileset(src_path: Path) -> dict[str, Any] | None:
    stem = src_path.stem
    img = Image.open(src_path).convert("RGBA")
    cols = img.width // PMDO_TILE_SIZE
    rows = img.height // PMDO_TILE_SIZE
    if cols <= 0 or rows <= 0:
        return None

    # Skip CanyonCamp if it came from 8x8 tile sheets
    if stem == "CanyonCamp":
        return None

    seen_exact: set[bytes] = set()
    unique_tiles: list[Image.Image] = []

    for r in range(rows):
        for c in range(cols):
            tile = img.crop(
                (
                    c * PMDO_TILE_SIZE,
                    r * PMDO_TILE_SIZE,
                    (c + 1) * PMDO_TILE_SIZE,
                    (r + 1) * PMDO_TILE_SIZE,
                )
            )
            px = list(tile.getdata())
            opaque = sum(1 for _, _, _, a in px if a > 16)
            if opaque < 4:
                continue
            digest = hashlib.sha1(tile.tobytes()).digest()
            if digest in seen_exact:
                continue
            seen_exact.add(digest)
            unique_tiles.append(tile)
            if len(unique_tiles) >= PMDO_MAX_TILES:
                break
        if len(unique_tiles) >= PMDO_MAX_TILES:
            break

    if len(unique_tiles) < 8:
        return None

    out_cols = min(PMDO_COLS, len(unique_tiles))
    out_rows = math.ceil(len(unique_tiles) / PMDO_COLS)
    out_w = PMDO_COLS * PMDO_TILE_SIZE if out_rows > 1 else out_cols * PMDO_TILE_SIZE
    out_h = out_rows * PMDO_TILE_SIZE

    canvas = Image.new("RGBA", (out_w, out_h), (0, 0, 0, 0))
    for idx, tile in enumerate(unique_tiles):
        cx = idx % PMDO_COLS
        cy = idx // PMDO_COLS
        canvas.paste(tile, (cx * PMDO_TILE_SIZE, cy * PMDO_TILE_SIZE))

    PMDO_CLEAN_DIR.mkdir(parents=True, exist_ok=True)
    out_path = PMDO_CLEAN_DIR / f"{stem}.png"
    canvas.save(out_path, format="PNG")
    print(f"  [PMDO Clean] {stem}: {len(unique_tiles)} unique 24x24 tiles -> {out_w}x{out_h}")

    return {
        "id": f"pmdo_tile_{stem.lower()}",
        "name": f"🌀 PMDO: {friendly_pmdo_name(stem)}",
        "category": "pmdo",
        "file": f"tilesets/pmdo_clean/{stem}.png",
        "width": out_w,
        "height": out_h,
        "tileSize": PMDO_TILE_SIZE,
        "universal": True,
        "version": "PMDO",
    }


def main() -> None:
    print("1) Building Universal Transparent Props Kit...")
    props_entry = build_universal_props_kit()

    print("\n2) Downloading missing iconic PMDO biomes & compacting PMDO sheets...")
    download_missing_iconic_pmdo_tiles()

    pmdo_entries: list[dict[str, Any]] = []
    # Check tile_size from existing pmdo index if present to ignore non-24x24 sheets cleanly
    pmdo_idx_path = PROJECT_ROOT / "public" / "assets" / "tilesets" / "tilesets_pmdo_index.json"
    tile_size_map: dict[str, int] = {}
    if pmdo_idx_path.is_file():
        idx_data = json.loads(pmdo_idx_path.read_text(encoding="utf-8"))
        for k, v in idx_data.get("tilesets", {}).items():
            tile_size_map[k] = int(v.get("tile_size", 24))

    for png in sorted(PMDO_RAW_DIR.glob("*.png")):
        if png.stem in tile_size_map and tile_size_map[png.stem] != PMDO_TILE_SIZE:
            print(f"  [PMDO] Skip {png.stem} (tile_size={tile_size_map[png.stem]})")
            continue
        entry = compact_pmdo_tileset(png)
        if entry:
            pmdo_entries.append(entry)

    print(f"\n3) Updating {INDEX_PATH} (Props=1, PMDO={len(pmdo_entries)})...")
    index_data = json.loads(INDEX_PATH.read_text(encoding="utf-8"))
    sources: list[dict[str, Any]] = [
        s
        for s in index_data.get("sources", [])
        if s.get("id") != "universal_props_coringa" and not str(s.get("id", "")).startswith("pmdo_tile_")
    ]
    sources.append(props_entry)
    sources.extend(pmdo_entries)
    index_data["sources"] = sources
    INDEX_PATH.write_text(json.dumps(index_data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"Done! Total sources in index.json: {len(sources)}")


if __name__ == "__main__":
    main()
