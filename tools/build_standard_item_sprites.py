#!/usr/bin/env python3
"""Download missing official PokeAPI sprites for standard evolution stones."""
from __future__ import annotations

import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
CACHE_DIR = ROOT / ".cache" / "pokeapi_items"
OUT_DIR = ROOT / "public" / "assets" / "items"

POKEAPI_BASE = "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/"

STANDARD_MAP = {
    "sun_stone.png": "sun-stone",
    "shiny_stone.png": "shiny-stone",
    "dusk_stone.png": "dusk-stone",
    "dawn_stone.png": "dawn-stone",
    "ice_stone.png": "ice-stone",
    "oval_stone.png": "oval-stone",
    "happiness_stone.png": "soothe-bell",
    "electirizer.png": "electirizer",
    "magmarizer.png": "magmarizer",
    "protector.png": "protector",
    "reaper_cloth.png": "reaper-cloth",
    "prism_scale.png": "prism-scale",
    "kings_rock.png": "kings-rock",
    "dragon_scale.png": "dragon-scale",
    "metal_coat.png": "metal-coat",
    "razor_fang.png": "razor-fang",
    "razor_claw.png": "razor-claw",
    "up_grade.png": "up-grade",
    "dubious_disc.png": "dubious-disc",
}


def fetch_sprite(slug: str) -> Image.Image:
    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    cached = CACHE_DIR / f"{slug}.png"
    if not cached.exists():
        req = urllib.request.Request(
            f"{POKEAPI_BASE}{slug}.png",
            headers={"User-Agent": "Mozilla/5.0 (compatible; Google-Agent; +https://developers.google.com/crawling/docs/crawlers-fetchers/google-agent)"},
        )
        with urllib.request.urlopen(req, timeout=12) as resp:
            cached.write_bytes(resp.read())
    return Image.open(cached).convert("RGBA").resize((32, 32), Image.Resampling.NEAREST)


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    with ThreadPoolExecutor(max_workers=6) as pool:
        futs = {out_name: pool.submit(fetch_sprite, slug) for out_name, slug in STANDARD_MAP.items()}
        for out_name, fut in futs.items():
            fut.result().save(OUT_DIR / out_name)
    print(f"Synced {len(STANDARD_MAP)} standard stone sprites in {OUT_DIR.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
