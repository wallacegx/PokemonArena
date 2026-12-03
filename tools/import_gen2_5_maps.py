#!/usr/bin/env python3
"""Fetch official Gen 2 (HGSS), Gen 3 (Emerald), Gen 4 (Platinum), and Gen 5 (B2W2/BW)
overworld map PNGs via Bulbagarden Archives' public MediaWiki API, download into
public/assets/region_sources/g{2..5}/, and update public/assets/firered_sources/index.json.
"""

from __future__ import annotations

import json
from pathlib import Path
import re
import time
import urllib.parse
import urllib.request

from PIL import Image

API_URL = "https://archives.bulbagarden.net/w/api.php"
HEADERS = {"User-Agent": "PokemonArenaMapFetcher/1.0"}

PROJECT_ROOT = Path(__file__).resolve().parent.parent
SOURCES_INDEX_PATH = PROJECT_ROOT / "public" / "assets" / "firered_sources" / "index.json"
REGION_OUT_ROOT = PROJECT_ROOT / "public" / "assets" / "region_sources"

BAD_NAME_RE = re.compile(
    r"(screenshot|beta|unused|town map|\bart\b|logo|icon|anime|manga|bdsp|oras|\bgsc\b|"
    r"map\.png$|house|home|bedroom|mart|poké center|pokemon center|\blab\b|fan club|school|"
    r"office|shop|cafe|museum|contest|pokéathlon|pokeathlon|\bgate\b|interior|lobby|"
    r"cabin|entrance|exit|game corner|berry master|union room|battle tent|battle subway|"
    r"super contest|pal park|wi-fi|global terminal|underground|2f|3f|4f|5f|6f|7f|8f|9f|10f|"
    r"b2f|b3f|b4f|key|legend|guide|blank|night|evening|morning|frozen|no bridge|"
    r"gym exterior|elevator|basement|storage|dorm|studio)",
    re.I,
)

# Exclude Kanto locations appearing inside Johto HGSS category
KANTO_IN_HGSS_RE = re.compile(
    r"\b(Pallet|Viridian|Pewter|Cerulean|Vermilion|Lavender|Celadon|Fuchsia|Saffron|Cinnabar|"
    r"Indigo Plateau|Tohjo|Kanto Route|Route [1-9]\b|Route 1\d|Route 2[0-5]\b|"
    r"Diglett|Mt\.?\s*Moon|Rock Tunnel|Power Plant|Seafoam|Cerulean Cave|Pokemon Mansion|"
    r"Safari Zone Gate|Silph)\b",
    re.I,
)

SEASON_WORDS = ["Summer", "Spring", "Autumn", "Winter"]


def api_get(params: dict[str, str]) -> dict:
    url = f"{API_URL}?{urllib.parse.urlencode(params)}"
    for attempt in range(5):
        try:
            req = urllib.request.Request(url, headers=HEADERS)
            with urllib.request.urlopen(req, timeout=25) as r:
                return json.loads(r.read().decode("utf-8"))
        except Exception:
            if attempt == 4:
                raise
            time.sleep(1.0 + attempt * 1.2)
    return {}


def fetch_category_files(cat_title: str) -> list[str]:
    files: list[str] = []
    cmcontinue: str | None = None
    while True:
        params: dict[str, str] = {
            "action": "query",
            "list": "categorymembers",
            "cmtitle": cat_title,
            "cmtype": "file",
            "cmlimit": "500",
            "format": "json",
        }
        if cmcontinue:
            params["cmcontinue"] = cmcontinue
        j = api_get(params)
        files.extend(
            x["title"].replace("File:", "")
            for x in j.get("query", {}).get("categorymembers", [])
        )
        cmcontinue = j.get("continue", {}).get("cmcontinue")
        if not cmcontinue:
            break
        time.sleep(0.25)
    return files


def normalize_slug(text: str) -> str:
    s = re.sub(r"[^a-z0-9]+", "_", text.lower()).strip("_")
    return s or "map"


def extract_version_end_tag(stem: str, version_specs: list[tuple[str, str, int]]) -> tuple[int, str, str] | None:
    """Match version tags strictly near the end of the filename stem."""
    # Check trailing token(s) after stripping day/season suffix if needed
    cleaned = re.sub(r"-(Day|Night)$", "", stem, flags=re.I).strip()
    for pat, label, prio in version_specs:
        m = re.search(rf"(?:\s|_|\b)({pat})$", cleaned, re.I)
        if m:
            base = cleaned[: m.start()].strip(" -_")
            # Strip trailing seasonal word from base display name
            sprio = 0
            for idx, sw in enumerate(SEASON_WORDS):
                sm = re.search(rf"\b{sw}\b", base, re.I)
                if sm:
                    sprio = idx + 1
                    base = re.sub(rf"\b{sw}\b", "", base, flags=re.I)
            base = re.sub(r"\b(Full|outside)\b", "", base, flags=re.I)
            base = re.sub(r"\s+", " ", base).strip(" -_")
            return (prio * 10 + sprio, label, base)
    return None


