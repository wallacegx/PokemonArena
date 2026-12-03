#!/usr/bin/env python3
"""Bake all 75 Godot FireRed Kanto battle scenes (.tscn) + RotasKanto.csv
into crisp 32x32 PNG arena maps and public/assets/data/kanto_maps.json.
"""

from __future__ import annotations

import base64
import csv
import json
import math
import re
import struct
from pathlib import Path
from typing import Any

import unicodedata
from PIL import Image, ImageStat

GODOT_ROOT = Path(r"C:\pokemon-autobattler-arena")
GODOT_MAPS_IMG_DIR = GODOT_ROOT / "Assets" / "Imagens" / "Mapas"
PROJECT_ROOT = Path(__file__).resolve().parent.parent
MAPS_OUT_DIR = PROJECT_ROOT / "public" / "assets" / "maps"
SOURCES_OUT_DIR = PROJECT_ROOT / "public" / "assets" / "firered_sources"
POKEDEX_PMDO_PATH = PROJECT_ROOT / "public" / "assets" / "data" / "pokedex_pmdo.json"
MOVES_PMDO_PATH = PROJECT_ROOT / "public" / "assets" / "data" / "moves_pmdo.json"
OUT_JSON_PATH = PROJECT_ROOT / "public" / "assets" / "data" / "kanto_maps.json"

TILE_SIZE = 32


def normalize_key(text: str) -> str:
    ascii_text = (
        unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode("ascii")
    )
    return re.sub(r"[^a-z0-9]", "", ascii_text.lower())


def load_species_lookup() -> dict[str, int]:
    data = json.loads(POKEDEX_PMDO_PATH.read_text(encoding="utf-8"))
    lookup: dict[str, int] = {}
    for entry in data.get("entries", {}).values():
        dex_id = int(entry["dex_id"])
        lookup[normalize_key(entry["slug"])] = dex_id
        lookup[normalize_key(entry["name"])] = dex_id
    # Explicit aliases for Godot CSV / .tres names
    lookup["nidoranf"] = 29
    lookup["nidoranm"] = 32
    lookup["mrmime"] = 122
    lookup["farfetchd"] = 83
    return lookup


def load_moves_lookup() -> dict[str, str]:
    data = json.loads(MOVES_PMDO_PATH.read_text(encoding="utf-8"))
    lookup: dict[str, str] = {}
    for mv in data.get("moves", {}).values():
        lookup[normalize_key(mv["slug"])] = mv["slug"]
        lookup[normalize_key(mv["name"])] = mv["slug"]
    return lookup


def parse_vec2i(val: str, default: tuple[int, int] = (0, 0)) -> tuple[int, int]:
    m = re.search(r"Vector2i\(\s*(-?\d+)\s*,\s*(-?\d+)\s*\)", val)
    return (int(m.group(1)), int(m.group(2))) if m else default


def parse_vec2(val: str, default: tuple[float, float] = (0.0, 0.0)) -> tuple[float, float]:
    m = re.search(r"Vector2\(\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*\)", val)
    return (float(m.group(1)), float(m.group(2))) if m else default


def decode_tile_map_data(b64_text: str) -> list[tuple[int, int, int, int, int, int]]:
    raw = base64.b64decode(b64_text)
    if len(raw) < 2:
        return []
    cells: list[tuple[int, int, int, int, int, int]] = []
    for off in range(2, len(raw), 12):
        if off + 12 > len(raw):
            break
        x, y, src_id, ax, ay, alt = struct.unpack("<hhHHHH", raw[off : off + 12])
        cells.append((x, y, src_id, ax, ay, alt))
    return cells


