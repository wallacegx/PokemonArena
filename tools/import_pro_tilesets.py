#!/usr/bin/env python3
"""Download and normalize transparent 32x32 Pokemon Essentials / fan-project tilesets
for Gen 1..Gen 5 into `public/assets/tilesets_pro/g{1..5}/` and register them cleanly
at the top of `public/assets/firered_sources/index.json`.

Normalizes 16px-native Pokenet sheets (Gen 4) via 2x NEAREST so every Pro tileset
shares a uniform 32x32 pixel grid, keys out legacy RPG Maker solid filler backgrounds,
and removes redundant duplicate sheets.
"""

from __future__ import annotations

import json
from pathlib import Path
import urllib.parse
import urllib.request
from PIL import Image

PROJECT_ROOT = Path(__file__).resolve().parent.parent
PRO_ROOT = PROJECT_ROOT / "public" / "assets" / "tilesets_pro"
INDEX_PATH = PROJECT_ROOT / "public" / "assets" / "firered_sources" / "index.json"

HEADERS = {"User-Agent": "PokemonArenaProTilesets/1.0"}

# (id, name, gen, version, repo, path_in_repo, src_tile_size)
TILESET_SPECS: list[tuple[str, str, int, str, str, str, int]] = [
    # Gen 1 — FireRed / Essentials v21 (32x32 native)
    ("pro_g1_outside", "★ Pro: Exterior FRLG / Essentials", 1, "FRLG", "Manurocker95/Pokemon-Essentials-21-With-Unofficial-EBDX", "Graphics/Tilesets/Outside.png", 32),
    ("pro_g1_caves", "★ Pro: Cavernas", 1, "FRLG", "Manurocker95/Pokemon-Essentials-21-With-Unofficial-EBDX", "Graphics/Tilesets/Caves.png", 32),
    ("pro_g1_forest", "★ Pro: Floresta / Dungeon", 1, "FRLG", "Manurocker95/Pokemon-Essentials-21-With-Unofficial-EBDX", "Graphics/Tilesets/Dungeon forest.png", 32),
    ("pro_g1_dungeon_cave", "★ Pro: Caverna Profunda", 1, "FRLG", "Manurocker95/Pokemon-Essentials-21-With-Unofficial-EBDX", "Graphics/Tilesets/Dungeon cave.png", 32),
    ("pro_g1_gyms", "★ Pro: Ginásios", 1, "FRLG", "Manurocker95/Pokemon-Essentials-21-With-Unofficial-EBDX", "Graphics/Tilesets/Gyms interior.png", 32),
    ("pro_g1_tower", "★ Pro: Torre / Cemitério", 1, "FRLG", "Manurocker95/Pokemon-Essentials-21-With-Unofficial-EBDX", "Graphics/Tilesets/Graveyard tower interior.png", 32),
    ("pro_g1_mansion", "★ Pro: Mansão", 1, "FRLG", "Manurocker95/Pokemon-Essentials-21-With-Unofficial-EBDX", "Graphics/Tilesets/Mansion interior.png", 32),
    ("pro_g1_ruins", "★ Pro: Ruínas", 1, "FRLG", "Manurocker95/Pokemon-Essentials-21-With-Unofficial-EBDX", "Graphics/Tilesets/Ruins interior.png", 32),
    ("pro_g1_underwater", "★ Pro: Subaquático", 1, "FRLG", "Manurocker95/Pokemon-Essentials-21-With-Unofficial-EBDX", "Graphics/Tilesets/Underwater.png", 32),
    ("pro_g1_factory", "★ Pro: Fábrica / Usina", 1, "FRLG", "Manurocker95/Pokemon-Essentials-21-With-Unofficial-EBDX", "Graphics/Tilesets/Factory interior.png", 32),
    ("pro_g1_interior", "★ Pro: Interiores Gerais", 1, "FRLG", "Manurocker95/Pokemon-Essentials-21-With-Unofficial-EBDX", "Graphics/Tilesets/Interior general.png", 32),

    # Gen 2 — Johto HGSS (32x32 native)
    ("pro_g2_hgss_outside", "★ Pro: HGSS Exterior + Torre Queimada", 2, "HGSS", "jls-dchrn/HGSS_pokemon_tileset", "Buildings/Fused_with_basics/outside_with_bured_tower.png", 32),
    ("pro_g2_hgss_buildings", "★ Pro: HGSS Prédios & Casas", 2, "HGSS", "jls-dchrn/HGSS_pokemon_tileset", "Buildings/Buildings_hgss_transparent.png", 32),

    # Gen 3 — Hoenn / MK-Starter-Kit (32x32 native RGBA)
    ("pro_g3_mk_trees", "★ Pro: Árvores & Floresta", 3, "Emerald", "Marijnher/MK-Starter-Kit", "gfx/tilesets/trees.png", 32),
    ("pro_g3_mk_water", "★ Pro: Água & Costa", 3, "Emerald", "Marijnher/MK-Starter-Kit", "gfx/tilesets/water.png", 32),
    ("pro_g3_mk_mountains", "★ Pro: Montanhas & Penhascos", 3, "Emerald", "Marijnher/MK-Starter-Kit", "gfx/tilesets/mountains.png", 32),
    ("pro_g3_mk_paths", "★ Pro: Trilhas & Estradas", 3, "Emerald", "Marijnher/MK-Starter-Kit", "gfx/tilesets/paths.png", 32),
    ("pro_g3_mk_buildings", "★ Pro: Prédios & Casas", 3, "Emerald", "Marijnher/MK-Starter-Kit", "gfx/tilesets/buildings.png", 32),
    ("pro_g3_mk_fences", "★ Pro: Cercas & Placas", 3, "Emerald", "Marijnher/MK-Starter-Kit", "gfx/tilesets/fences_and_rails.png", 32),
    ("pro_g3_mk_common", "★ Pro: Terreno Comum & Grama", 3, "Emerald", "Marijnher/MK-Starter-Kit", "gfx/tilesets/common.png", 32),

    # Gen 4 — Sinnoh / Battle Frontier / Classic Packs (16x16 native -> 2x NEAREST 32x32)
    ("pro_g4_pokenet_n1", "★ Pro: Sinnoh & Cidades Pack 1", 4, "Platinum", "StrickenFromHistory/PocketMonstersOnline", "Client/res/maps/normal1.png", 16),
    ("pro_g4_pokenet_n2", "★ Pro: Sinnoh & Ginásios Pack 2", 4, "Platinum", "StrickenFromHistory/PocketMonstersOnline", "Client/res/maps/normal2.png", 16),
    ("pro_g4_pokenet_n3", "★ Pro: Sinnoh & Interiores Pack 3", 4, "Platinum", "StrickenFromHistory/PocketMonstersOnline", "Client/res/maps/normal3.png", 16),
    ("pro_g4_pokenet_n4", "★ Pro: Sinnoh & Mansões Pack 4", 4, "Platinum", "StrickenFromHistory/PocketMonstersOnline", "Client/res/maps/normal4.png", 16),
    ("pro_g4_pokenet_n5", "★ Pro: Sinnoh, Cavernas & Estações Pack 5", 4, "Platinum", "StrickenFromHistory/PocketMonstersOnline", "Client/res/maps/normal5.png", 16),
    ("pro_g4_pokenet_n6", "★ Pro: Sinnoh Neve & Frontier Pack 6", 4, "Platinum", "StrickenFromHistory/PocketMonstersOnline", "Client/res/maps/normal6.png", 16),

    # Gen 5 — Unova BW / B2W2 (32x32 native Essentials)
    ("pro_g5_bw_spring", "★ Pro: Unova Exterior Primavera", 5, "B2W2", "FloofyPanthar/Pokemon-Essentials-Gen-5-v17.2", "Graphics/Tilesets/Outdoor__spring.png", 32),
    ("pro_g5_bw_summer", "★ Pro: Unova Exterior Verão", 5, "B2W2", "FloofyPanthar/Pokemon-Essentials-Gen-5-v17.2", "Graphics/Tilesets/Outdoor_summer.png", 32),
    ("pro_g5_bw_fall", "★ Pro: Unova Exterior Outono", 5, "B2W2", "FloofyPanthar/Pokemon-Essentials-Gen-5-v17.2", "Graphics/Tilesets/Outdoor_fall.png", 32),
    ("pro_g5_bw_main", "★ Pro: Unova Tileset Principal", 5, "B2W2", "FloofyPanthar/Pokemon-Essentials-Gen-5-v17.2", "Graphics/Tilesets/BWTileset.png", 32),
    ("pro_g5_bw_cave", "★ Pro: Unova Cavernas", 5, "B2W2", "FloofyPanthar/Pokemon-Essentials-Gen-5-v17.2", "Graphics/Tilesets/Cave.png", 32),
    ("pro_g5_bw_ice_cave", "★ Pro: Unova Caverna de Gelo", 5, "B2W2", "FloofyPanthar/Pokemon-Essentials-Gen-5-v17.2", "Graphics/Tilesets/IceCave BW.png", 32),
    ("pro_g5_bw_gym", "★ Pro: Unova Ginásio", 5, "B2W2", "FloofyPanthar/Pokemon-Essentials-Gen-5-v17.2", "Graphics/Tilesets/Gym.png", 32),
    ("pro_g5_bw_league", "★ Pro: Unova Liga Pokémon", 5, "B2W2", "FloofyPanthar/Pokemon-Essentials-Gen-5-v17.2", "Graphics/Tilesets/PokemonLeague.png", 32),
    ("pro_g5_bw_indoor", "★ Pro: Unova Interiores", 5, "B2W2", "FloofyPanthar/Pokemon-Essentials-Gen-5-v17.2", "Graphics/Tilesets/Indoor.png", 32),
]