def curate_generation(
    files: list[str],
    gen: int,
    version_specs: list[tuple[str, str, int]],
    split_pairs: set[str],
    exclude_re: re.Pattern[str] | None = None,
    max_maps: int = 120,
) -> list[dict]:
    """Select curated maps, keeping version-exclusive differences cleanly."""
    by_base_shared: dict[str, dict] = {}
    by_base_version: dict[tuple[str, str], dict] = {}

    for fn in files:
        if not fn.lower().endswith(".png"):
            continue
        if BAD_NAME_RE.search(fn):
            continue
        if exclude_re and exclude_re.search(fn):
            continue
        stem = fn[:-4]
        parsed = extract_version_end_tag(stem, version_specs)
        if not parsed:
            continue
        score, version_label, base_name = parsed
        if not base_name or len(base_name) < 3:
            continue

        item = {
            "gen": gen,
            "filename": fn,
            "title": f"File:{fn}",
            "baseName": base_name,
            "version": version_label,
            "score": score,
        }
        if version_label in split_pairs:
            k = (base_name.lower(), version_label)
            prev = by_base_version.get(k)
            if prev is None or score < prev["score"]:
                by_base_version[k] = item
        else:
            k = base_name.lower()
            prev = by_base_shared.get(k)
            if prev is None or score < prev["score"]:
                by_base_shared[k] = item

    # Combine: if a base has shared map (e.g. B2W2 or Emerald), keep shared;
    # otherwise include version-exclusive maps (e.g. Opelucid Black 2 & White 2, Black City, White Forest).
    chosen: list[dict] = list(by_base_shared.values())
    shared_keys = set(by_base_shared.keys())

    # Group split items by base
    split_by_base: dict[str, list[dict]] = {}
    for (bk, _ver), item in by_base_version.items():
        split_by_base.setdefault(bk, []).append(item)

    for bk, items in split_by_base.items():
        if bk in shared_keys:
            # Keep split pair ONLY when shared is from an older release (BW) and split is newer (B2/W2)
            shared_score = by_base_shared[bk]["score"]
            if all(it["score"] < shared_score for it in items):
                # Replace older shared with newer B2/W2 version pair
                chosen = [c for c in chosen if c["baseName"].lower() != bk]
                chosen.extend(items)
        else:
            chosen.extend(items)

    # Sort routes/cities/dungeons nicely and cap to max_maps
    def rank_key(it: dict) -> tuple[int, str, str]:
        bn = it["baseName"]
        is_route = 0 if "Route" in bn else 1
        is_city = 0 if re.search(r"\b(City|Town)\b", bn) else 1
        is_gym = 0 if "Gym" in bn else 1
        return (is_route + is_city + is_gym, bn.lower(), it["version"])

    chosen.sort(key=lambda it: (it["baseName"].lower(), it["version"]))
    if len(chosen) > max_maps:
        # Prioritize routes, cities/towns, gyms, and famous landmarks deterministically
        chosen.sort(key=rank_key)
        chosen = chosen[:max_maps]
        chosen.sort(key=lambda it: (it["baseName"].lower(), it["version"]))

    return chosen


def batch_imageinfo(items: list[dict]) -> list[dict]:
    enriched: list[dict] = []
    for i in range(0, len(items), 45):
        chunk = items[i : i + 45]
        titles_param = "|".join(x["title"] for x in chunk)
        j = api_get(
            {
                "action": "query",
                "titles": titles_param,
                "prop": "imageinfo",
                "iiprop": "url|size",
                "format": "json",
            }
        )
        by_title: dict[str, dict] = {}
        pages = j.get("query", {}).get("pages", {})
        for p in pages.values():
            ii = p.get("imageinfo", [])
            if ii:
                by_title[p.get("title", "")] = ii[0]

        for it in chunk:
            info = by_title.get(it["title"])
            if not info:
                continue
            w = int(info.get("width", 0))
            h = int(info.get("height", 0))
            url = info.get("url", "")
            # Filter tiny icons or giant poster composites
            if w < 200 or h < 160 or w > 4200 or h > 4200 or not url:
                continue
            it["width"] = w
            it["height"] = h
            it["url"] = url
            enriched.append(it)
        time.sleep(0.25)
    return enriched


