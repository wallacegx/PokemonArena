"""Build public/assets/data/species_eggs_gen1_5.json from official PokeAPI CSVs + PMDO stats."""

from __future__ import annotations

import csv
import io
import json
from pathlib import Path
import urllib.request

POKEAPI_CSV_BASE = "https://raw.githubusercontent.com/PokeAPI/pokeapi/master/data/v2/csv"
POKEDEX_PMDO_PATH = Path(r"c:\PokemonArena\public\assets\data\pokedex_pmdo.json")
OUTPUT_PATH = Path(r"c:\PokemonArena\public\assets\data\species_eggs_gen1_5.json")

MAX_DEX_ID = 649

EGG_GROUP_MAP: dict[str, str] = {
    "monster": "Monster",
    "water1": "Water1",
    "water2": "Water2",
    "water3": "Water3",
    "bug": "Bug",
    "flying": "Flying",
    "ground": "Field",
    "fairy": "Fairy",
    "plant": "Grass",
    "humanshape": "Humanlike",
    "mineral": "Mineral",
    "indeterminate": "Amorphous",
    "dragon": "Dragon",
    "ditto": "Ditto",
    "no-eggs": "Undiscovered",
}

EGG_GROUPS_META = [
    {"id": "Monster", "label": "Monster", "icon": "Monster_Egg.png", "color": "#d97706"},
    {"id": "Water1", "label": "Water 1", "icon": "Water1_Egg.png", "color": "#3b82f6"},
    {"id": "Water2", "label": "Water 2", "icon": "Water2_Egg.png", "color": "#0ea5e9"},
    {"id": "Water3", "label": "Water 3", "icon": "Water3_Egg.png", "color": "#06b6d4"},
    {"id": "Bug", "label": "Bug", "icon": "Bug_Egg.png", "color": "#84cc16"},
    {"id": "Flying", "label": "Flying", "icon": "Flying_Egg.png", "color": "#38bdf8"},
    {"id": "Field", "label": "Field", "icon": "Field_Egg.png", "color": "#eab308"},
    {"id": "Fairy", "label": "Fairy", "icon": "Fairy_Egg.png", "color": "#ec4899"},
    {"id": "Grass", "label": "Grass", "icon": "Grass_Egg.png", "color": "#22c55e"},
    {"id": "Humanlike", "label": "Human-Like", "icon": "Humanlike_Egg.png", "color": "#f97316"},
    {"id": "Mineral", "label": "Mineral", "icon": "Mineral_Egg.png", "color": "#a8a29e"},
    {"id": "Amorphous", "label": "Amorphous", "icon": "Amorphous_Egg.png", "color": "#a855f7"},
    {"id": "Dragon", "label": "Dragon", "icon": "Dragon_Egg.png", "color": "#6366f1"},
    {"id": "Ditto", "label": "Ditto", "icon": "Mystery_Egg.png", "color": "#e879f9"},
    {"id": "Undiscovered", "label": "Undiscovered", "icon": "Mystery_Egg.png", "color": "#f5c221"},
]

BOX_RESTRICTED_LEGENDARIES = {150, 249, 250, 382, 383, 384, 483, 484, 487, 643, 644, 646}
INHERIT_BREEDABLE_EXCEPTIONS = {30, 31}  # Nidorina & Nidoqueen share Nidoran-F's Monster/Field lineage


def fetch_csv(filename: str) -> list[dict[str, str]]:
    url = f"{POKEAPI_CSV_BASE}/{filename}"
    req = urllib.request.Request(url, headers={"User-Agent": "PokemonArenaEggBuilder/1.0"})
    with urllib.request.urlopen(req, timeout=25) as resp:
        text = resp.read().decode("utf-8")
    return list(csv.DictReader(io.StringIO(text)))