_BRANCH_CACHE: dict[str, str] = {}


def get_default_branch(repo: str) -> str:
    if repo in _BRANCH_CACHE:
        return _BRANCH_CACHE[repo]
    url = f"https://api.github.com/repos/{repo}"
    req = urllib.request.Request(url, headers={**HEADERS, "Accept": "application/vnd.github+json"})
    with urllib.request.urlopen(req, timeout=15) as r:
        data = json.loads(r.read().decode("utf-8"))
    branch = data.get("default_branch", "main")
    _BRANCH_CACHE[repo] = branch
    return branch


def download_raw(repo: str, path_in_repo: str) -> bytes | None:
    branch = get_default_branch(repo)
    encoded_path = "/".join(urllib.parse.quote(seg) for seg in path_in_repo.split("/"))
    url = f"https://raw.githubusercontent.com/{repo}/{branch}/{encoded_path}"
    try:
        req = urllib.request.Request(url, headers=HEADERS)
        with urllib.request.urlopen(req, timeout=25) as r:
            return r.read()
    except Exception as exc:
        print(f"  FAIL {repo}/{path_in_repo}: {exc}")
        return None


def chroma_key_exact(im: Image.Image, rgb: tuple[int, int, int]) -> tuple[Image.Image, int]:
    """Turn exact opaque `rgb` key-color pixels into full transparency."""
    px = bytearray(im.tobytes())
    kr, kg, kb = rgb
    changed = 0
    for i in range(0, len(px), 4):
        if px[i + 3] > 0 and px[i] == kr and px[i + 1] == kg and px[i + 2] == kb:
            px[i] = px[i + 1] = px[i + 2] = px[i + 3] = 0
            changed += 1
    if changed == 0:
        return im, 0
    return Image.frombytes("RGBA", im.size, bytes(px)), changed


