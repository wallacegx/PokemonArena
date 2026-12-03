"""Build public/assets/data/move_cooldowns.json from Legends: Z-A + archetype averages."""

from datetime import datetime, timezone
import json
from pathlib import Path
import re
import statistics
import urllib.parse
import urllib.request


BULBAPEDIA_API = (
    "https://bulbapedia.bulbagarden.net/w/api.php?action=parse&page="
    + urllib.parse.quote("List_of_moves_in_Pokémon_Legends:_Z-A")
    + "&prop=wikitext&format=json"
)

MOVES_PMDO_PATH = Path(r"c:\PokemonArena\public\assets\data\moves_pmdo.json")
OUTPUT_PATH = Path(r"c:\PokemonArena\public\assets\data\move_cooldowns.json")

CLASS_LABELS = {
    "priority_instant": "Prioridade / Instantâneo",
    "basic_quick": "Básico / Rajada Leve",
    "multi_hit_barrage": "Multi-Hit / Combo",
    "drain_light": "Dreno Leve / Médio",
    "vortex_trap": "Vórtice / Aprisionamento",
    "tactical_blade_punch": "Punhos, Lâminas & Táticos",
    "core_signature": "Core / Feixe / Assinatura",
    "drain_heavy": "Dreno Forte",
    "heavy_nuke": "Nuke Pesado / Recuo / AoE",
    "two_turn_charge": "Carga 2 Turnos / Semi-Invulnerável",
    "pivot_switch": "Pivô / Bate-e-Volta",
    "rampage_cataclysm": "Frenesi / Cataclismo",
    "ultimate_recharge_ohko": "Supremo / Recarga / OHKO",
}

PRIORITY_SLUGS = {
    "quick_attack",
    "mach_punch",
    "extreme_speed",
    "fake_out",
    "vacuum_wave",
    "bullet_punch",
    "ice_shard",
    "shadow_sneak",
    "aqua_jet",
    "water_shuriken",
    "feint",
    "sucker_punch",
    "accelerock",
    "jet_punch",
    "grassy_glide",
}

ULTIMATE_OHKO_SLUGS = {
    "hyper_beam",
    "giga_impact",
    "blast_burn",
    "hydro_cannon",
    "frenzy_plant",
    "rock_wrecker",
    "roar_of_time",
    "prismatic_laser",
    "meteor_assault",
    "eternabeam",
    "gigaton_hammer",
    "fissure",
    "guillotine",
    "horn_drill",
    "sheer_cold",
    "dragon_ascent",
    "steel_beam",
}

RAMPAGE_CATACLYSM_SLUGS = {
    "self_destruct",
    "explosion",
    "misty_explosion",
    "mind_blown",
    "outrage",
    "thrash",
    "petal_dance",
    "light_of_ruin",
    "v_create",
    "zap_cannon",
    "origin_pulse",
    "precipice_blades",
    "core_enforcer",
    "spectral_thief",
    "relic_song",
}

TWO_TURN_CHARGE_SLUGS = {
    "fly",
    "dig",
    "dive",
    "bounce",
    "phantom_force",
    "shadow_force",
    "solar_beam",
    "solar_blade",
    "sky_attack",
    "skull_bash",
    "razor_wind",
    "freeze_shock",
    "ice_burn",
    "meteor_beam",
    "focus_punch",
    "sky_drop",
    "electro_shot",
}

PIVOT_SWITCH_SLUGS = {
    "u_turn",
    "volt_switch",
    "flip_turn",
}

DRAIN_LIGHT_SLUGS = {
    "absorb",
    "mega_drain",
    "drain_punch",
    "draining_kiss",
    "dream_eater",
    "parabolic_charge",
}

DRAIN_HEAVY_SLUGS = {
    "giga_drain",
    "leech_life",
    "horn_leech",
    "oblivion_wing",
    "bitter_blade",
    "matcha_gotcha",
}

