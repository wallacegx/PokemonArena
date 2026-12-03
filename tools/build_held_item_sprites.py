#!/usr/bin/env python3
"""Download official PokeAPI pixel-art item sprites and compose all Held Item PNGs."""
from __future__ import annotations

import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
CACHE_DIR = ROOT / ".cache" / "pokeapi_items"
OUT_DIR = ROOT / "public" / "assets" / "held_items"
PREVIEW_PATH = Path(
    r"C:\Users\walla\.gemini\antigravity\brain\b5d44931-1a5f-4ce5-ba2e-d0afa614611a\scratch\held_items_preview.png"
)

POKEAPI_BASE = "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/"

STAT_SOURCES = {
    "hp": "power-weight",
    "atk": "power-bracer",
    "def": "power-belt",
    "spa": "power-lens",
    "spd": "power-band",
    "spe": "power-anklet",
}

STAT_RGB = {
    "hp": (46, 191, 107),
    "atk": (248, 113, 113),
    "def": (96, 165, 250),
    "spa": (192, 132, 252),
    "spd": (45, 212, 191),
    "spe": (250, 204, 21),
}

TYPES = [
    ("normal", "normal-gem", "blank-plate"),
    ("fire", "fire-gem", "flame-plate"),
    ("water", "water-gem", "splash-plate"),
    ("electric", "electric-gem", "zap-plate"),
    ("grass", "grass-gem", "meadow-plate"),
    ("ice", "ice-gem", "icicle-plate"),
    ("fighting", "fighting-gem", "fist-plate"),
    ("poison", "poison-gem", "toxic-plate"),
    ("ground", "ground-gem", "earth-plate"),
    ("flying", "flying-gem", "sky-plate"),
    ("psychic", "psychic-gem", "mind-plate"),
    ("bug", "bug-gem", "insect-plate"),
    ("rock", "rock-gem", "stone-plate"),
    ("ghost", "ghost-gem", "spooky-plate"),
    ("dragon", "dragon-gem", "draco-plate"),
    ("dark", "dark-gem", "dread-plate"),
    ("steel", "steel-gem", "iron-plate"),
    ("fairy", "fairy-gem", "pixie-plate"),
]


def fetch_sprite(slug: str) -> Image.Image:
    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    cached = CACHE_DIR / f"{slug}.png"
    if not cached.exists():
        req = urllib.request.Request(
            f"{POKEAPI_BASE}{slug}.png",
            headers={"User-Agent": "PokemonArenaSpriteBuilder/1.0"},
        )
        with urllib.request.urlopen(req, timeout=12) as resp:
            cached.write_bytes(resp.read())
    return Image.open(cached).convert("RGBA").resize((32, 32), Image.Resampling.NEAREST)


def tint_luminous(img: Image.Image, target_rgb: tuple[int, int, int], strength: float = 0.78) -> Image.Image:
    out = img.copy()
    px = out.load()
    tr, tg, tb = target_rgb
    for y in range(out.height):
        for x in range(out.width):
            r, g, b, a = px[x, y]
            if a < 20:
                continue
            lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255.0
            # Keep dark outlines dark, tint highlights & midtones crisply
            if lum < 0.22:
                continue
            k = strength * min(1.0, (lum - 0.18) / 0.6)
            nr = int(r * (1 - k) + (tr * (0.45 + 0.65 * lum)) * k)
            ng = int(g * (1 - k) + (tg * (0.45 + 0.65 * lum)) * k)
            nb = int(b * (1 - k) + (tb * (0.45 + 0.65 * lum)) * k)
            px[x, y] = (max(0, min(255, nr)), max(0, min(255, ng)), max(0, min(255, nb)), a)
    return out