def main() -> None:
    species_rows = fetch_csv("pokemon_species.csv")
    egg_link_rows = fetch_csv("pokemon_egg_groups.csv")
    egg_group_rows = fetch_csv("egg_groups.csv")

    egg_id_to_canonical: dict[int, str] = {}
    for row in egg_group_rows:
        gid = int(row["id"])
        ident = row["identifier"].strip().lower()
        egg_id_to_canonical[gid] = EGG_GROUP_MAP.get(ident, ident.title())

    raw_egg_groups_by_dex: dict[int, list[str]] = {}
    for row in egg_link_rows:
        sid = int(row["species_id"])
        if sid > MAX_DEX_ID:
            continue
        gid = int(row["egg_group_id"])
        canon = egg_id_to_canonical.get(gid)
        if canon:
            lst = raw_egg_groups_by_dex.setdefault(sid, [])
            if canon not in lst:
                lst.append(canon)

    pmdo_raw = json.loads(POKEDEX_PMDO_PATH.read_text(encoding="utf-8"))
    entries = pmdo_raw.get("entries", {})
    bst_by_dex: dict[int, int] = {}
    for entry in (entries.values() if isinstance(entries, dict) else entries):
        dex_id = int(entry["dex_id"])
        if dex_id <= MAX_DEX_ID:
            bs = entry.get("base_stats", {})
            bst_by_dex[dex_id] = (
                int(bs.get("hp", 0))
                + int(bs.get("atk", 0))
                + int(bs.get("def", 0))
                + int(bs.get("spa", 0))
                + int(bs.get("spd", 0))
                + int(bs.get("spe", 0))
            )

    raw_species: dict[int, dict] = {}
    chains: dict[int, list[dict]] = {}
    for row in species_rows:
        dex_id = int(row["id"])
        if dex_id > MAX_DEX_ID:
            continue
        evolves_from = int(row["evolves_from_species_id"]) if row["evolves_from_species_id"] else None
        chain_id = int(row["evolution_chain_id"]) if row["evolution_chain_id"] else dex_id
        rec = {
            "dexId": dex_id,
            "name": row["identifier"],
            "speciesGen": int(row["generation_id"]),
            "evolvesFrom": evolves_from,
            "evolutionChainId": chain_id,
            "captureRate": int(row["capture_rate"]),
            "isBaby": row["is_baby"] == "1",
            "isLegendary": row["is_legendary"] == "1",
            "isMythical": row["is_mythical"] == "1",
            "bst": bst_by_dex.get(dex_id, 0),
        }
        raw_species[dex_id] = rec
        chains.setdefault(chain_id, []).append(rec)

    species_out: dict[str, dict] = {}
    for dex_id in sorted(raw_species):
        rec = raw_species[dex_id]
        chain_members = chains[rec["evolutionChainId"]]

        # Inherit breedable egg groups for babies and Nidorina/Nidoqueen
        groups = list(raw_egg_groups_by_dex.get(dex_id, ["Undiscovered"]))
        if rec["isBaby"] or dex_id in INHERIT_BREEDABLE_EXCEPTIONS:
            inherited: list[str] = []
            for m in sorted(chain_members, key=lambda x: x["dexId"]):
                if m["isBaby"] or m["dexId"] in INHERIT_BREEDABLE_EXCEPTIONS:
                    continue
                for g in raw_egg_groups_by_dex.get(m["dexId"], []):
                    if g not in ("Ditto", "Undiscovered") and g not in inherited:
                        inherited.append(g)
            if inherited:
                groups = inherited

        # Family min catch rate: check non-baby base / single-stage forms in chain
        non_baby_bases = [
            m
            for m in chain_members
            if not m["isBaby"]
            and (
                m["evolvesFrom"] is None
                or raw_species.get(m["evolvesFrom"], {}).get("isBaby", False)
            )
        ]
        if non_baby_bases:
            family_min_cr = min(m["captureRate"] for m in non_baby_bases)
        else:
            family_min_cr = min(m["captureRate"] for m in chain_members)

        is_special = (
            rec["isLegendary"]
            or rec["isMythical"]
            or dex_id == 132
            or dex_id == 201
            or "Undiscovered" in groups
            or "Ditto" in groups
        )
        egg_class = 1 if is_special else (2 if family_min_cr <= 45 else 1)
        drops_tier2 = (not is_special) and (egg_class == 2 or rec["bst"] >= 475)

        if rec["isMythical"]:
            legend_weight = 1
        elif dex_id in BOX_RESTRICTED_LEGENDARIES:
            legend_weight = 4
        elif rec["isLegendary"]:
            legend_weight = 15
        else:
            legend_weight = 0

        species_out[str(dex_id)] = {
            "dexId": dex_id,
            "speciesGen": rec["speciesGen"],
            "eggGroups": groups,
            "captureRate": rec["captureRate"],
            "familyMinCatchRate": family_min_cr,
            "eggClass": egg_class,
            "dropsTier2": drops_tier2,
            "bst": rec["bst"],
            "isBaby": rec["isBaby"],
            "isLegendary": rec["isLegendary"],
            "isMythical": rec["isMythical"],
            "evolvesFrom": rec["evolvesFrom"],
            "evolutionChainId": rec["evolutionChainId"],
            "legendWeight": legend_weight,
        }

    payload = {
        "source": "PokeAPI official pokemon_species + pokemon_egg_groups (Gen 1-5 #1-#649)",
        "eggGroups": EGG_GROUPS_META,
        "species": species_out,
    }
    OUTPUT_PATH.write_text(json.dumps(payload, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    # Summary & verification
    print(f"Generated {OUTPUT_PATH}: {len(species_out)} species")
    g1 = [v for v in species_out.values() if v["speciesGen"] == 1]
    print(
        f"Gen 1 total: {len(g1)} | Class 1: {sum(1 for v in g1 if v['eggClass'] == 1)} | Class 2: {sum(1 for v in g1 if v['eggClass'] == 2)} | dropsTier2: {sum(1 for v in g1 if v['dropsTier2'])}"
    )

    counts: dict[str, int] = {}
    for v in species_out.values():
        for eg in v["eggGroups"]:
            counts[eg] = counts.get(eg, 0) + 1
    print("Egg Group counts (#1-#649):", dict(sorted(counts.items())))

    print("\nSpot checks:")
    for d in [1, 16, 25, 30, 31, 132, 143, 144, 150, 172, 236, 446, 447, 636]:
        print(f"  #{d:3d}: {species_out[str(d)]}")


if __name__ == "__main__":
    main()