VORTEX_TRAP_SLUGS = {
    "wrap",
    "bind",
    "clamp",
    "fire_spin",
    "whirlpool",
    "sand_tomb",
    "infestation",
    "salt_cure",
}

TACTICAL_BLADE_PUNCH_SLUGS = {
    "fire_punch",
    "ice_punch",
    "thunder_punch",
    "slash",
    "night_slash",
    "shadow_claw",
    "psycho_cut",
    "cross_poison",
    "blaze_kick",
    "air_slash",
    "air_cutter",
    "rock_slide",
    "headbutt",
    "stomp",
    "brick_break",
    "steel_wing",
    "tri_attack",
    "facade",
    "frost_breath",
    "storm_throw",
    "karate_chop",
    "vital_throw",
    "wake_up_slap",
    "heart_stamp",
    "icy_wind",
    "electroweb",
    "acid_spray",
    "seed_bomb",
    "bonemerang",
    "aerial_ace",
    "knock_off",
    "rock_tomb",
    "power_up_punch",
    "stone_axe",
    "snarl",
    "venoshock",
    "hex",
    "acrobatics",
    "avalanche",
    "revenge",
    "assurance",
    "payback",
    "brine",
    "smelling_salts",
    "smack_down",
    "chip_away",
    "retaliate",
    "circle_throw",
    "dragon_tail",
    "low_kick",
    "grass_knot",
    "heavy_slam",
    "heat_crash",
    "gyro_ball",
    "electro_ball",
    "stored_power",
    "endeavor",
    "super_fang",
    "mirror_coat",
    "counter",
    "metal_burst",
    "seismic_toss",
    "night_shade",
    "sonic_boom",
    "dragon_rage",
    "psywave",
    "uproar",
    "hidden_power",
    "secret_power",
    "natural_gift",
    "weather_ball",
    "terrain_pulse",
    "barb_barrage",
    "rage_fist",
    "pluck",
    "bug_bite",
    "incinerate",
    "thief",
    "covet",
    "rapid_spin",
    "clear_smog",
    "flame_burst",
    "aurora_beam",
    "octazooka",
    "horn_attack",
    "slam",
    "needle_arm",
    "leaf_tornado",
    "steamroller",
    "bulldoze",
    "low_sweep",
    "brutal_swing",
    "feint_attack",
}

CORE_SIGNATURE_SLUGS = {
    "flamethrower",
    "ice_beam",
    "thunderbolt",
    "surf",
    "psychic",
    "shadow_ball",
    "energy_ball",
    "aura_sphere",
    "dark_pulse",
    "dragon_pulse",
    "flash_cannon",
    "moonblast",
    "earth_power",
    "bug_buzz",
    "hyper_voice",
    "dazzling_gleam",
    "discharge",
    "lava_plume",
    "sludge_wave",
    "muddy_water",
    "body_slam",
    "crunch",
    "dragon_claw",
    "leaf_blade",
    "x_scissor",
    "waterfall",
    "iron_head",
    "zen_headbutt",
    "poison_jab",
    "drill_run",
    "play_rough",
    "icicle_crash",
    "wild_charge",
    "take_down",
    "sacred_sword",
    "secret_sword",
    "power_gem",
    "psyshock",
    "heat_wave",
    "psystrike",
    "sludge_bomb",
    "scald",
    "aqua_tail",
    "meteor_mash",
    "foul_play",
    "body_press",
    "night_daze",
    "fiery_dance",
    "searing_shot",
    "extrasensory",
    "signal_beam",
    "strength",
    "rock_climb",
    "return",
    "frustration",
    "luster_purge",
    "mist_ball",
    "magnet_bomb",
    "mystical_fire",
    "lunge",
    "freeze_dry",
    "shadow_bone",
    "liquidation",
    "high_horsepower",
    "hyper_fang",
    "razor_shell",
    "crush_claw",
    "sparkling_aria",
    "throat_chop",
    "first_impression",
    "smart_strike",
    "psychic_fangs",
    "pollen_puff",
    "spirit_shackle",
    "darkest_lariat",
    "aura_wheel",
    "expanding_force",
    "scorching_sands",
}