def download_all(items: list[dict], tile_size: int) -> list[dict]:
    out_entries: list[dict] = []
    used_ids: set[str] = set()
    for it in items:
        gen = it["gen"]
        dest_dir = REGION_OUT_ROOT / f"g{gen}"
        dest_dir.mkdir(parents=True, exist_ok=True)

        ver = it["version"]
        ver_suffix = ""
        if ver in ("Black 2", "White 2", "Black", "White", "HG", "SS", "Ruby", "Sapphire"):
            ver_suffix = "_" + normalize_slug(ver)

        slug = f"g{gen}_{normalize_slug(it['baseName'])}{ver_suffix}"
        while slug in used_ids:
            slug += "_2"
        used_ids.add(slug)

        dest_file = dest_dir / f"{slug}.png"
        if not dest_file.is_file() or dest_file.stat().st_size == 0:
            ok = False
            for attempt in range(4):
                try:
                    req = urllib.request.Request(it["url"], headers=HEADERS)
                    with urllib.request.urlopen(req, timeout=25) as resp:
                        data = resp.read()
                    dest_file.write_bytes(data)
                    ok = True
                    break
                except Exception:
                    time.sleep(0.8 + attempt * 1.0)
            if not ok:
                continue
            time.sleep(0.12)

        # Verify actual image dimensions via Pillow
        try:
            with Image.open(dest_file) as im:
                w, h = im.size
        except Exception:
            dest_file.unlink(missing_ok=True)
            continue

        display_name = it["baseName"]
        if ver in ("Black 2", "White 2", "Black", "White", "HG", "SS", "Ruby", "Sapphire"):
            display_name = f"{display_name} ({ver})"

        out_entries.append(
            {
                "id": slug,
                "name": display_name,
                "category": "map",
                "gen": gen,
                "version": ver,
                "file": f"region_sources/g{gen}/{slug}.png",
                "width": w,
                "height": h,
                "tileSize": tile_size,
            }
        )
    return out_entries


def main() -> None:
    print("Querying Bulbagarden Archives categories...")
    specs = [
        (
            2,
            "Category:Johto maps",
            [("HGSS", "HGSS", 0), ("HG", "HG", 1), ("SS", "SS", 1)],
            {"HG", "SS"},
            KANTO_IN_HGSS_RE,
            16,
            220,
        ),
        (
            3,
            "Category:Hoenn maps",
            [("E", "Emerald", 0), ("RSE", "RSE", 1), ("R", "Ruby", 2), ("S", "Sapphire", 2)],
            {"Ruby", "Sapphire"},
            None,
            16,
            260,
        ),
        (
            4,
            "Category:Sinnoh maps",
            [("Pt", "Platinum", 0), ("DPPt", "DPPt", 1)],
            set(),
            None,
            16,
            220,
        ),
        (
            5,
            "Category:Unova maps",
            [
                ("B2W2", "B2W2", 0),
                ("BWB2W2", "B2W2", 1),
                ("B2", "Black 2", 2),
                ("W2", "White 2", 2),
                ("BW", "BW", 3),
                ("B", "Black", 4),
                ("W", "White", 4),
            ],
            {"Black 2", "White 2", "Black", "White"},
            None,
            16,
            300,
        ),
    ]

    all_new_entries: list[dict] = []
    counts_by_gen: dict[int, int] = {}

    for gen, cat, ver_specs, split_pairs, exc_re, tile_sz, max_m in specs:
        raw_files = fetch_category_files(cat)
        curated = curate_generation(raw_files, gen, ver_specs, split_pairs, exc_re, max_maps=max_m)
        enriched = batch_imageinfo(curated)
        downloaded = download_all(enriched, tile_size=tile_sz)
        counts_by_gen[gen] = len(downloaded)
        all_new_entries.extend(downloaded)
        print(f"Gen {gen} ({cat}): raw={len(raw_files)} -> curated={len(curated)} -> downloaded={len(downloaded)}")

    # Load existing index.json, preserve tileset + Gen 1 FireRed maps untouched
    idx_data = json.loads(SOURCES_INDEX_PATH.read_text(encoding="utf-8"))
    preserved: list[dict] = []
    for entry in idx_data.get("sources", []):
        if entry.get("category") == "tileset":
            preserved.append(entry)
        elif entry.get("id", "").startswith("fr_") or entry.get("file", "").startswith("firered_sources/"):
            e = dict(entry)
            e["gen"] = 1
            e["version"] = e.get("version", "FRLG")
            preserved.append(e)

    merged = preserved + all_new_entries
    SOURCES_INDEX_PATH.write_text(
        json.dumps({"sources": merged}, indent=2, ensure_ascii=False) + "\n",
        encoding="utf-8",
    )

    g1_count = sum(1 for e in preserved if e.get("category") == "map")
    print(f"\nUpdated {SOURCES_INDEX_PATH} ({len(merged)} total sources):")
    print(f"  Gen 1 (FireRed): {g1_count} maps")
    for g in (2, 3, 4, 5):
        print(f"  Gen {g}: {counts_by_gen.get(g, 0)} maps")

    print("\nGen 5 version-difference spot check:")
    for kw in ("Black City", "White Forest", "Opelucid", "Reversal", "Route 4"):
        hits = [f"{e['name']} [{e['version']}] ({e['width']}x{e['height']})" for e in all_new_entries if e["gen"] == 5 and kw.lower() in e["name"].lower()]
        print(f"  {kw}: {hits}")


if __name__ == "__main__":
    main()
