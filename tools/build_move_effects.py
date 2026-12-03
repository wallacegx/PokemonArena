#!/usr/bin/env python3
"""Generate clean PMDO secondary move effects metadata from moves_pmdo.json."""
from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MOVES_PATH = ROOT / "public" / "assets" / "data" / "moves_pmdo.json"
OUT_PATH = ROOT / "public" / "assets" / "data" / "move_effects_pmdo.json"


def split_sentences(text: str) -> list[str]:
    # Protect "Sp. Atk" / "Sp. Def" / "Special Attack" / "Special Defense"
    safe = re.sub(r"\bSp\.\s*(Atk|Def)\b", r"Sp_\1", text, flags=re.IGNORECASE)
    safe = re.sub(r"\bSpecial\s+Attack\b", "Sp_Atk", safe, flags=re.IGNORECASE)
    safe = re.sub(r"\bSpecial\s+Defense\b", "Sp_Def", safe, flags=re.IGNORECASE)
    safe = re.sub(r"\bthe attack['’]s\b", "the move's", safe, flags=re.IGNORECASE)
    return [s.strip() for s in re.split(r"[.!;]+", safe) if s.strip()]


def parse_stats_from_sentence(sentence: str) -> dict[str, int]:
    s = sentence.lower()
    if "all the user" in s or "all of the user" in s or "all stats" in s:
        delta = 2 if ("sharply" in s or "harshly" in s or "drastically" in s) else 1
        return {"atk": delta, "def": delta, "spa": delta, "spd": delta, "spe": delta}

    delta = 2 if ("sharply" in s or "harshly" in s or "drastically" in s) else 1
    out: dict[str, int] = {}

    if "sp_atk" in s:
        out["spa"] = delta
        s = s.replace("sp_atk", "")
    if "sp_def" in s:
        out["spd"] = delta
        s = s.replace("sp_def", "")
    if re.search(r"\battack\b", s):
        out["atk"] = delta
    if re.search(r"\bdefense\b", s):
        out["def"] = delta
    if re.search(r"\bmovement speed\b|\bspeed\b", s):
        out["spe"] = delta
    if re.search(r"\baccuracy\b", s):
        out["acc"] = delta
    return out