HEAVY_NUKE_SLUGS = {
    "earthquake",
    "fire_blast",
    "thunder",
    "blizzard",
    "hydro_pump",
    "hurricane",
    "focus_blast",
    "gunk_shot",
    "iron_tail",
    "dynamic_punch",
    "double_edge",
    "brave_bird",
    "flare_blitz",
    "volt_tackle",
    "wood_hammer",
    "head_smash",
    "submission",
    "close_combat",
    "superpower",
    "hammer_arm",
    "overheat",
    "leaf_storm",
    "draco_meteor",
    "psycho_boost",
    "dragon_rush",
    "megahorn",
    "stone_edge",
    "cross_chop",
    "mega_kick",
    "mega_punch",
    "high_jump_kick",
    "jump_kick",
    "inferno",
    "aeroblast",
    "spacial_rend",
    "seed_flare",
    "pyro_ball",
    "blue_flare",
    "bolt_strike",
    "fusion_flare",
    "fusion_bolt",
    "judgment",
    "boomburst",
    "belch",
    "power_whip",
    "petal_blizzard",
    "head_charge",
    "future_sight",
    "doom_desire",
    "diamond_storm",
    "crabhammer",
    "sacred_fire",
    "eruption",
    "water_spout",
    "last_resort",
    "synchronoise",
    "sky_uppercut",
    "flying_press",
    "crush_grip",
    "wring_out",
    "magma_storm",
}


def fetch_za_cooldowns() -> dict[str, dict]:
    req = urllib.request.Request(
        BULBAPEDIA_API,
        headers={"User-Agent": "PokemonArenaCooldownBuilder/1.0"},
    )
    with urllib.request.urlopen(req, timeout=25) as resp:
        payload = json.loads(resp.read().decode("utf-8"))
    wt = payload["parse"]["wikitext"]["*"]

    za: dict[str, dict] = {}
    for row in wt.split("|-style=")[1:]:
        m_id = re.search(r"\|\s*(\d+)", row)
        m_name = re.search(r"\{\{m\|([^}|]+)", row)
        if not m_id or not m_name:
            continue
        mid = int(m_id.group(1))
        if mid >= 1000:
            continue  # Skip Plus (+) and Rogue (R) variants
        m_cat = re.search(r"\{\{statustable\|([^}]+)\}\}", row)
        cat = m_cat.group(1).strip() if m_cat else ""
        if cat == "Status":
            continue
        after = row.split("{{statustable|")[-1]
        cells = [c.strip() for c in re.findall(r"\n\|\s*([^\n]+)", after)]
        if len(cells) < 5:
            continue
        cd_m = re.search(r"([0-9]+(?:\.[0-9]+)?)", cells[2])
        if not cd_m:
            continue
        name = m_name.group(1).strip()
        slug = re.sub(r"[^a-z0-9]+", "_", name.lower()).strip("_")
        za[slug] = {
            "id": mid,
            "name": name,
            "cd": float(cd_m.group(1)),
        }
    return za


def classify_move(move: dict) -> str:
    s = move["slug"]
    hits = move.get("number_of_hits", 1) or 1
    pw = move.get("base_power", 0) or 0

    if s in PRIORITY_SLUGS:
        return "priority_instant"
    if s in ULTIMATE_OHKO_SLUGS:
        return "ultimate_recharge_ohko"
    if s in RAMPAGE_CATACLYSM_SLUGS:
        return "rampage_cataclysm"
    if s in TWO_TURN_CHARGE_SLUGS:
        return "two_turn_charge"
    if s in PIVOT_SWITCH_SLUGS:
        return "pivot_switch"
    if s in DRAIN_LIGHT_SLUGS:
        return "drain_light"
    if s in DRAIN_HEAVY_SLUGS:
        return "drain_heavy"
    if hits >= 2:
        return "multi_hit_barrage"
    if s in VORTEX_TRAP_SLUGS:
        return "vortex_trap"
    if s in HEAVY_NUKE_SLUGS or pw >= 100:
        return "heavy_nuke"
    if s in CORE_SIGNATURE_SLUGS or pw >= 75:
        return "core_signature"
    if s in TACTICAL_BLADE_PUNCH_SLUGS:
        return "tactical_blade_punch"
    return "basic_quick"