def parse_tscn(
    scene_path: Path,
    species_lookup: dict[str, int],
    moves_lookup: dict[str, str],
    tex_cache: dict[Path, Image.Image],
) -> dict[str, Any]:
    txt = scene_path.read_text(encoding="utf-8", errors="ignore")

    # 1. External resources
    ext_res: dict[str, str] = {}
    for m in re.finditer(
        r'\[ext_resource\s+[^\]]*path="([^"]+)"[^\]]*id="([^"]+)"[^\]]*\]', txt
    ):
        ext_res[m.group(2)] = m.group(1)

    # 2. Split sections cleanly (header lines can contain nested brackets like groups=["Pokemons"])
    section_re = re.compile(r"^\[(.*)\]\s*$", re.MULTILINE)
    matches = list(section_re.finditer(txt))
    sections: list[tuple[str, dict[str, str]]] = []
    for i, m in enumerate(matches):
        header = m.group(1)
        start = m.end()
        end = matches[i + 1].start() if i + 1 < len(matches) else len(txt)
        body = txt[start:end]
        kv: dict[str, str] = {}
        for ln in body.splitlines():
            ln = ln.strip()
            if "=" in ln and not ln.startswith(";"):
                k, v = ln.split("=", 1)
                kv[k.strip()] = v.strip()
        sections.append((header, kv))

    atlas_sources: dict[str, dict[str, Any]] = {}
    tilesets: dict[str, dict[int, str]] = {}
    instance_resources: dict[str, dict[str, Any]] = {}
    layer_data: dict[str, dict[str, Any]] = {}
    pokemon_nodes: list[dict[str, Any]] = []

    for header, kv in sections:
        if header.startswith("sub_resource "):
            id_m = re.search(r'id="([^"]+)"', header)
            type_m = re.search(r'type="([^"]+)"', header)
            if not id_m or not type_m:
                continue
            sub_id, sub_type = id_m.group(1), type_m.group(1)

            if sub_type == "TileSetAtlasSource":
                tex_m = re.search(r'ExtResource\("([^"]+)"\)', kv.get("texture", ""))
                atlas_sources[sub_id] = {
                    "tex_path": ext_res.get(tex_m.group(1), "") if tex_m else "",
                    "margins": parse_vec2i(kv.get("margins", ""), (0, 0)),
                    "separation": parse_vec2i(kv.get("separation", ""), (0, 0)),
                    "region_size": parse_vec2i(kv.get("texture_region_size", ""), (32, 32)),
                }
            elif sub_type == "TileSet":
                src_map: dict[int, str] = {}
                for k, v in kv.items():
                    sm = re.match(r"sources/(\d+)", k)
                    vm = re.search(r'SubResource\("([^"]+)"\)', v)
                    if sm and vm:
                        src_map[int(sm.group(1))] = vm.group(1)
                tilesets[sub_id] = src_map
            elif sub_type == "Resource":
                sp_m = re.search(r'ExtResource\("([^"]+)"\)', kv.get("species_data", ""))
                mv_m = re.search(r'ExtResource\("([^"]+)"\)', kv.get("ataque_basico", ""))
                sp_res = ext_res.get(sp_m.group(1), "") if sp_m else ""
                mv_res = ext_res.get(mv_m.group(1), "") if mv_m else ""
                instance_resources[sub_id] = {
                    "species_stem": Path(sp_res).stem if sp_res else "",
                    "level": int(kv.get("current_level", "5")),
                    "move_stem": Path(mv_res).stem if mv_res else "",
                    "is_boss": kv.get("is_boss", "false").lower() == "true",
                }

        elif header.startswith("node "):
            name_m = re.search(r'name="([^"]+)"', header)
            if not name_m:
                continue
            node_name = name_m.group(1)

            if node_name in ("Chao", "Paredes", "Boneco") and "tile_map_data" in kv:
                b64_m = re.search(r'PackedByteArray\("([^"]+)"\)', kv["tile_map_data"])
                ts_m = re.search(r'SubResource\("([^"]+)"\)', kv.get("tile_set", ""))
                if b64_m and ts_m:
                    layer_data[node_name] = {
                        "cells": decode_tile_map_data(b64_m.group(1)),
                        "tileset_id": ts_m.group(1),
                    }
            elif node_name.startswith("Pokemon") and "position" in kv:
                inst_m = re.search(r'SubResource\("([^"]+)"\)', kv.get("instance_data", ""))
                pos = parse_vec2(kv.get("position", ""))
                pokemon_nodes.append(
                    {
                        "pos": pos,
                        "is_boss_node": kv.get("is_boss", "false").lower() == "true",
                        "inst_id": inst_m.group(1) if inst_m else "",
                    }
                )

    chao_cells = layer_data.get("Chao", {}).get("cells", [])
    paredes_cells = layer_data.get("Paredes", {}).get("cells", [])
    all_cells = chao_cells + paredes_cells

    if not all_cells:
        raise ValueError(f"No tile cells in {scene_path.name}")

    min_x = min(c[0] for c in all_cells)
    max_x = max(c[0] for c in all_cells)
    min_y = min(c[1] for c in all_cells)
    max_y = max(c[1] for c in all_cells)
    grid_w = max_x - min_x + 1
    grid_h = max_y - min_y + 1

    canvas = Image.new("RGBA", (grid_w * TILE_SIZE, grid_h * TILE_SIZE), (10, 13, 20, 255))

    def draw_layer(layer_name: str) -> None:
        info = layer_data.get(layer_name)
        if not info:
            return
        src_map = tilesets.get(info["tileset_id"], {})
        for x, y, src_id, ax, ay, alt in info["cells"]:
            atlas_id = src_map.get(src_id)
            if not atlas_id:
                continue
            atlas = atlas_sources.get(atlas_id)
            if not atlas or not atlas["tex_path"]:
                continue
            rel = atlas["tex_path"].replace("res://", "")
            tex_file = GODOT_ROOT / rel
            if not tex_file.is_file():
                continue
            img = tex_cache.get(tex_file)
            if img is None:
                img = Image.open(tex_file).convert("RGBA")
                tex_cache[tex_file] = img

            mx, my = atlas["margins"]
            sx, sy = atlas["separation"]
            tw, th = atlas["region_size"]
            px = mx + ax * (tw + sx)
            py = my + ay * (th + sy)
            if px < 0 or py < 0 or px + tw > img.width or py + th > img.height:
                continue
            tile = img.crop((px, py, px + tw, py + th))
            if alt & 0x4000:
                tile = tile.transpose(Image.Transpose.TRANSPOSE)
            if alt & 0x1000:
                tile = tile.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
            if alt & 0x2000:
                tile = tile.transpose(Image.Transpose.FLIP_TOP_BOTTOM)
            if tile.size != (TILE_SIZE, TILE_SIZE):
                tile = tile.resize((TILE_SIZE, TILE_SIZE), Image.Resampling.NEAREST)

            dest_x = (x - min_x) * TILE_SIZE
            dest_y = (y - min_y) * TILE_SIZE
            canvas.paste(tile, (dest_x, dest_y), tile)

    draw_layer("Chao")
    draw_layer("Paredes")
    draw_layer("Boneco")

    MAPS_OUT_DIR.mkdir(parents=True, exist_ok=True)
    stem = scene_path.stem
    canvas.save(MAPS_OUT_DIR / f"{stem}.png", format="PNG")

    chao_set = {(c[0] - min_x, c[1] - min_y) for c in chao_cells}
    wall_set = {(c[0] - min_x, c[1] - min_y) for c in paredes_cells}
    walls: list[dict[str, int]] = []
    for gy in range(grid_h):
        for gx in range(grid_w):
            if (gx, gy) in wall_set or (gx, gy) not in chao_set:
                walls.append({"x": gx, "y": gy})

    preset_enemies: list[dict[str, Any]] = []
    for pnode in pokemon_nodes:
        gx = max(0, min(grid_w - 1, math.floor(pnode["pos"][0] / TILE_SIZE) - min_x))
        gy = max(0, min(grid_h - 1, math.floor(pnode["pos"][1] / TILE_SIZE) - min_y))
        inst = instance_resources.get(pnode["inst_id"], {})
        dex_id = species_lookup.get(normalize_key(inst.get("species_stem", "")), 16)
        move_slug = moves_lookup.get(normalize_key(inst.get("move_stem", "")))
        preset_enemies.append(
            {
                "x": gx,
                "y": gy,
                "dexId": dex_id,
                "level": inst.get("level", 5),
                "isBoss": bool(pnode["is_boss_node"] or inst.get("is_boss", False)),
                **({"moveSlug": move_slug} if move_slug else {}),
            }
        )

    return {
        "sceneKey": stem,
        "image": f"maps/{stem}.png",
        "gridWidth": grid_w,
        "gridHeight": grid_h,
        "walls": walls,
        "presetEnemies": preset_enemies,
    }