def make_prismatic_band_composite(base_mask_img: Image.Image, palette_imgs: list[Image.Image]) -> Image.Image:
    """Slice diagonal pixel bands across all 18 elemental sprites inside base_mask_img."""
    out = base_mask_img.copy()
    px_out = out.load()
    pal_pixels = [im.load() for im in palette_imgs]
    n = len(pal_pixels)
    for y in range(out.height):
        for x in range(out.width):
            r, g, b, a = px_out[x, y]
            if a < 20:
                continue
            lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255.0
            if lum < 0.22:
                # Keep crisp dark pixel borders from base sprite
                continue
            band = ((x + y) // 2) % n
            sr, sg, sb, sa = pal_pixels[band][x, y]
            if sa >= 20:
                px_out[x, y] = (sr, sg, sb, a)
    return out


def add_corner_badge(base_img: Image.Image, badge_rgb: tuple[int, int, int], symbol: str = "down") -> Image.Image:
    """Stamp a crisp outlined pixel badge on bottom-right (20..31, 20..31)."""
    canvas = Image.new("RGBA", (32, 32), (0, 0, 0, 0))
    canvas.paste(base_img, (-2, -2), base_img)
    draw = ImageDraw.Draw(canvas)
    # Dark outer box
    draw.rectangle([19, 19, 31, 31], fill=(12, 16, 26, 245), outline=(255, 255, 255, 220))
    draw.rectangle([20, 20, 30, 30], fill=(*badge_rgb, 255))
    if symbol == "down":
        # Crisp downward arrow in dark/white contrast
        draw.polygon([(22, 23), (28, 23), (25, 28)], fill=(15, 18, 28, 255))
    elif symbol == "phys":
        # Tiny diagonal sword/slash mark
        draw.line([(22, 28), (28, 22)], fill=(255, 255, 255, 255), width=2)
    elif symbol == "spec":
        # Concentric dot/orb mark
        draw.ellipse([23, 23, 27, 27], fill=(255, 255, 255, 255))
    return canvas


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    all_slugs = set(STAT_SOURCES.values()) | {
        "leftovers",
        "shell-bell",
        "rocky-helmet",
        "booster-energy",
        "focus-sash",
        "life-orb",
        "air-balloon",
        "sitrus-berry",
        "lum-berry",
        "expert-belt",
        "razor-claw",
        "scope-lens",
        "kings-rock",
        "quick-claw",
        "white-herb",
        "bright-powder",
        "big-root",
        "flame-orb",
        "toxic-orb",
        "cleanse-tag",
        "iron-ball",
        "poison-barb",
        "electirizer",
        "twisted-spoon",
        "reaper-cloth",
        "dragon-fang",
        "heat-rock",
        "damp-rock",
        "smooth-rock",
        "icy-rock",
        "cell-battery",
        "energy-root",
    }
    for _, g_slug, p_slug in TYPES:
        all_slugs.add(g_slug)
        all_slugs.add(p_slug)

    print(f"Fetching {len(all_slugs)} official item sprites...")
    loaded: dict[str, Image.Image] = {}
    with ThreadPoolExecutor(max_workers=12) as pool:
        futures = {slug: pool.submit(fetch_sprite, slug) for slug in sorted(all_slugs)}
        for slug, fut in futures.items():
            loaded[slug] = fut.result()

    created: list[tuple[str, Image.Image]] = []

    def save_icon(tid: str, im: Image.Image) -> None:
        im.save(OUT_DIR / f"{tid}.png")
        created.append((tid, im))

    # 1. 6 Stats
    for stat, slug in STAT_SOURCES.items():
        save_icon(f"stat_{stat}", loaded[slug])

    # 2. 30 Trade-offs
    stat_keys = ["hp", "atk", "def", "spa", "spd", "spe"]
    for bonus in stat_keys:
        base = loaded[STAT_SOURCES[bonus]]
        for penalty in stat_keys:
            if bonus == penalty:
                continue
            save_icon(f"trade_{bonus}_{penalty}", add_corner_badge(base, STAT_RGB[penalty], "down"))

    # 3. 18 Type Gems + Rainbow Boost All
    gem_imgs = []
    for t_slug, g_slug, _ in TYPES:
        im = loaded[g_slug]
        gem_imgs.append(im)
        save_icon(f"boost_{t_slug}", im)
    # Use vibrant elemental subset for rainbow bands
    rainbow_gems = [loaded[g] for t, g, _ in TYPES if t not in ("normal", "steel", "dark")]
    save_icon("boost_all", make_prismatic_band_composite(loaded["normal-gem"], rainbow_gems))

    # 4. 18 Type Plates + Rainbow Resist All
    plate_imgs = []
    for t_slug, _, p_slug in TYPES:
        im = loaded[p_slug]
        plate_imgs.append(im)
        save_icon(f"resist_{t_slug}", im)
    rainbow_plates = [loaded[p] for t, _, p in TYPES if t not in ("normal", "steel", "dark")]
    save_icon("resist_all", make_prismatic_band_composite(loaded["blank-plate"], rainbow_plates))

    # 5. 7 Sustentation
    save_icon("sustain_regen", loaded["leftovers"])
    bell = loaded["shell-bell"]
    save_icon("sustain_lifesteal", bell)
    save_icon("sustain_lifesteal_phys", add_corner_badge(tint_luminous(bell, (239, 68, 68), 0.72), (239, 68, 68), "phys"))
    save_icon("sustain_lifesteal_spec", add_corner_badge(tint_luminous(bell, (168, 85, 247), 0.72), (168, 85, 247), "spec"))
    helm = loaded["rocky-helmet"]
    save_icon("sustain_reflect", helm)
    save_icon("sustain_reflect_phys", add_corner_badge(tint_luminous(helm, (239, 68, 68), 0.72), (239, 68, 68), "phys"))
    save_icon("sustain_reflect_spec", add_corner_badge(tint_luminous(helm, (168, 85, 247), 0.72), (168, 85, 247), "spec"))

    # 6. 5 Scaling Booster Energy
    booster = loaded["booster-energy"]
    for stat in ["atk", "def", "spa", "spd", "spe"]:
        save_icon(f"scale_{stat}", tint_luminous(booster, STAT_RGB[stat], 0.85))

    # 7. 28 Reactive Items (TFT-style)
    reactive_items = {
        "reactive_focus_sash": "focus-sash",
        "reactive_life_orb": "life-orb",
        "reactive_air_balloon": "air-balloon",
        "reactive_sitrus_berry": "sitrus-berry",
        "reactive_lum_berry": "lum-berry",
        "reactive_expert_belt": "expert-belt",
        "reactive_razor_claw": "razor-claw",
        "reactive_scope_lens": "scope-lens",
        "reactive_kings_rock": "kings-rock",
        "reactive_quick_claw": "quick-claw",
        "reactive_white_herb": "white-herb",
        "reactive_bright_powder": "bright-powder",
        "reactive_big_root": "big-root",
        "reactive_flame_orb": "flame-orb",
        "reactive_toxic_orb": "toxic-orb",
        "reactive_break_ghost": "cleanse-tag",
        "reactive_iron_ball": "iron-ball",
        "reactive_break_steel": "poison-barb",
        "reactive_break_ground": "electirizer",
        "reactive_break_dark": "twisted-spoon",
        "reactive_break_normal": "reaper-cloth",
        "reactive_break_fairy": "dragon-fang",
        "reactive_heat_rock": "heat-rock",
        "reactive_damp_rock": "damp-rock",
        "reactive_smooth_rock": "smooth-rock",
        "reactive_icy_rock": "icy-rock",
        "reactive_cell_battery": "cell-battery",
        "reactive_energy_root": "energy-root",
    }
    for tid, slug in reactive_items.items():
        save_icon(tid, loaded[slug])

    print(f"Generated {len(created)} Held Item sprites in {OUT_DIR.relative_to(ROOT)}")

    # Contact sheet sample for visual check
    PREVIEW_PATH.parent.mkdir(parents=True, exist_ok=True)
    sample_ids = [
        "stat_hp", "stat_atk", "stat_def", "stat_spa", "stat_spd", "stat_spe",
        "trade_hp_spe", "trade_atk_def", "trade_spa_hp", "trade_def_atk", "trade_spd_spa", "trade_spe_hp",
        "boost_fire", "boost_water", "boost_dragon", "boost_fairy", "boost_electric", "boost_all",
        "resist_fire", "resist_water", "resist_dragon", "resist_fairy", "resist_electric", "resist_all",
        "sustain_regen", "sustain_lifesteal_phys", "sustain_lifesteal_spec", "sustain_lifesteal", "sustain_reflect_phys", "sustain_reflect_spec",
        "sustain_reflect", "scale_atk", "scale_def", "scale_spa", "scale_spd", "scale_spe",
    ]
    by_id = dict(created)
    cols = 6
    rows = (len(sample_ids) + cols - 1) // cols
    sheet = Image.new("RGBA", (cols * 40, rows * 40), (20, 26, 40, 255))
    for i, sid in enumerate(sample_ids):
        r, c = divmod(i, cols)
        sheet.paste(by_id[sid], (c * 40 + 4, r * 40 + 4), by_id[sid])
    sheet.resize((sheet.width * 2, sheet.height * 2), Image.Resampling.NEAREST).save(PREVIEW_PATH)
    print(f"Saved preview contact sheet to {PREVIEW_PATH}")


if __name__ == "__main__":
    main()