def main() -> None:
    za = fetch_za_cooldowns()
    pmdo_raw = json.loads(MOVES_PMDO_PATH.read_text(encoding="utf-8"))["moves"]
    mlist = list(pmdo_raw.values()) if isinstance(pmdo_raw, dict) else pmdo_raw
    dmg = [
        m
        for m in mlist
        if m.get("released") is not False
        and (m.get("base_power", 0) or 0) > 0
        and m.get("category") != "Status"
    ]

    grouped: dict[str, list[dict]] = {cid: [] for cid in CLASS_LABELS}
    move_class: dict[str, str] = {}
    for m in dmg:
        cid = classify_move(m)
        grouped[cid].append(m)
        move_class[m["slug"]] = cid

    classes_meta: dict[str, dict] = {}
    for cid, label in CLASS_LABELS.items():
        ms = grouped[cid]
        # Exclude gigaton_hammer (30s) from the ultimate class mean so non-ZA ultimates/OHKOs cleanly get 20s
        za_vals = [
            za[m["slug"]]["cd"]
            for m in ms
            if m["slug"] in za and not (cid == "ultimate_recharge_ohko" and m["slug"] == "gigaton_hammer")
        ]
        za_mean = statistics.mean(za_vals) if za_vals else 7.0
        rounded_cd = max(1, int(round(za_mean)))
        classes_meta[cid] = {
            "label": label,
            "zaMean": round(za_mean, 2),
            "roundedCooldown": rounded_cd,
            "zaCount": len([m for m in ms if m["slug"] in za]),
            "totalCount": len(ms),
        }

    moves_out: dict[str, dict] = {}
    za_matched_count = 0
    for m in sorted(dmg, key=lambda x: x["slug"]):
        s = m["slug"]
        cid = move_class[s]
        if s in za:
            cd = max(1, int(round(za[s]["cd"])))
            source = "za"
            za_matched_count += 1
        else:
            cd = classes_meta[cid]["roundedCooldown"]
            source = "class_avg"
        moves_out[s] = {
            "cooldown": cd,
            "classId": cid,
            "source": source,
        }

    payload = {
        "source": "Bulbapedia Pokémon Legends: Z-A + PMDO Damaging Moves Archetype Classifier",
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "za_matched_count": za_matched_count,
        "total_damaging_moves": len(dmg),
        "classes": classes_meta,
        "moves": moves_out,
    }
    OUTPUT_PATH.write_text(json.dumps(payload, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    print(f"Generated {OUTPUT_PATH} ({len(moves_out)} moves: {za_matched_count} ZA + {len(moves_out) - za_matched_count} class_avg)\n")
    print(f"{'Class ID':24s} | {'Tot':>3s} | {'ZA':>3s} | {'MeanZA':>6s} | {'IntCD':>5s} | Label")
    print("-" * 82)
    for cid, meta in classes_meta.items():
        print(
            f"{cid:24s} | {meta['totalCount']:3d} | {meta['zaCount']:3d} | {meta['zaMean']:5.2f}s | {meta['roundedCooldown']:4d}s | {meta['label']}"
        )

    print("\nKey moves spot-check:")
    for key in [
        "tackle",
        "scratch",
        "ember",
        "quick_attack",
        "flamethrower",
        "earthquake",
        "dig",
        "hyper_beam",
        "gigaton_hammer",
    ]:
        print(f"  {key:16s} -> {moves_out.get(key)}")


if __name__ == "__main__":
    main()
