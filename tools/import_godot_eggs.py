#!/usr/bin/env python3
"""Extract Godot egg items, rarity tiers, hatch pools, and 151 Kanto loot tables."""

from __future__ import annotations

import json
import re
from pathlib import Path

GODOT_ROOT = Path(r"C:\pokemon-autobattler-arena")
EGGS_DIR = GODOT_ROOT / "Recursos" / "Itens" / "Eggs"
POKE_DIR = GODOT_ROOT / "Recursos" / "Pokemons"

PROJECT_ROOT = Path(__file__).resolve().parent.parent
PMDO_DEX_PATH = PROJECT_ROOT / "public" / "assets" / "data" / "pokedex_pmdo.json"
OUT_PATH = PROJECT_ROOT / "public" / "assets" / "data" / "eggs_godot.json"

MANUAL_SLUG_OVERRIDES: dict[str, int] = {
    "nidoran_f": 29,
    "nidoranf": 29,
    "nidoran-f": 29,
    "nidoran_m": 32,
    "nidoranm": 32,
    "nidoran-m": 32,
    "farfetchd": 83,
    "farfetch'd": 83,
    "mr_mime": 122,
    "mrmime": 122,
    "mr. mime": 122,
}


def build_name_map() -> dict[str, int]:
    dex_data = json.loads(PMDO_DEX_PATH.read_text(encoding="utf-8"))
    entries = dex_data["entries"] if isinstance(dex_data, dict) and "entries" in dex_data else dex_data
    mapping: dict[str, int] = dict(MANUAL_SLUG_OVERRIDES)
    iterable = entries.values() if isinstance(entries, dict) else entries
    for entry in iterable:
        dex_id = int(entry["dex_id"])
        if dex_id > 151:
            continue
        name = str(entry["name"]).strip().lower()
        slug = str(entry.get("slug") or "").strip().lower()
        mapping[name] = dex_id
        mapping[name.replace(" ", "_").replace("-", "_").replace(".", "").replace("'", "")] = dex_id
        if slug:
            mapping[slug] = dex_id
    return mapping


def resolve_dex(stem: str, name_map: dict[str, int]) -> int:
    k = stem.strip().lower()
    if k in name_map:
        return name_map[k]
    k2 = k.replace("-", "_").replace(" ", "_").replace(".", "").replace("'", "")
    if k2 in name_map:
        return name_map[k2]
    raise KeyError(f"Unmapped Godot Pokemon resource stem: {stem!r}")


def parse_eggs(name_map: dict[str, int]) -> list[dict]:
    eggs: list[dict] = []
    for path in sorted(EGGS_DIR.glob("*.tres")):
        txt = path.read_text(encoding="utf-8", errors="ignore")
        iid_m = re.search(r'item_id\s*=\s*"([^"]+)"', txt)
        name_m = re.search(r'item_name\s*=\s*"([^"]+)"', txt)
        rar_m = re.search(r"raridade\s*=\s*(\d+)", txt)
        upg_m = re.search(r"rarity_upgrade_chance\s*=\s*([0-9.]+)", txt)
        tex_m = re.search(r'Item Icons/([^"]+)', txt)
        desc_m = re.search(r'description\s*=\s*"((?:[^"\\]|\\.)*)"', txt, re.S)
        pool_stems = re.findall(r"Recursos/Pokemons/([^\"/]+)\.tres", txt)

        egg_id = iid_m.group(1) if iid_m else path.stem
        item_name = name_m.group(1) if name_m else egg_id.replace("_", " ")
        rarity = int(rar_m.group(1)) if rar_m else 0
        upgrade_chance = float(upg_m.group(1)) if upg_m else 0.0
        icon = tex_m.group(1) if tex_m else "Mystery_Egg.png"
        desc = desc_m.group(1).replace("\\n", "\n") if desc_m else ""
        pool_dex_ids = [resolve_dex(st, name_map) for st in pool_stems]

        eggs.append(
            {
                "id": egg_id,
                "name": item_name,
                "rarity": rarity,
                "upgradeChance": upgrade_chance,
                "icon": icon,
                "description": desc,
                "hatchPoolDexIds": pool_dex_ids,
            }
        )
    return eggs


def parse_drop_tables(name_map: dict[str, int]) -> dict[str, list[dict]]:
    drops: dict[str, list[dict]] = {}
    for path in sorted(POKE_DIR.glob("*.tres")):
        txt = path.read_text(encoding="utf-8", errors="ignore")
        dex_id = resolve_dex(path.stem, name_map)

        ext: dict[str, str] = {}
        for line in txt.splitlines():
            if line.startswith("[ext_resource"):
                pm = re.search(r'\bpath="([^"]+)"', line)
                im = re.search(r'\bid="([^"]+)"', line)
                if pm and im:
                    ext[im.group(1)] = pm.group(1)

        entries: list[dict] = []
        for blk in txt.split("[sub_resource ")[1:]:
            im = re.search(r'item\s*=\s*ExtResource\("([^"]+)"\)', blk)
            if not im:
                continue
            ref_path = ext.get(im.group(1), "")
            if "/Eggs/" not in ref_path:
                continue
            egg_id = Path(ref_path).stem
            bc = re.search(r"base_chance\s*=\s*([0-9.]+)", blk)
            base_chance = float(bc.group(1)) if bc else 0.05
            if egg_id == "Mystery_Egg_Legendary" and base_chance < 0.02:
                base_chance = 0.02
            entries.append({"itemId": egg_id, "baseChance": base_chance})

        drops[str(dex_id)] = entries
    return drops


def main() -> None:
    name_map = build_name_map()
    eggs = parse_eggs(name_map)
    drops = parse_drop_tables(name_map)
    payload = {
        "eggs": eggs,
        "speciesDrops": drops,
    }
    OUT_PATH.write_text(json.dumps(payload, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"Wrote {OUT_PATH}: {len(eggs)} eggs, {len(drops)} species drop tables.")


if __name__ == "__main__":
    main()