def postprocess_transparency() -> None:
    """Clean RPG Maker legacy key backgrounds verified in visual inspection."""
    # 1. Remove redundant duplicate files superseded by cleaner sets
    for stale in [
        PRO_ROOT / "g1" / "pro_g1_frlg_ext.png",
        PRO_ROOT / "g4" / "pro_g4_pokenet_pg1.png",
        PRO_ROOT / "g4" / "pro_g4_pokenet_pg3.png",
        PRO_ROOT / "g4" / "pro_g4_pokenet_pg4.png",
        PRO_ROOT / "g4" / "pro_g4_pokenet_pg5.png",
    ]:
        if stale.exists():
            stale.unlink()

    # 2. HGSS Buildings uses exact (255, 245, 104) bright yellow RPG Maker key color
    hgss_bld = PRO_ROOT / "g2" / "pro_g2_hgss_buildings.png"
    if hgss_bld.exists():
        with Image.open(hgss_bld) as raw_im:
            im = raw_im.convert("RGBA")
        cleaned, ch = chroma_key_exact(im, (255, 245, 104))
        if ch > 0:
            cleaned.save(hgss_bld, format="PNG", optimize=True)
            print(f"Keyed {ch} yellow pixels in {hgss_bld.name}")

    # 3. Unova Spring has pure (255, 0, 0) filler in the exact slots where Summer is transparent
    spr_path = PRO_ROOT / "g5" / "pro_g5_bw_spring.png"
    sum_path = PRO_ROOT / "g5" / "pro_g5_bw_summer.png"
    if spr_path.exists() and sum_path.exists():
        with Image.open(spr_path) as s_im, Image.open(sum_path) as m_im:
            spr = s_im.convert("RGBA")
            smm = m_im.convert("RGBA")
        if spr.size == smm.size:
            s_px = bytearray(spr.tobytes())
            m_px = smm.tobytes()
            ch = 0
            for i in range(0, len(s_px), 4):
                if s_px[i + 3] > 0 and s_px[i] == 255 and s_px[i + 1] == 0 and s_px[i + 2] == 0 and m_px[i + 3] == 0:
                    s_px[i] = s_px[i + 1] = s_px[i + 2] = s_px[i + 3] = 0
                    ch += 1
            if ch > 0:
                Image.frombytes("RGBA", spr.size, bytes(s_px)).save(spr_path, format="PNG", optimize=True)
                print(f"Keyed {ch} red filler pixels in {spr_path.name}")