def parse_lvl_range(raw: str) -> tuple[int, int]:
    cleaned = raw.replace("Fixo", "").strip()
    if "-" in cleaned:
        parts = cleaned.split("-", 1)
        return int(parts[0].strip()), int(parts[1].strip())
    if cleaned.isdigit():
        v = int(cleaned)
        return v, v
    return 5, 5


def parse_chance(raw: str) -> float:
    cleaned = raw.replace("%", "").replace(",", ".").strip()
    try:
        return float(cleaned)
    except ValueError:
        return 100.0


def build_kanto_maps(
    baked_scenes: dict[str, dict[str, Any]],
    species_lookup: dict[str, int],
) -> list[dict[str, Any]]:
    stages: list[dict[str, Any]] = []

    # 1. Tutorial (from Tutorial.tscn: Tauros vs Squirtle, Charmander, Bulbasaur)
    tut_scene = baked_scenes["Tutorial"]
    stages.append(
        {
            "id": "tutorial",
            "name": "Acampamento Inicial (Tutorial)",
            "subtitle": "Derrote os iniciais com o Tauros e escolha qual capturar (100% no tutorial)!",
            "isGym": False,
            "isTrainerBattle": False,
            "gen": 1,
            "capRange": "0-20",
            "difficulties": [
                {
                    "difficulty": 1,
                    "label": "Tutorial (Lv. 5)",
                    "sceneKey": tut_scene["sceneKey"],
                    "image": tut_scene["image"],
                    "gridWidth": tut_scene["gridWidth"],
                    "gridHeight": tut_scene["gridHeight"],
                    "walls": tut_scene["walls"],
                    "presetEnemies": tut_scene["presetEnemies"],
                    "encounters": [],
                }
            ],
        }
    )

    # 2. Parse RotasKanto.csv mirroring map_generator.gd
    csv_path = GODOT_ROOT / "RotasKanto.csv"
    groups: dict[str, dict[str, Any]] = {}
    group_order: list[str] = []
    current_group = ""

    with csv_path.open("r", encoding="utf-8-sig") as f:
        reader = csv.reader(f)
        next(reader, None)  # skip header
        for row in reader:
            if len(row) < 10:
                continue
            fase = row[0].replace("\xa0", " ").strip()
            req = row[1].replace("\xa0", " ").strip()
            cap_range = row[2].replace("\xa0", " ").strip()
            is_gym_str = row[3].replace("\xa0", " ").strip().lower()
            tipo_enc = row[4].replace("\xa0", " ").strip()
            poke_name = row[5].replace("\xa0", " ").strip()
            lvl_str = row[6].replace("\xa0", " ").strip()
            chance_str = row[7].replace("\xa0", " ").strip()
            boss_str = row[8].replace("\xa0", " ").strip().lower()

            if not fase:
                continue

            is_stage = False
            if current_group and fase.startswith(current_group + " "):
                rem = fase[len(current_group) + 1 :].strip()
                if rem.isdigit():
                    is_stage = True

            if not is_stage:
                current_group = fase
                if current_group not in groups:
                    groups[current_group] = {
                        "name": current_group,
                        "req": req,
                        "capRange": cap_range,
                        "isGym": is_gym_str in ("sim", "s"),
                        "diffs": {},
                    }
                    group_order.append(current_group)
                else:
                    if req:
                        groups[current_group]["req"] = req
                    if cap_range:
                        groups[current_group]["capRange"] = cap_range
                    if is_gym_str in ("sim", "s"):
                        groups[current_group]["isGym"] = True
            else:
                diff_num = int(fase.split(" ")[-1])
                if is_gym_str in ("sim", "s"):
                    groups[current_group]["isGym"] = True
                diffs = groups[current_group]["diffs"]
                if diff_num not in diffs:
                    diffs[diff_num] = []
                if poke_name:
                    dex_id = species_lookup.get(normalize_key(poke_name))
                    if dex_id is None:
                        raise ValueError(f"Unmapped CSV Pokemon name: {poke_name!r}")
                    lvl_min, lvl_max = parse_lvl_range(lvl_str)
                    is_boss = boss_str in ("sim", "s") and tipo_enc == "Boss do Mapa"
                    kind = "fixed" if tipo_enc in ("Inimigo Fixo", "Boss do Mapa") else "random"
                    diffs[diff_num].append(
                        {
                            "dexId": dex_id,
                            "lvlMin": lvl_min,
                            "lvlMax": lvl_max,
                            "chance": 100.0 if kind == "fixed" else parse_chance(chance_str),
                            "isBoss": is_boss,
                            "kind": kind,
                        }
                    )

    # Map display group names to scene prefixes
    def to_scene_prefix(name: str) -> str:
        return name.replace(" ", "_").replace(".", "").replace("'", "")

    # Pre-resolve requirement string -> stageKey ("tutorial_1", "rota_1_1", etc.)
    def resolve_req_key(req_str: str) -> str | None:
        clean = req_str.replace("\r", "").strip()
        if not clean:
            return "tutorial_1"
        lines = [
            ln.strip().rstrip("?").strip()
            for ln in clean.splitlines()
            if ln.strip() and ln.strip().upper() not in ("AND", "OR")
        ]
        if not lines:
            return "tutorial_1"
        first = lines[0]
        parts = first.split(" ")
        if parts[-1].isdigit():
            diff = int(parts[-1])
            gname = " ".join(parts[:-1]).strip()
        else:
            diff = 1
            gname = first
        gid = normalize_key(gname)
        for cand_name in group_order:
            if normalize_key(cand_name) == gid:
                return f"{to_scene_prefix(cand_name).lower()}_{diff}"
        return None

    # Build normalized lookup for baked .tscn scenes (handles Rota vs Rotas, accents)
    norm_baked: dict[str, dict[str, Any]] = {}
    for sk, sv in baked_scenes.items():
        norm_baked[normalize_key(sk)] = sv

    # Map missing Kanto CSV groups -> official FireRed/LeafGreen PNG filenames
    firered_map_sources: dict[str, list[str]] = {
        "vermiliongym": ["Game Boy Advance - Pokemon FireRed _ LeafGreen - Maps (Towns, Buildings, Etc.) - Vermilion City.png"],
        "rota910": [
            "Game Boy Advance - Pokemon FireRed _ LeafGreen - Maps (Caves, Forests, Oceans, Etc.) - Route 09.png",
            "Game Boy Advance - Pokemon FireRed _ LeafGreen - Maps (Caves, Forests, Oceans, Etc.) - Route 10.png",
        ],
        "celadongym": ["Game Boy Advance - Pokemon FireRed _ LeafGreen - Maps (Towns, Buildings, Etc.) - Celadon City.png"],
        "rockethideout": ["Game Boy Advance - Pokemon FireRed _ LeafGreen - Maps (Towns, Buildings, Etc.) - Rocket Hideout.png"],
        "silphcorockets": ["Game Boy Advance - Pokemon FireRed _ LeafGreen - Maps (Towns, Buildings, Etc.) - Silph Co..png"],
        "saffrongym": ["Game Boy Advance - Pokemon FireRed _ LeafGreen - Maps (Towns, Buildings, Etc.) - Saffron City.png"],
        "sleepingsnorlax": ["Game Boy Advance - Pokemon FireRed _ LeafGreen - Maps (Caves, Forests, Oceans, Etc.) - Route 12.png"],
        "rotas1215trainers": [
            "Game Boy Advance - Pokemon FireRed _ LeafGreen - Maps (Caves, Forests, Oceans, Etc.) - Route 12.png",
            "Game Boy Advance - Pokemon FireRed _ LeafGreen - Maps (Caves, Forests, Oceans, Etc.) - Route 13.png",
            "Game Boy Advance - Pokemon FireRed _ LeafGreen - Maps (Caves, Forests, Oceans, Etc.) - Route 14.png",
        ],
        "rotas1215": ["Game Boy Advance - Pokemon FireRed _ LeafGreen - Maps (Caves, Forests, Oceans, Etc.) - Route 15.png"],
        "goodrod": ["Game Boy Advance - Pokemon FireRed _ LeafGreen - Maps (Caves, Forests, Oceans, Etc.) - Route 19.png"],
        "rotas1618trainers": [
            "Game Boy Advance - Pokemon FireRed _ LeafGreen - Maps (Caves, Forests, Oceans, Etc.) - Route 16.png",
            "Game Boy Advance - Pokemon FireRed _ LeafGreen - Maps (Caves, Forests, Oceans, Etc.) - Route 17.png",
        ],
        "rotas1618": ["Game Boy Advance - Pokemon FireRed _ LeafGreen - Maps (Caves, Forests, Oceans, Etc.) - Route 18.png"],
        "fuchsiagym": ["Game Boy Advance - Pokemon FireRed _ LeafGreen - Maps (Towns, Buildings, Etc.) - Fuchsia City.png"],
        "rotas1921": ["Game Boy Advance - Pokemon FireRed _ LeafGreen - Maps (Caves, Forests, Oceans, Etc.) - Route 21.png"],
        "seafoamislands": ["Game Boy Advance - Pokemon FireRed _ LeafGreen - Maps (Caves, Forests, Oceans, Etc.) - Seafoam Islands.png"],
        "mtember": ["Game Boy Advance - Pokemon FireRed _ LeafGreen - Maps (Caves, Forests, Oceans, Etc.) - Mt. Ember.png"],
        "superrod": ["Game Boy Advance - Pokemon FireRed _ LeafGreen - Maps (Caves, Forests, Oceans, Etc.) - Water Path.png"],
        "pokemonmansionscientists": ["Game Boy Advance - Pokemon FireRed _ LeafGreen - Maps (Caves, Forests, Oceans, Etc.) - Pokemon Mansion.png"],
        "pokemonmansion": ["Game Boy Advance - Pokemon FireRed _ LeafGreen - Maps (Caves, Forests, Oceans, Etc.) - Pokemon Mansion.png"],
        "cinnabargym": ["Game Boy Advance - Pokemon FireRed _ LeafGreen - Maps (Towns, Buildings, Etc.) - Cinnabar Island.png"],
        "rota23": ["Game Boy Advance - Pokemon FireRed _ LeafGreen - Maps (Caves, Forests, Oceans, Etc.) - Route 23.png"],
        "victoryroadtrainers": ["Game Boy Advance - Pokemon FireRed _ LeafGreen - Maps (Caves, Forests, Oceans, Etc.) - Victory Road.png"],
        "elitefour": ["Game Boy Advance - Pokemon FireRed _ LeafGreen - Maps (Towns, Buildings, Etc.) - Indigo Plateau.png"],
        "champion": ["Game Boy Advance - Pokemon FireRed _ LeafGreen - Maps (Towns, Buildings, Etc.) - Indigo Plateau.png"],
        "ceruleancave": ["Game Boy Advance - Pokemon FireRed _ LeafGreen - Maps (Caves, Forests, Oceans, Etc.) - Cerulean Cave.png"],
    }

    tex_rgb_cache: dict[str, Image.Image] = {}

    def generate_firered_fallback_scene(
        group_name: str,
        scene_key: str,
        diff_num: int,
        encs: list[dict[str, Any]],
        is_gym: bool,
    ) -> dict[str, Any]:
        g_norm = normalize_key(group_name)
        src_list = firered_map_sources.get(
            g_norm,
            ["Game Boy Advance - Pokemon FireRed _ LeafGreen - Maps (Caves, Forests, Oceans, Etc.) - Route 01.png"],
        )
        src_filename = src_list[(diff_num - 1) % len(src_list)]
        src_img = tex_rgb_cache.get(src_filename)
        if src_img is None:
            src_img = Image.open(GODOT_MAPS_IMG_DIR / src_filename).convert("RGBA")
            tex_rgb_cache[src_filename] = src_img

        # Crop 240x176 GBA tiles (15x11 x 16px) and upscale 2x nearest -> 480x352
        # Reject empty white/black/transparent margins from Spriters-Resource sheets!
        crop_w, crop_h = 240, 176
        grid_w, grid_h = 15, 11
        y_start = 48 if src_img.height > 260 else 0
        candidates: list[tuple[float, int, int]] = []
        step_x = max(48, (src_img.width - crop_w) // 12) if src_img.width > crop_w else 16
        step_y = max(48, (src_img.height - y_start - crop_h) // 12) if src_img.height > y_start + crop_h else 16
        for cy in range(y_start, max(y_start + 1, src_img.height - crop_h + 1), step_y):
            for cx in range(0, max(1, src_img.width - crop_w + 1), step_x):
                patch = src_img.crop((cx, cy, cx + crop_w, cy + crop_h))
                thumb = patch.resize((30, 22), Image.Resampling.NEAREST)
                pxs = list(thumb.getdata()) if not hasattr(thumb, "get_flattened_data") else list(thumb.get_flattened_data())
                total_px = len(pxs)
                valid = 0
                unique_cols: set[tuple[int, int, int]] = set()
                for r, g, b, a in pxs:
                    if a < 240:
                        continue
                    if r > 246 and g > 246 and b > 246:
                        continue
                    if r < 10 and g < 10 and b < 10:
                        continue
                    valid += 1
                    unique_cols.add((r >> 4, g >> 4, b >> 4))
                valid_ratio = valid / total_px
                if valid_ratio >= 0.96 and len(unique_cols) >= 6:
                    score = valid_ratio * 1000.0 + len(unique_cols) * 3.0
                    candidates.append((score, cx, cy))
                elif valid_ratio >= 0.70 and len(unique_cols) >= 6:
                    score = valid_ratio * 100.0 + len(unique_cols)
                    candidates.append((score, cx, cy))

        if candidates:
            candidates.sort(key=lambda t: t[0], reverse=True)
            top_pool = [c for c in candidates if c[0] >= candidates[0][0] * 0.85]
            pick = top_pool[(diff_num - 1) % len(top_pool)]
            best_x, best_y = pick[1], pick[2]
        else:
            best_x = max(0, (src_img.width - crop_w) // 2)
            best_y = max(0, (src_img.height - crop_h) // 2)

        cropped = src_img.crop((best_x, best_y, best_x + crop_w, best_y + crop_h))
        upscaled = cropped.resize((grid_w * TILE_SIZE, grid_h * TILE_SIZE), Image.Resampling.NEAREST)
        upscaled.save(MAPS_OUT_DIR / f"{scene_key}.png", format="PNG")

        walls = [
            {"x": gx, "y": gy}
            for gy in range(grid_h)
            for gx in range(grid_w)
            if gx == 0 or gx == grid_w - 1 or gy == 0 or gy == grid_h - 1
        ]

        # Build enemy spawns from CSV encounters
        fixed_encs = [e for e in encs if e["kind"] == "fixed"]
        chosen_encs = fixed_encs if fixed_encs else encs[: min(3, len(encs))]
        if not chosen_encs:
            chosen_encs = [{"dexId": 16, "lvlMin": 10, "lvlMax": 10, "isBoss": False}]

        count = min(6, max(1, len(chosen_encs)))
        spawn_slots = [
            (7, 3),
            (4, 3),
            (10, 3),
            (5, 4),
            (9, 4),
            (7, 2),
        ]
        preset_enemies: list[dict[str, Any]] = []
        for idx in range(count):
            enc = chosen_encs[idx % len(chosen_encs)]
            sx, sy = spawn_slots[idx]
            preset_enemies.append(
                {
                    "x": sx,
                    "y": sy,
                    "dexId": enc["dexId"],
                    "level": enc["lvlMin"],
                    "isBoss": bool(enc["isBoss"]),
                }
            )

        return {
            "sceneKey": scene_key,
            "image": f"maps/{scene_key}.png",
            "gridWidth": grid_w,
            "gridHeight": grid_h,
            "walls": walls,
            "presetEnemies": preset_enemies,
        }

    for gname in group_order:
        g = groups[gname]
        prefix = to_scene_prefix(gname)
        map_id = prefix.lower()
        diff_entries: list[dict[str, Any]] = []

        for diff_num in sorted(g["diffs"].keys()):
            scene_key = f"{prefix}_{diff_num}"
            baked = baked_scenes.get(scene_key) or norm_baked.get(normalize_key(scene_key))
            if not baked and prefix.startswith("Rota_"):
                plural_key = "Rotas_" + prefix[5:] + f"_{diff_num}"
                baked = norm_baked.get(normalize_key(plural_key))
            if not baked:
                baked = generate_firered_fallback_scene(
                    gname, scene_key, diff_num, g["diffs"][diff_num], g["isGym"]
                )
                baked_scenes[baked["sceneKey"]] = baked

            encs = g["diffs"][diff_num]
            lvls = [e["lvlMin"] for e in encs] + [e["lvlMax"] for e in encs]
            min_l = min(lvls) if lvls else 1
            max_l = max(lvls) if lvls else 1
            label = f"{diff_num} (Lv. {min_l})" if min_l == max_l else f"{diff_num} (Lv. {min_l}–{max_l})"

            diff_entries.append(
                {
                    "difficulty": diff_num,
                    "label": label,
                    "sceneKey": baked["sceneKey"],
                    "image": baked["image"],
                    "gridWidth": baked["gridWidth"],
                    "gridHeight": baked["gridHeight"],
                    "walls": baked["walls"],
                    "presetEnemies": baked["presetEnemies"],
                    "encounters": encs,
                }
            )

        if not diff_entries:
            continue

        cap_high = 20
        if "-" in g["capRange"]:
            try:
                cap_high = int(g["capRange"].split("-")[-1].strip())
            except ValueError:
                cap_high = 20

        real_gym_ids = {
            "pewter_gym",
            "cerulean_gym",
            "vermilion_gym",
            "celadon_gym",
            "saffron_gym",
            "fuchsia_gym",
            "cinnabar_gym",
            "viridian_gym",
        }
        is_trainer_battle = bool(g["isGym"])
        is_real_gym = is_trainer_battle and (map_id in real_gym_ids)

        req_key = resolve_req_key(g["req"])
        stages.append(
            {
                "id": map_id,
                "name": gname,
                "subtitle": (
                    "Ginásio de Kanto"
                    if is_real_gym
                    else "Batalha de Treinadores"
                    if is_trainer_battle
                    else "Rota Selvagem"
                ),
                "isGym": is_real_gym,
                "isTrainerBattle": is_trainer_battle,
                "gen": 1,
                "capRange": g["capRange"],
                "capMax": cap_high,
                **({"requirementStageKey": req_key} if req_key else {}),
                "difficulties": diff_entries,
            }
        )

    # Filter out requirements pointing to non-imported stages so progression never dead-ends
    valid_stage_keys = {
        f"{st['id']}_{d['difficulty']}"
        for st in stages
        for d in st["difficulties"]
    }
    for st in stages:
        rk = st.get("requirementStageKey")
        if rk and rk not in valid_stage_keys:
            st["requirementStageKey"] = "tutorial_1"

    return stages


def export_firered_sources() -> int:
    """Export official FireRed/LeafGreen map sheets & tilesets for the web Map Creator."""
    SOURCES_OUT_DIR.mkdir(parents=True, exist_ok=True)
    sources_meta: list[dict[str, Any]] = []

    # 1. Tilesets
    for fname, label, tile_sz in [
        ("tileset_32x32.png", "Tileset FireRed Kanto (32x32)", 32),
        ("tileset_tropical.png", "Tileset Tropical / Sevii (32x32)", 32),
    ]:
        src = GODOT_MAPS_IMG_DIR / fname
        if not src.is_file():
            continue
        im = Image.open(src).convert("RGBA")
        out_name = fname
        im.save(SOURCES_OUT_DIR / out_name, format="PNG")
        sources_meta.append(
            {
                "id": Path(out_name).stem,
                "name": label,
                "category": "tileset",
                "file": f"firered_sources/{out_name}",
                "width": im.width,
                "height": im.height,
                "tileSize": tile_sz,
            }
        )

    # 2. Official FireRed / LeafGreen Maps
    for p in sorted(GODOT_MAPS_IMG_DIR.glob("Game Boy Advance - Pokemon FireRed _ LeafGreen - Maps*.png")):
        short_name = p.stem.split(" - ")[-1].strip()
        if "Unused Maps" in short_name or "Link Rooms" in short_name:
            continue
        slug = re.sub(r"[^a-z0-9]+", "_", short_name.lower()).strip("_")
        out_name = f"fr_{slug}.png"
        im = Image.open(p).convert("RGBA")
        im.save(SOURCES_OUT_DIR / out_name, format="PNG")
        sources_meta.append(
            {
                "id": f"fr_{slug}",
                "name": short_name,
                "category": "map",
                "file": f"firered_sources/{out_name}",
                "width": im.width,
                "height": im.height,
                "tileSize": 16,
            }
        )

    index_path = SOURCES_OUT_DIR / "index.json"
    preserved_non_fr: list[dict[str, Any]] = []
    if index_path.is_file():
        try:
            existing = json.loads(index_path.read_text(encoding="utf-8")).get("sources", [])
            for entry in existing:
                eid = str(entry.get("id", ""))
                if not eid.startswith("fr_") and not eid.startswith("tileset_") and not eid.startswith("borda_"):
                    preserved_non_fr.append(entry)
        except Exception:
            preserved_non_fr = []

    sources_meta.extend(preserved_non_fr)
    index_path.write_text(
        json.dumps({"sources": sources_meta}, indent=2, ensure_ascii=False),
        encoding="utf-8",
    )
    return len(sources_meta)


def main() -> None:
    species_lookup = load_species_lookup()
    moves_lookup = load_moves_lookup()
    tex_cache: dict[Path, Image.Image] = {}

    baked_scenes: dict[str, dict[str, Any]] = {}
    scene_files = sorted((GODOT_ROOT / "Cenas" / "Batalha").glob("*.tscn"))
    for sp in scene_files:
        baked = parse_tscn(sp, species_lookup, moves_lookup, tex_cache)
        baked_scenes[baked["sceneKey"]] = baked

    stages = build_kanto_maps(baked_scenes, species_lookup)
    OUT_JSON_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUT_JSON_PATH.write_text(
        json.dumps(
            {
                "source": "pokemon-autobattler-arena (FireRed)",
                "sceneCount": len(baked_scenes),
                "stageCount": len(stages),
                "stages": stages,
            },
            indent=2,
            ensure_ascii=False,
        ),
        encoding="utf-8",
    )
    src_count = export_firered_sources()
    print(
        f"Baked {len(baked_scenes)} FireRed arena PNGs, {len(stages)} Kanto stages, and {src_count} FireRed sources -> {OUT_JSON_PATH}"
    )


if __name__ == "__main__":
    main()