def extract_move_effect(move: dict) -> dict:
    slug: str = move["slug"]
    desc_raw: str = move.get("description") or ""
    desc = desc_raw.lower()
    ch = int(move.get("effect_chance") or 0)
    eff: dict = {}

    if int(move.get("number_of_hits") or 1) > 1:
        eff["hits"] = int(move["number_of_hits"])

    # Drain HP
    if slug == "draining_kiss" or "more than half the damage" in desc:
        eff["drainPct"] = 75
    elif (
        any(w in desc for w in ["absorbs half", "half the damage", "restored by up to half", "hp is restored by half"])
        or slug in {"absorb", "mega_drain", "giga_drain", "leech_life", "drain_punch", "horn_leech", "oblivion_wing", "parabolic_charge"}
    ):
        eff["drainPct"] = 50

    # Recoil HP
    if slug in {"flare_blitz", "brave_bird", "wood_hammer", "double_edge", "volt_tackle", "wave_crash"}:
        eff["recoilPct"] = 33
    elif slug in {"head_smash", "light_of_ruin", "chloroblast"}:
        eff["recoilPct"] = 50
    elif slug in {"take_down", "submission", "wild_charge", "head_charge"}:
        eff["recoilPct"] = 25

    # Status condition
    status_cond: str | None = None
    if slug == "tri_attack":
        status_cond = "TRI_ATTACK"
    elif "badly poison" in desc or slug == "poison_fang":
        status_cond = "BAD_POISON"
    elif "poison" in desc or slug in {
        "poison_sting", "twineedle", "smog", "sludge", "sludge_bomb",
        "poison_tail", "poison_jab", "cross_poison", "sludge_wave",
        "barb_barrage", "mortal_spin",
    }:
        if "if the target is already poisoned" not in desc and "if the user is poisoned" not in desc:
            status_cond = "POISON"
        elif slug == "barb_barrage":
            status_cond = "POISON"
    elif "burn" in desc and "if the user is" not in desc:
        status_cond = "BURN"
    elif "paraly" in desc and "if the user is" not in desc:
        status_cond = "PARALYSIS"
    elif ("frozen" in desc or re.search(r"\bfreeze(s)?\b", desc)) and "freezes the user" not in desc:
        status_cond = "FREEZE"
    elif ("asleep" in desc or "sleep" in desc) and not any(
        p in desc for p in ("while asleep", "target is asleep", "sleeping target", "wakes up")
    ):
        status_cond = "SLEEP"
    elif "confus" in desc:
        if "user then becomes confused" in desc or "confuses the user" in desc:
            eff["selfConfusion"] = True
        else:
            status_cond = "CONFUSION"
    elif "flinch" in desc:
        status_cond = "FLINCH"
    elif "immobilized" in desc or "unable to flee" in desc or "prevent the target from escaping" in desc:
        status_cond = "IMMOBILIZED"
    elif slug == "secret_power":
        status_cond = "PARALYSIS"

    if status_cond:
        eff["status"] = status_cond
        eff["statusChance"] = ch if ch > 0 else 100

    # Stat stages (split carefully after preserving Sp. Atk / Sp. Def)
    for sent in split_sentences(desc_raw):
        sl = sent.lower()
        is_lower = any(w in sl for w in ["lower", "reduces", "reduce", "drops", "cuts"])
        is_raise = any(w in sl for w in ["raise", "raises", "boost", "boosts", "increases", "increase"])
        if not is_lower and not is_raise:
            continue
        stats = parse_stats_from_sentence(sent)
        if not stats:
            continue

        sign = -1 if is_lower else 1
        # Raising stats on a damaging move is always self; lowering stats is target unless mentioning user/itself
        mentions_user = any(w in sl for w in ["user's", "user’s", "the user", "all the user", "all of the user"])
        mentions_target = any(w in sl for w in ["target", "opposing", "those hit", "foe"])
        if is_raise:
            is_self = True
        else:
            is_self = mentions_user and not mentions_target

        signed = {k: sign * v for k, v in stats.items()}
        bucket = "selfStats" if is_self else "targetStats"
        eff.setdefault(bucket, {}).update(signed)
        eff.setdefault("statChance", ch if ch > 0 else 100)

    # Explicit overrides where PMDO dump description is empty or special
    if slug == "pounce":
        eff["targetStats"] = {"spe": -1}
        eff["statChance"] = 100
    elif slug == "close_combat":
        eff["selfStats"] = {"def": -1, "spd": -1}
        eff["statChance"] = 100
    elif slug == "dragon_ascent":
        eff["selfStats"] = {"def": -1, "spd": -1}
        eff["statChance"] = 100
    elif slug == "v_create":
        eff["selfStats"] = {"def": -1, "spd": -1, "spe": -1}
        eff["statChance"] = 100
    elif slug == "facade":
        # Facade doubles power if user has status condition, doesn't buff attack stage
        eff.pop("selfStats", None)
        eff.pop("targetStats", None)
        eff.pop("statChance", None)
        eff["doubleIfUserStatus"] = True

    if "critical hits land more easily" in desc or "always lands a critical hit" in desc:
        eff["highCrit"] = True

    if "power is doubled if the target is already poisoned" in desc or slug == "venoshock":
        eff["doubleIfStatus"] = ["POISON", "BAD_POISON"]
    elif (
        "power is doubled if the target has a status condition" in desc
        or "double damage to targets inflicted with a status" in desc
        or slug in {"hex", "infernal_parade"}
    ):
        eff["doubleIfStatus"] = ["ANY"]

    return eff


def main() -> None:
    raw = json.loads(MOVES_PATH.read_text(encoding="utf-8"))
    moves = raw["moves"].values() if isinstance(raw.get("moves"), dict) else raw["moves"]

    effects: dict[str, dict] = {}
    for m in moves:
        if not m.get("released"):
            continue
        if m.get("category") == "Status" or int(m.get("base_power") or 0) <= 0:
            continue
        eff = extract_move_effect(m)
        if eff:
            effects[m["slug"]] = eff

    OUT_PATH.write_text(json.dumps({"count": len(effects), "effects": effects}, indent=2), encoding="utf-8")
    print(f"Wrote {len(effects)} move effects to {OUT_PATH.relative_to(ROOT)}")

    # Quick audit
    for k in [
        "poison_sting", "twineedle", "poison_fang", "ember", "flamethrower",
        "ice_beam", "thunderbolt", "bite", "psybeam", "acid", "psychic",
        "ancient_power", "overheat", "draco_meteor", "close_combat", "absorb",
        "flare_blitz", "take_down", "pounce", "tri_attack", "power_up_punch",
        "steel_wing", "flame_charge", "barb_barrage",
    ]:
        print(f"  {k}: {effects.get(k)}")


if __name__ == "__main__":
    main()