def main() -> None:
    pro_entries: list[dict] = []

    for tid, name, gen, version, repo, path_in_repo, src_ts in TILESET_SPECS:
        dest_dir = PRO_ROOT / f"g{gen}"
        dest_dir.mkdir(parents=True, exist_ok=True)
        dest_file = dest_dir / f"{tid}.png"

        if not dest_file.is_file() or dest_file.stat().st_size == 0:
            raw = download_raw(repo, path_in_repo)
            if not raw:
                continue
            dest_file.write_bytes(raw)

        try:
            with Image.open(dest_file) as raw_im:
                im = raw_im.convert("RGBA")
        except Exception as exc:
            print(f"  INVALID PNG {dest_file.name}: {exc}")
            dest_file.unlink(missing_ok=True)
            continue

        # Upscale 16px-native Pokenet sheets to 1024x1024 (32px/tile) once cleanly
        if src_ts == 16 and im.width == 512 and im.height == 512:
            im = im.resize((im.width * 2, im.height * 2), Image.Resampling.NEAREST)
            im.save(dest_file, format="PNG", optimize=True)

        print(f"G{gen} | {tid:22s} | size={im.width:4d}x{im.height:<5d} | mod32=({im.width%32},{im.height%32})")

        pro_entries.append(
            {
                "id": tid,
                "name": name,
                "category": "tileset",
                "pro": True,
                "gen": gen,
                "version": version,
                "file": f"tilesets_pro/g{gen}/{tid}.png",
                "width": im.width,
                "height": im.height,
                "tileSize": 32,
            }
        )

    postprocess_transparency()

    idx_data = json.loads(INDEX_PATH.read_text(encoding="utf-8"))
    pro_ids = {e["id"] for e in pro_entries}
    rest = [
        e
        for e in idx_data.get("sources", [])
        if e.get("id") not in pro_ids and not e.get("pro")
    ]
    merged = pro_entries + rest
    INDEX_PATH.write_text(
        json.dumps({"sources": merged}, indent=2, ensure_ascii=False) + "\n",
        encoding="utf-8",
    )
    print(f"\nRegistered {len(pro_entries)} Pro tilesets in {INDEX_PATH} (total sources={len(merged)}).")


if __name__ == "__main__":
    main()
