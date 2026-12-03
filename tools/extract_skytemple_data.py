#!/usr/bin/env python3
"""Mystery Dungeon Asset & Data Extraction Pipeline for PokemonArena.

Exclusively uses the Mystery Dungeon ecosystem:
  1. SkyTemple (skytemple-files) for native Explorers of Sky ROM data, VFX & tilesets.
  2. PMDCollab/SpriteCollab for 8-direction animated spritesheets (Normal + Shiny + forms).
  3. PMDO (audinowho/DumpAsset) for post-Gen 4 (Gen 5-9) expansion moves & Pokémon.

Runs on global Python 3 without virtualenv. Only `requests` is required for the
online modules (`tqdm` is optional; `skytemple-files`, `ndspy`, and `Pillow` are
lazy-imported only when Module 1 runs with a valid ROM).
"""

from __future__ import annotations

import argparse
import io
import json
import math
import os
import random
import re
import struct
import sys
import threading
import time
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor, as_completed
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Iterable
from urllib.parse import quote

import requests

try:
    from tqdm import tqdm as _tqdm  # type: ignore
except ImportError:
    _tqdm = None

# =============================================================================
# Top-Level Configuration Constants (overridable via CLI flags)
# =============================================================================

NDS_ROM_PATH: str | None = None
TARGET_DEX_IDS: Iterable[int] | None = range(1, 152)
INCLUDE_FORMS: bool = True
ENABLE_PMDO: bool = False
PMDO_ALL_GENS: bool = False
PMDO_DEX_IDS: list[int] | None = None
PMDO_MAX_SKILLS: int | None = None
ENABLE_PMDO_VFX: bool = False
ENABLE_PMDO_TILESETS: bool = False
ENABLE_PMDO_SFX: bool = False
PMDO_MAX_VFX: int | None = None
PMDO_MAX_TILESETS: int | None = None
PMDO_MAX_SFX: int | None = None
DEFAULT_WORKERS: int = 8
FORCE_REFRESH: bool = False

PROJECT_ROOT = Path(__file__).resolve().parent.parent
CACHE_DIR = PROJECT_ROOT / ".cache" / "skytemple_extractor"
ASSETS_DIR = PROJECT_ROOT / "public" / "assets"

SPRITECOLLAB_RAW_BASE = "https://raw.githubusercontent.com/PMDCollab/SpriteCollab/master"
SPRITECOLLAB_TRACKER_URL = f"{SPRITECOLLAB_RAW_BASE}/tracker.json"

PMDO_TREE_URL = "https://api.github.com/repos/audinowho/DumpAsset/git/trees/master?recursive=1"
PMDO_RAW_BASE = "https://raw.githubusercontent.com/audinowho/DumpAsset/master"

DIRECTION_ORDER = ["S", "SE", "E", "NE", "N", "NW", "W", "SW"]
ESSENTIAL_ANIMS = ["Idle", "Walk", "Attack", "Hurt", "Special"]

SKIP_SUBGROUP_NAMES = {
    "altcolor",
    "alternate",
    "unused",
    "beta",
    "placeholder",
    "recolor",
    "custom",
    "template",
    "test",
    "mr_windychu",
    "ms_wavychu",
}

WAZA_RANGE_ENUM_IDS = {
    "IN_FRONT": 0,
    "TRHEE_IN_FRONT": 1,
    "AROUND": 2,
    "ROOM": 3,
    "TWO_TILES": 4,
    "STRAIGHT_LINE": 5,
    "FLOOR": 6,
    "USER": 7,
    "IN_FRONT_CORNERS": 8,
    "TWO_TILES_CORNERS": 9,
    "SPECIAL": 15,
}

WAZA_TARGET_ENUM_IDS = {
    "ENEMIES": 0,
    "ALLIES": 1,
    "EVERYONE": 2,
    "USER": 3,
    "TWO_TURN": 4,
    "EVERYONE_EXCEPT_USER": 5,
    "ALLIES_EXCEPT_USER": 6,
    "SPECIAL": 15,
}


# =============================================================================
# Progress Bar & HTTP Cache Helpers
# =============================================================================


class ProgressBar:
    """Thread-safe progress bar using tqdm if installed, else built-in ASCII bar."""

    def __init__(self, total: int, desc: str = "Progress", unit: str = "item") -> None:
        self.total = max(0, total)
        self.desc = desc
        self.unit = unit
        self.count = 0
        self._lock = threading.Lock()
        self._closed = False
        self._bar = (
            _tqdm(total=self.total, desc=desc, unit=unit, dynamic_ncols=True)
            if _tqdm is not None
            else None
        )
        if self._bar is None and self.total > 0:
            self._render()

    def update(self, n: int = 1) -> None:
        with self._lock:
            self.count += n
            if self._bar is not None:
                self._bar.update(n)
            else:
                self._render()

    def _render(self) -> None:
        if self.total <= 0:
            return
        pct = min(100, int((self.count / self.total) * 100))
        width = 24
        filled = min(width, int((self.count / self.total) * width))
        bar = "#" * filled + "-" * (width - filled)
        sys.stdout.write(f"\r  {self.desc}: [{bar}] {self.count}/{self.total} ({pct}%)")
        sys.stdout.flush()

    def close(self) -> None:
        with self._lock:
            if self._closed:
                return
            self._closed = True
            if self._bar is not None:
                self._bar.close()
            elif self.total > 0:
                self._render()
                sys.stdout.write("\n")
                sys.stdout.flush()

    def __enter__(self) -> ProgressBar:
        return self

    def __exit__(self, *_: Any) -> None:
        self.close()


class HttpNotFoundError(Exception):
    """Raised on HTTP 404 without retrying."""


class CachedHttpClient:
    """Thread-safe HTTP client with local disk caching and exponential-backoff retries."""

    RETRYABLE_STATUS = {429, 500, 502, 503, 504}

    def __init__(
        self,
        cache_dir: Path,
        force: bool = False,
        max_retries: int = 4,
        timeout: float = 25.0,
    ) -> None:
        self.cache_dir = cache_dir
        self.force = force
        self.max_retries = max_retries
        self.timeout = timeout
        self._local = threading.local()
        self._stats_lock = threading.Lock()
        self.cache_hits = 0
        self.network_downloads = 0
        self.bytes_downloaded = 0

    def _get_session(self) -> requests.Session:
        sess = getattr(self._local, "session", None)
        if sess is None:
            sess = requests.Session()
            sess.headers.update({"User-Agent": "PokemonArena-SkyTempleExtractor/1.0"})
            self._local.session = sess
        return sess

    def get_bytes(self, url: str, cache_rel_path: str | Path) -> bytes:
        cache_path = self.cache_dir / cache_rel_path
        if not self.force and cache_path.is_file():
            data = cache_path.read_bytes()
            with self._stats_lock:
                self.cache_hits += 1
            return data

        data = self._download_with_retry(url)
        cache_path.parent.mkdir(parents=True, exist_ok=True)
        tmp_path = cache_path.with_suffix(cache_path.suffix + f".tmp.{threading.get_ident()}")
        tmp_path.write_bytes(data)
        os.replace(tmp_path, cache_path)

        with self._stats_lock:
            self.network_downloads += 1
            self.bytes_downloaded += len(data)
        return data

    def get_text(self, url: str, cache_rel_path: str | Path, encoding: str = "utf-8-sig") -> str:
        return self.get_bytes(url, cache_rel_path).decode(encoding)

    def get_json(self, url: str, cache_rel_path: str | Path) -> Any:
        return json.loads(self.get_text(url, cache_rel_path, encoding="utf-8-sig"))

    def _download_with_retry(self, url: str) -> bytes:
        sess = self._get_session()
        last_exc: Exception | None = None
        for attempt in range(self.max_retries + 1):
            try:
                resp = sess.get(url, timeout=self.timeout)
                if resp.status_code == 404:
                    raise HttpNotFoundError(f"HTTP 404 for {url}")
                if resp.status_code in self.RETRYABLE_STATUS:
                    raise requests.HTTPError(
                        f"HTTP {resp.status_code} for {url}", response=resp
                    )
                resp.raise_for_status()
                return resp.content
            except HttpNotFoundError:
                raise
            except requests.RequestException as exc:
                last_exc = exc
                if attempt >= self.max_retries:
                    break
                delay = (0.8 * (2**attempt)) + random.uniform(0.05, 0.35)
                time.sleep(delay)
        raise RuntimeError(f"Failed to download {url} after {self.max_retries + 1} attempts: {last_exc}")


# =============================================================================
# General Utilities
# =============================================================================


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat()


def write_json_atomic(path: Path, payload: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp_path = path.with_suffix(path.suffix + ".tmp")
    tmp_path.write_text(json.dumps(payload, indent=2, ensure_ascii=False), encoding="utf-8")
    os.replace(tmp_path, path)


def parse_dex_spec(spec: str | None) -> list[int] | None:
    if spec is None:
        return None
    cleaned = spec.strip().lower()
    if cleaned in ("", "all", "*"):
        return None
    result: set[int] = set()
    for part in cleaned.split(","):
        part = part.strip()
        if not part:
            continue
        if "-" in part:
            start_s, end_s = part.split("-", 1)
            start_i, end_i = int(start_s.strip()), int(end_s.strip())
            lo, hi = min(start_i, end_i), max(start_i, end_i)
            result.update(range(lo, hi + 1))
        else:
            result.add(int(part))
    return sorted(result)


def slugify_form(name: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "_", name.strip().lower()).strip("_")
    return slug or "form"


def normalize_species_key(name: str) -> str:
    return re.sub(r"[^a-z0-9]", "", name.lower())


def read_png_ihdr_dimensions(data: bytes) -> tuple[int, int]:
    """Read width and height directly from a PNG IHDR chunk without Pillow."""
    if len(data) < 24 or data[:8] != b"\x89PNG\r\n\x1a\n" or data[12:16] != b"IHDR":
        raise ValueError("Invalid PNG header / missing IHDR chunk")
    width, height = struct.unpack(">II", data[16:24])
    return int(width), int(height)


def title_case_enum(value: str) -> str:
    return value.replace("_", " ").strip().title()


# =============================================================================
# Module 1: Native SkyTemple ROM Extraction
# =============================================================================


def _enum_resolve(val: Any, enum_cls: Any) -> tuple[int, str]:
    """Resolve either an Enum instance or raw int into (id, exact_enum_name)."""
    if hasattr(val, "value") and hasattr(val, "name"):
        return int(val.value), str(val.name)
    int_val = int(val)
    try:
        member = enum_cls(int_val)
        return int(member.value), str(member.name)
    except Exception:
        return int_val, f"UNKNOWN_{int_val}"


def _resolve_string_block(str_file: Any, ppmdu_config: Any, candidate_names: tuple[str, ...]) -> list[str]:
    blocks = getattr(getattr(ppmdu_config, "string_index_data", None), "string_blocks", {})
    for name, block in blocks.items():
        if name in candidate_names or any(c.lower() in str(name).lower() for c in candidate_names):
            begin = int(getattr(block, "begin", 0))
            end = int(getattr(block, "end", 0))
            if hasattr(str_file, "strings"):
                return list(str_file.strings[begin:end])
    return []


def _format_category(cat_name: str) -> str:
    upper = cat_name.upper()
    if upper == "PHYSICAL":
        return "Physical"
    if upper == "SPECIAL":
        return "Special"
    if upper == "STATUS":
        return "Status"
    return cat_name.title()


def extract_skytemple_module(rom_path_str: str | None) -> bool:
    """Module 1: Extract Moves, Pokédex, VFX spritesheets, and Dungeon Tilesets from .nds ROM."""
    print("\n[Module 1/3] SkyTemple Native ROM Extraction")
    if not rom_path_str:
        print(
            "  Skipped: No ROM configured. Provide --rom \"path\\to\\eos.nds\" or set "
            "NDS_ROM_PATH at the top of the script."
        )
        return False

    rom_path = Path(rom_path_str)
    if not rom_path.is_file():
        print(f"  Skipped: ROM file not found at '{rom_path}'.")
        return False

    try:
        from PIL import Image  # noqa: WPS433
        from ndspy.rom import NintendoDSRom  # noqa: WPS433
        from skytemple_files.common.types.file_types import FileType  # noqa: WPS433
        from skytemple_files.common.util import get_ppmdu_config_for_rom  # noqa: WPS433
        from skytemple_files.data.anim.handler import AnimHandler  # noqa: WPS433
        from skytemple_files.data.md.protocol import (  # noqa: WPS433
            Ability,
            AdditionalRequirement,
            EvolutionMethod,
            Gender,
            MovementType,
            PokeType,
            ShadowSize,
        )
        from skytemple_files.data.md_evo.handler import MdEvoHandler  # noqa: WPS433
        from skytemple_files.data.waza_p.protocol import (  # noqa: WPS433
            WazaMoveCategory,
            WazaMoveRangeCondition,
            WazaMoveRangeRange,
            WazaMoveRangeTarget,
        )
        from skytemple_files.graphics.wan_wat.handler import WanHandler  # noqa: WPS433
    except ImportError as exc:
        print(
            f"  Skipped: Optional ROM dependencies missing ({exc}). "
            "Install with: pip install skytemple-files ndspy pillow"
        )
        return False

    rom = None
    try:
        from skytemple_files.common import rom_file as st_rom_file  # type: ignore

        if hasattr(st_rom_file, "RomFile"):
            rom = st_rom_file.RomFile(str(rom_path))
    except ImportError:
        rom = None

    if rom is None:
        rom = NintendoDSRom.fromFile(str(rom_path))

    ppmdu_config = get_ppmdu_config_for_rom(rom)

    # Resolve text_e.str (with fallback to other language string files)
    str_candidates = ["MESSAGE/text_e.str", "MESSAGE/text_f.str", "MESSAGE/text_g.str", "MESSAGE/text_s.str", "MESSAGE/text_i.str"]
    str_file = None
    for cand in str_candidates:
        try:
            str_data = rom.getFileByName(cand)
            str_file = FileType.STR.deserialize(str_data)
            print(f"  Loaded strings from {cand}")
            break
        except Exception:
            continue

    move_names = _resolve_string_block(str_file, ppmdu_config, ("Move Names",)) if str_file else []
    pokemon_names = _resolve_string_block(str_file, ppmdu_config, ("Pokemon Names", "Pokémon Names")) if str_file else []

    # 1A. Moves: BALANCE/waza_p.bin + DATA/SYSTEM/anim.bin
    print("  Extracting moves (BALANCE/waza_p.bin + DATA/SYSTEM/anim.bin)...")
    waza_p = FileType.WAZA_P.deserialize(rom.getFileByName("BALANCE/waza_p.bin"))
    anim = AnimHandler.deserialize(rom.getFileByName("DATA/SYSTEM/anim.bin"))
    move_anim_table = getattr(anim, "move_table", [])

    moves_out: dict[str, Any] = {}
    for idx, move in enumerate(waza_p.moves):
        type_id, type_enum = _enum_resolve(move.type, PokeType)
        cat_id, cat_enum = _enum_resolve(move.category, WazaMoveCategory)
        range_id, range_enum = _enum_resolve(move.settings_range.range, WazaMoveRangeRange)
        target_id, target_enum = _enum_resolve(move.settings_range.target, WazaMoveRangeTarget)
        ai_cond_id, ai_cond_enum = _enum_resolve(move.settings_range_ai.condition, WazaMoveRangeCondition)

        move_anim = move_anim_table[idx] if idx < len(move_anim_table) else None
        anim_ids = (
            [int(move_anim.anim1), int(move_anim.anim2), int(move_anim.anim3), int(move_anim.anim4)]
            if move_anim is not None
            else [0, 0, 0, 0]
        )
        gfx_id = int(move_anim.anim1) if move_anim is not None else 0
        sfx_id = int(move_anim.sfx) if move_anim is not None else 0

        native_id = int(getattr(move, "move_id", idx))
        name = move_names[idx] if idx < len(move_names) else f"Move #{idx}"

        moves_out[str(idx)] = {
            "move_id": idx,
            "native_move_id": native_id,
            "name": name,
            "base_power": int(move.base_power),
            "accuracy": int(move.accuracy),
            "miss_accuracy": int(move.miss_accuracy),
            "pp": int(move.base_pp),
            "type": title_case_enum(type_enum),
            "type_id": type_id,
            "category": _format_category(cat_enum),
            "category_id": cat_id,
            "range": range_enum,
            "range_id": range_id,
            "target": target_enum,
            "target_id": target_id,
            "ai_condition": ai_cond_enum,
            "ai_condition_id": ai_cond_id,
            "ai_condition1_chance": int(move.ai_condition1_chance),
            "crit_chance": int(move.crit_chance),
            "number_of_hits": int(move.number_chained_hits),
            "ai_weight": int(move.ai_weight),
            "gfx_id": gfx_id,
            "anim_ids": anim_ids,
            "sfx_id": sfx_id,
            "flags": {
                "affected_by_magic_coat": bool(move.affected_by_magic_coat),
                "is_snatchable": bool(move.is_snatchable),
                "uses_mouth": bool(move.uses_mouth),
                "ai_frozen_check": bool(move.ai_frozen_check),
                "ignores_taunted": bool(move.ignores_taunted),
                "max_upgrade_level": int(move.max_upgrade_level),
                "range_check_text": int(move.range_check_text),
                "message_id": int(move.message_id),
            },
        }

    write_json_atomic(
        ASSETS_DIR / "data" / "moves_skytemple.json",
        {
            "source": "skytemple-files",
            "rom": rom_path.name,
            "generated_at": utc_now_iso(),
            "count": len(moves_out),
            "moves": moves_out,
        },
    )

    # 1B. Pokédex: BALANCE/monster.md + BALANCE/md_evo.bin + waza_p.learnsets
    print("  Extracting Pokédex (BALANCE/monster.md + BALANCE/md_evo.bin)...")
    md = FileType.MD.deserialize(rom.getFileByName("BALANCE/monster.md"))
    md_evo = MdEvoHandler.deserialize(rom.getFileByName("BALANCE/md_evo.bin"))
    evo_entries = getattr(md_evo, "evo_entries", [])
    learnsets = getattr(waza_p, "learnsets", [])

    pokedex_out: dict[str, Any] = {}
    for entry in md.entries:
        md_idx = int(entry.md_index)
        base_idx = int(getattr(entry, "md_index_base", md_idx % 600))
        sprite_idx = int(entry.sprite_index)
        sprite_id = f"{sprite_idx:04d}" if sprite_idx >= 0 else "0000"

        _, gender_name = _enum_resolve(entry.gender, Gender)
        _, t1_name = _enum_resolve(entry.type_primary, PokeType)
        _, t2_name = _enum_resolve(entry.type_secondary, PokeType)
        _, ab1_name = _enum_resolve(entry.ability_primary, Ability)
        _, ab2_name = _enum_resolve(entry.ability_secondary, Ability)
        _, mov_type_name = _enum_resolve(entry.movement_type, MovementType)
        _, shadow_name = _enum_resolve(entry.shadow_size, ShadowSize)
        _, evo_method_name = _enum_resolve(entry.evo_method, EvolutionMethod)
        _, evo_param2_name = _enum_resolve(entry.evo_param2, AdditionalRequirement)

        types = [title_case_enum(t1_name)]
        if t2_name.upper() != "NONE" and t2_name != t1_name:
            types.append(title_case_enum(t2_name))

        abilities = []
        for ab in (ab1_name, ab2_name):
            if ab.upper() not in ("NONE", "UNKNOWN") and not ab.startswith("UNKNOWN_"):
                formatted = title_case_enum(ab)
                if formatted not in abilities:
                    abilities.append(formatted)

        evos_list: list[int] = []
        if 0 <= base_idx < len(evo_entries):
            evos_list = [int(e) for e in getattr(evo_entries[base_idx], "evos", [])]

        ls_obj = learnsets[base_idx] if 0 <= base_idx < len(learnsets) else None
        level_up = (
            [
                {"level": int(lum.level_id), "move_id": int(lum.move_id)}
                for lum in getattr(ls_obj, "level_up_moves", [])
            ]
            if ls_obj is not None
            else []
        )
        tm_hm = [int(m) for m in getattr(ls_obj, "tm_hm_moves", [])] if ls_obj is not None else []
        egg = [int(m) for m in getattr(ls_obj, "egg_moves", [])] if ls_obj is not None else []

        name = pokemon_names[base_idx] if 0 <= base_idx < len(pokemon_names) else f"Entity #{md_idx}"

        pokedex_out[str(md_idx)] = {
            "md_index": md_idx,
            "entid": int(entry.entid),
            "dex_id": int(entry.national_pokedex_number),
            "sprite_id": sprite_id,
            "name": name,
            "gender": title_case_enum(gender_name),
            "types": types,
            "abilities": abilities,
            "base_stats": {
                "hp": int(entry.base_hp),
                "atk": int(entry.base_atk),
                "def": int(entry.base_def),
                "spa": int(entry.base_sp_atk),
                "spd": int(entry.base_sp_def),
            },
            "body_size": int(entry.body_size),
            "shadow_size": title_case_enum(shadow_name),
            "movement_type": title_case_enum(mov_type_name),
            "base_movement_speed": int(entry.base_movement_speed),
            "exp_yield": int(entry.exp_yield),
            "evolutions": {
                "pre_evo_index": int(entry.pre_evo_index),
                "evo_method": evo_method_name,
                "evo_param1": int(entry.evo_param1),
                "evo_param2": evo_param2_name,
                "can_evolve": bool(entry.can_evolve),
                "evos": evos_list,
            },
            "learnset": {
                "level_up": level_up,
                "tm_hm": tm_hm,
                "egg": egg,
            },
        }

    write_json_atomic(
        ASSETS_DIR / "data" / "pokedex_skytemple.json",
        {
            "source": "skytemple-files",
            "rom": rom_path.name,
            "generated_at": utc_now_iso(),
            "count": len(pokedex_out),
            "entries": pokedex_out,
        },
    )

    # 1C. VFX: EFFECT/effect.bin
    print("  Extracting VFX (EFFECT/effect.bin)...")
    vfx_dir = ASSETS_DIR / "vfx"
    vfx_dir.mkdir(parents=True, exist_ok=True)
    effect_bin = FileType.BIN_PACK.deserialize(rom.getFileByName("EFFECT/effect.bin"))
    vfx_index: dict[str, Any] = {}

    with ProgressBar(len(effect_bin), desc="VFX", unit="fx") as bar:
        for gfx_id, raw_bytes in enumerate(effect_bin):
            bar.update(1)
            if not raw_bytes:
                continue
            try:
                wan = WanHandler.EFFECT.deserialize(raw_bytes)
                if not wan.frames:
                    continue
                rendered: list[tuple[Any, int, int]] = []
                min_x, min_y = 10**9, 10**9
                max_x, max_y = -(10**9), -(10**9)
                for frame in wan.frames:
                    img, (cx, cy) = wan.render_frame(frame)
                    img = img.convert("RGBA")
                    left = -int(cx)
                    top = -int(cy)
                    right = left + img.width
                    bottom = top + img.height
                    min_x = min(min_x, left)
                    min_y = min(min_y, top)
                    max_x = max(max_x, right)
                    max_y = max(max_y, bottom)
                    rendered.append((img, left, top))

                frame_w = max(1, max_x - min_x)
                frame_h = max(1, max_y - min_y)
                frame_count = len(rendered)
                sheet_w = frame_w * frame_count
                sheet_h = frame_h
                sheet_img = Image.new("RGBA", (sheet_w, sheet_h), (0, 0, 0, 0))
                for f_idx, (img, left, top) in enumerate(rendered):
                    paste_x = f_idx * frame_w + (left - min_x)
                    paste_y = top - min_y
                    sheet_img.paste(img, (paste_x, paste_y), img)

                filename = f"move_fx_{gfx_id:04d}.png"
                sheet_img.save(vfx_dir / filename, format="PNG")
                vfx_index[str(gfx_id)] = {
                    "gfx_id": gfx_id,
                    "sheet": f"vfx/{filename}",
                    "frame_width": frame_w,
                    "frame_height": frame_h,
                    "frame_count": frame_count,
                    "sheet_width": sheet_w,
                    "sheet_height": sheet_h,
                }
            except Exception:
                continue

    write_json_atomic(
        vfx_dir / "vfx_index.json",
        {
            "source": "skytemple-files",
            "generated_at": utc_now_iso(),
            "count": len(vfx_index),
            "effects": vfx_index,
        },
    )

    # 1D. Dungeon Tilesets: DUNGEON/dungeon.bin
    print("  Extracting Dungeon Tilesets (DUNGEON/dungeon.bin)...")
    tilesets_dir = ASSETS_DIR / "tilesets"
    tilesets_dir.mkdir(parents=True, exist_ok=True)
    dungeon_bin = FileType.DUNGEON_BIN.deserialize(
        rom.getFileByName("DUNGEON/dungeon.bin"), static_data=ppmdu_config
    )
    dpc_files = sorted(dungeon_bin.get_files_with_ext("dpc"))
    tilesets_index: dict[str, Any] = {}

    with ProgressBar(len(dpc_files), desc="Tilesets", unit="set") as bar:
        for dpc_name in dpc_files:
            bar.update(1)
            match = re.search(r"(\d+)\.dpc$", dpc_name)
            if not match:
                continue
            tileset_id = int(match.group(1))
            stem = dpc_name[:-4]
            try:
                dpc = dungeon_bin.get(f"{stem}.dpc")
                dpci = dungeon_bin.get(f"{stem}.dpci")
                dpl = dungeon_bin.get(f"{stem}.dpl")
                img = dpc.chunks_to_pil(dpci, dpl.palettes, width_in_mtiles=16).convert("RGBA")
                out_name = f"dungeon_{tileset_id:03d}.png"
                img.save(tilesets_dir / out_name, format="PNG")
                tilesets_index[str(tileset_id)] = {
                    "tileset_id": tileset_id,
                    "image": f"tilesets/{out_name}",
                    "width": img.width,
                    "height": img.height,
                    "tile_size": 24,
                    "width_in_mtiles": 16,
                }
            except Exception:
                continue

    write_json_atomic(
        tilesets_dir / "tilesets_index.json",
        {
            "source": "skytemple-files",
            "generated_at": utc_now_iso(),
            "count": len(tilesets_index),
            "tilesets": tilesets_index,
        },
    )
    print(
        f"  Module 1 complete: {len(moves_out)} moves, {len(pokedex_out)} Pokédex entries, "
        f"{len(vfx_index)} VFX sheets, {len(tilesets_index)} tilesets."
    )
    return True


# =============================================================================
# Module 2: PMDCollab/SpriteCollab Sprites (Normal + Shiny + Forms)
# =============================================================================


@dataclass(frozen=True)
class SpriteTarget:
    dex_id: int
    base_name: str
    form_name: str | None
    sprite_id: str
    variant: str  # "normal" | "shiny"
    repo_subpath: str


def _collect_sprite_targets(
    tracker: dict[str, Any],
    target_dex_ids: set[int] | None,
    include_forms: bool,
) -> list[SpriteTarget]:
    targets: list[SpriteTarget] = []

    def walk(
        dex_id: int,
        dex_key: str,
        base_name: str,
        node: dict[str, Any],
        path_parts: list[str],
        form_parts: list[str],
        is_shiny: bool,
    ) -> None:
        complete = int(node.get("sprite_complete") or 0)
        if complete > 0:
            sprite_id = dex_key if not form_parts else f"{dex_key}_{'_'.join(form_parts)}"
            targets.append(
                SpriteTarget(
                    dex_id=dex_id,
                    base_name=base_name,
                    form_name="_".join(form_parts) if form_parts else None,
                    sprite_id=sprite_id,
                    variant="shiny" if is_shiny else "normal",
                    repo_subpath="/".join(path_parts),
                )
            )

        subgroups = node.get("subgroups") or {}
        for sub_key, sub_node in sorted(subgroups.items()):
            sub_name = str(sub_node.get("name") or "").strip()
            sub_lower = sub_name.lower()

            if sub_lower in SKIP_SUBGROUP_NAMES:
                continue

            if sub_lower == "shiny":
                next_shiny = True
                next_forms = list(form_parts)
            elif sub_name == "":
                next_shiny = is_shiny
                next_forms = list(form_parts)
            else:
                if not include_forms:
                    continue
                next_shiny = is_shiny
                next_forms = [*form_parts, slugify_form(sub_name)]

            walk(
                dex_id=dex_id,
                dex_key=dex_key,
                base_name=base_name,
                node=sub_node,
                path_parts=[*path_parts, str(sub_key)],
                form_parts=next_forms,
                is_shiny=next_shiny,
            )

    for dex_key in sorted(tracker.keys()):
        if not dex_key.isdigit():
            continue
        dex_id = int(dex_key)
        if target_dex_ids is not None and dex_id not in target_dex_ids:
            continue
        root_node = tracker[dex_key]
        base_name = str(root_node.get("name") or f"Pokemon #{dex_id}")
        walk(
            dex_id=dex_id,
            dex_key=dex_key,
            base_name=base_name,
            node=root_node,
            path_parts=[dex_key],
            form_parts=[],
            is_shiny=False,
        )

    return targets


def _parse_anim_data_xml(xml_text: str) -> tuple[int, dict[str, dict[str, Any]]]:
    root = ET.fromstring(xml_text)
    shadow_el = root.find("ShadowSize")
    shadow_size = int(shadow_el.text.strip()) if shadow_el is not None and shadow_el.text else 1

    raw_anims: dict[str, dict[str, Any]] = {}
    anims_el = root.find("Anims")
    if anims_el is not None:
        for anim_el in anims_el.findall("Anim"):
            name_el = anim_el.find("Name")
            if name_el is None or not name_el.text:
                continue
            name = name_el.text.strip()
            copy_of_el = anim_el.find("CopyOf")
            copy_of = copy_of_el.text.strip() if copy_of_el is not None and copy_of_el.text else None

            def _opt_int(tag: str) -> int | None:
                el = anim_el.find(tag)
                if el is not None and el.text and el.text.strip():
                    return int(el.text.strip())
                return None

            durations: list[int] = []
            durs_el = anim_el.find("Durations")
            if durs_el is not None:
                for dur_el in durs_el.findall("Duration"):
                    if dur_el.text and dur_el.text.strip():
                        durations.append(int(dur_el.text.strip()))

            raw_anims[name] = {
                "Name": name,
                "CopyOf": copy_of,
                "FrameWidth": _opt_int("FrameWidth"),
                "FrameHeight": _opt_int("FrameHeight"),
                "RushFrame": _opt_int("RushFrame"),
                "HitFrame": _opt_int("HitFrame"),
                "ReturnFrame": _opt_int("ReturnFrame"),
                "Durations": durations,
            }

    # Resolve CopyOf chains with cycle guard
    resolved: dict[str, dict[str, Any]] = {}
    for name in raw_anims:
        cur = name
        seen: set[str] = set()
        chain_copy_of = raw_anims[name]["CopyOf"]
        while raw_anims[cur]["CopyOf"]:
            nxt = raw_anims[cur]["CopyOf"]
            if nxt in seen or nxt not in raw_anims:
                break
            seen.add(cur)
            cur = nxt
        src = raw_anims[cur]
        resolved[name] = {
            "SourceAnim": cur,
            "CopyOf": chain_copy_of,
            "FrameWidth": src["FrameWidth"] or 0,
            "FrameHeight": src["FrameHeight"] or 0,
            "RushFrame": src["RushFrame"],
            "HitFrame": src["HitFrame"],
            "ReturnFrame": src["ReturnFrame"],
            "Durations": list(src["Durations"]),
        }

    return shadow_size, resolved


def _select_essential_anims(resolved: dict[str, dict[str, Any]]) -> dict[str, dict[str, Any]]:
    candidates = {
        "Idle": ("Idle", "Walk"),
        "Walk": ("Walk",),
        "Attack": ("Attack", "Strike", "Swing", "Charge"),
        "Hurt": ("Hurt",),
        "Special": ("Special", "SpAttack", "Shoot", "Charge", "Attack"),
    }
    selected: dict[str, dict[str, Any]] = {}
    for canonical, order in candidates.items():
        for cand in order:
            if cand in resolved and resolved[cand]["FrameWidth"] > 0 and resolved[cand]["FrameHeight"] > 0:
                entry = dict(resolved[cand])
                if canonical != cand and entry["CopyOf"] is None:
                    entry["CopyOf"] = cand
                selected[canonical] = entry
                break
    return selected


def _process_single_sprite_target(
    target: SpriteTarget,
    http: HttpClientLike,
    force: bool,
) -> tuple[str, bool, str | None]:
    out_dir = ASSETS_DIR / "sprites" / "pokemon" / target.sprite_id / target.variant
    anim_json_path = out_dir / "anim_data.json"

    xml_url = f"{SPRITECOLLAB_RAW_BASE}/sprite/{target.repo_subpath}/AnimData.xml"
    xml_cache = Path("spritecollab") / target.repo_subpath / "AnimData.xml"

    try:
        xml_text = http.get_text(xml_url, xml_cache, encoding="utf-8-sig")
    except Exception as exc:
        return f"{target.sprite_id}/{target.variant}", False, f"AnimData.xml error: {exc}"

    shadow_size, resolved = _parse_anim_data_xml(xml_text)
    selected = _select_essential_anims(resolved)
    if not selected:
        return f"{target.sprite_id}/{target.variant}", False, "No essential animations found"

    out_dir.mkdir(parents=True, exist_ok=True)
    sheet_dims: dict[str, tuple[int, int]] = {}

    for anim_meta in selected.values():
        src_anim = anim_meta["SourceAnim"]
        sheet_name = f"{src_anim}-Anim.png"
        if sheet_name in sheet_dims:
            continue
        png_url = f"{SPRITECOLLAB_RAW_BASE}/sprite/{target.repo_subpath}/{quote(sheet_name)}"
        png_cache = Path("spritecollab") / target.repo_subpath / sheet_name
        try:
            png_bytes = http.get_bytes(png_url, png_cache)
            sheet_w, sheet_h = read_png_ihdr_dimensions(png_bytes)
        except Exception as exc:
            return f"{target.sprite_id}/{target.variant}", False, f"{sheet_name} error: {exc}"

        dest_png = out_dir / sheet_name
        if force or not dest_png.is_file() or dest_png.stat().st_size != len(png_bytes):
            dest_png.write_bytes(png_bytes)
        sheet_dims[sheet_name] = (sheet_w, sheet_h)

    animations_out: dict[str, Any] = {}
    for canonical_name in ESSENTIAL_ANIMS:
        if canonical_name not in selected:
            continue
        meta = selected[canonical_name]
        sheet_name = f"{meta['SourceAnim']}-Anim.png"
        sheet_w, sheet_h = sheet_dims[sheet_name]
        fw = int(meta["FrameWidth"])
        fh = int(meta["FrameHeight"])
        durations = list(meta["Durations"])
        directions = max(1, sheet_h // fh) if fh > 0 else 1
        frame_count = len(durations) if durations else (max(1, sheet_w // fw) if fw > 0 else 1)

        animations_out[canonical_name] = {
            "Sheet": sheet_name,
            "SourceAnim": meta["SourceAnim"],
            "CopyOf": meta["CopyOf"],
            "FrameWidth": fw,
            "FrameHeight": fh,
            "SheetWidth": sheet_w,
            "SheetHeight": sheet_h,
            "Directions": directions,
            "FrameCount": frame_count,
            "Durations": durations,
            "RushFrame": meta["RushFrame"],
            "HitFrame": meta["HitFrame"],
            "ReturnFrame": meta["ReturnFrame"],
        }

    payload = {
        "sprite_id": target.sprite_id,
        "variant": target.variant,
        "dex_id": target.dex_id,
        "name": target.base_name,
        "form": target.form_name,
        "shadow_size": shadow_size,
        "frame_rate_base": 60,
        "direction_order": DIRECTION_ORDER,
        "animations": animations_out,
    }
    write_json_atomic(anim_json_path, payload)
    return f"{target.sprite_id}/{target.variant}", True, None


# Alias for type readability without Protocol overhead
HttpClientLike = CachedHttpClient


def extract_sprites_module(
    http: CachedHttpClient,
    target_dex_ids: list[int] | None,
    include_forms: bool,
    workers: int,
    force: bool,
) -> dict[str, Any]:
    """Module 2: Download Normal + Shiny spritesheets & generate anim_data.json."""
    print("\n[Module 2/3] PMDCollab/SpriteCollab Extraction")
    tracker = http.get_json(SPRITECOLLAB_TRACKER_URL, Path("spritecollab") / "tracker.json")
    dex_set = set(target_dex_ids) if target_dex_ids is not None else None
    targets = _collect_sprite_targets(tracker, dex_set, include_forms=include_forms)

    print(
        f"  Queued {len(targets)} sprite variants "
        f"(forms={'on' if include_forms else 'off'}, workers={workers})."
    )
    ok_count = 0
    errors: list[tuple[str, str]] = []

    with ThreadPoolExecutor(max_workers=workers) as pool:
        futures = [
            pool.submit(_process_single_sprite_target, t, http, force)
            for t in targets
        ]
        with ProgressBar(len(futures), desc="Sprites", unit="var") as bar:
            for fut in as_completed(futures):
                key, ok, err = fut.result()
                if ok:
                    ok_count += 1
                elif err:
                    errors.append((key, err))
                bar.update(1)

    if errors:
        print(f"  Warnings ({len(errors)} variants skipped):")
        for key, err in errors[:10]:
            print(f"    - {key}: {err}")
        if len(errors) > 10:
            print(f"    ... and {len(errors) - 10} more.")

    print(f"  Module 2 complete: {ok_count}/{len(targets)} sprite variants ready.")
    return tracker


# =============================================================================
# Module 3: PMDO Post-Gen 4 Expansion (audinowho/DumpAsset)
# =============================================================================


def _map_pmdo_target_alignments(alignments: int | None, is_self_action: bool) -> tuple[str, int]:
    if is_self_action or alignments == 1:
        return "USER", WAZA_TARGET_ENUM_IDS["USER"]
    if alignments == 2:
        return "ALLIES_EXCEPT_USER", WAZA_TARGET_ENUM_IDS["ALLIES_EXCEPT_USER"]
    if alignments == 3:
        return "ALLIES", WAZA_TARGET_ENUM_IDS["ALLIES"]
    if alignments == 4:
        return "ENEMIES", WAZA_TARGET_ENUM_IDS["ENEMIES"]
    if alignments == 6:
        return "EVERYONE_EXCEPT_USER", WAZA_TARGET_ENUM_IDS["EVERYONE_EXCEPT_USER"]
    if alignments == 7:
        return "EVERYONE", WAZA_TARGET_ENUM_IDS["EVERYONE"]
    return "ENEMIES", WAZA_TARGET_ENUM_IDS["ENEMIES"]


def _map_pmdo_range(hitbox: dict[str, Any], explosion: dict[str, Any]) -> tuple[str, int]:
    hb_type = str(hitbox.get("$type") or "")
    short_type = hb_type.split(",")[0].rsplit(".", 1)[-1]
    hb_range = int(hitbox.get("Range") or 0)
    hit_area = int(hitbox.get("HitArea") or 0)
    wide = int(hitbox.get("Wide") or 0)
    rays = int(hitbox.get("Rays") or 0)
    stop_at_wall = bool(hitbox.get("StopAtWall", True))
    ex_range = int(explosion.get("Range") or 0)

    if short_type == "SelfAction":
        name = "USER"
    elif short_type == "AttackAction":
        if wide > 0 or hit_area > 0:
            name = "TRHEE_IN_FRONT"
        else:
            name = "IN_FRONT"
    elif short_type == "DashAction":
        if hb_range <= 1:
            name = "IN_FRONT"
        elif hb_range == 2:
            name = "TWO_TILES"
        else:
            name = "STRAIGHT_LINE"
    elif short_type in ("ProjectileAction", "ThrowAction"):
        if rays > 0 and hb_range <= 1:
            name = "AROUND"
        elif hb_range <= 1:
            name = "IN_FRONT"
        elif hb_range == 2:
            name = "TWO_TILES" if stop_at_wall else "TWO_TILES_CORNERS"
        else:
            name = "STRAIGHT_LINE"
    elif short_type == "AreaAction":
        effective = max(hb_range, ex_range)
        if effective >= 8:
            name = "FLOOR"
        elif effective >= 3:
            name = "ROOM"
        elif effective >= 1:
            name = "AROUND" if hit_area == 0 or effective == 1 else "TWO_TILES"
        else:
            name = "USER"
    elif short_type in ("LinearAction", "WaveAction", "OffsetAction"):
        if hb_range <= 1:
            name = "IN_FRONT"
        elif hb_range == 2:
            name = "TWO_TILES"
        else:
            name = "STRAIGHT_LINE"
    else:
        name = "SPECIAL"

    return name, WAZA_RANGE_ENUM_IDS[name]


def _walk_collect_vfx_sfx(node: Any, anims: list[str], sounds: list[str]) -> None:
    if isinstance(node, dict):
        ai = node.get("AnimIndex")
        if isinstance(ai, str) and ai:
            anims.append(ai)
        snd = node.get("Sound")
        if isinstance(snd, str) and snd:
            sounds.append(snd)
        for v in node.values():
            _walk_collect_vfx_sfx(v, anims, sounds)
    elif isinstance(node, list):
        for item in node:
            _walk_collect_vfx_sfx(item, anims, sounds)


def _extract_pmdo_vfx_anim(
    obj: dict[str, Any], hitbox: dict[str, Any], explosion: dict[str, Any]
) -> dict[str, Any]:
    anim_indices: list[str] = []
    sounds: list[str] = []

    action_fx = hitbox.get("ActionFX") or {}
    explode_fx = explosion.get("ExplodeFX") or {}
    if isinstance(action_fx.get("Sound"), str) and action_fx.get("Sound"):
        sounds.append(str(action_fx["Sound"]))

    # Walk HitboxAction first, then Explosion, then remaining Data/States
    _walk_collect_vfx_sfx(hitbox, anim_indices, sounds)
    _walk_collect_vfx_sfx(explosion, anim_indices, sounds)
    _walk_collect_vfx_sfx(obj, anim_indices, sounds)

    unique_anims = list(dict.fromkeys(a for a in anim_indices if a))
    unique_sounds = list(dict.fromkeys(s for s in sounds if s))

    action_sound = str(action_fx.get("Sound") or (unique_sounds[0] if unique_sounds else ""))
    explode_sound = str(explode_fx.get("Sound") or "")
    if not explode_sound:
        for s in unique_sounds:
            if s != action_sound:
                explode_sound = s
                break

    return {
        "anim_indices": unique_anims,
        "action_sound": action_sound,
        "explode_sound": explode_sound,
    }


def _parse_pmdo_skill(skill_path: str, http: CachedHttpClient) -> dict[str, Any] | None:
    slug = Path(skill_path).stem
    data = http.get_json(
        f"{PMDO_RAW_BASE}/{quote(skill_path)}",
        Path("pmdo") / skill_path,
    )
    obj = data.get("Object") or {}
    move_id = int(obj.get("IndexNum") or 0)
    if move_id <= 0:
        return None

    skill_data = obj.get("Data") or {}
    cat_num = int(skill_data.get("Category") or 3)
    category = {1: "Physical", 2: "Special", 3: "Status"}.get(cat_num, "Status")

    base_power = 0
    effect_chance = 0
    for state in skill_data.get("SkillStates") or []:
        st_type = str(state.get("$type") or "")
        if "BasePowerState" in st_type:
            base_power = int(state.get("Power") or 0)
        elif "AdditionalEffectState" in st_type:
            effect_chance = int(state.get("EffectChance") or 0)

    hitbox = obj.get("HitboxAction") or {}
    explosion = obj.get("Explosion") or {}
    hb_type = str(hitbox.get("$type") or "")
    is_self = hb_type.split(",")[0].rsplit(".", 1)[-1] == "SelfAction"

    range_name, range_id = _map_pmdo_range(hitbox, explosion)
    ta_raw = hitbox.get("TargetAlignments")
    if ta_raw is None:
        ta_raw = explosion.get("TargetAlignments")
    target_name, target_id = _map_pmdo_target_alignments(
        int(ta_raw) if ta_raw is not None else None,
        is_self_action=is_self,
    )

    return {
        "move_id": move_id,
        "slug": slug,
        "name": str((obj.get("Name") or {}).get("DefaultText") or title_case_enum(slug)),
        "description": str((obj.get("Desc") or {}).get("DefaultText") or ""),
        "released": bool(obj.get("Released", True)),
        "base_power": base_power,
        "accuracy": int(skill_data.get("HitRate") if skill_data.get("HitRate") is not None else 100),
        "pp": int(obj.get("BaseCharges") or 0),
        "type": title_case_enum(str(skill_data.get("Element") or "normal")),
        "category": category,
        "number_of_hits": int(obj.get("Strikes") or 1),
        "effect_chance": effect_chance,
        "range": range_name,
        "range_id": range_id,
        "target": target_name,
        "target_id": target_id,
        "pmdo_hitbox": {
            "action_type": hb_type.split(",")[0].rsplit(".", 1)[-1],
            "range": hitbox.get("Range"),
            "hit_area": hitbox.get("HitArea"),
            "stop_at_hit": hitbox.get("StopAtHit"),
            "stop_at_wall": hitbox.get("StopAtWall"),
            "target_alignments": hitbox.get("TargetAlignments"),
            "explosion_range": explosion.get("Range"),
            "explosion_target_alignments": explosion.get("TargetAlignments"),
            "vfx_anim": _extract_pmdo_vfx_anim(obj, hitbox, explosion),
        },
    }


def _parse_pmdo_monster(monster_path: str, http: CachedHttpClient) -> dict[str, Any] | None:
    slug = Path(monster_path).stem
    data = http.get_json(
        f"{PMDO_RAW_BASE}/{quote(monster_path)}",
        Path("pmdo") / monster_path,
    )
    obj = data.get("Object") or {}
    dex_id = int(obj.get("IndexNum") or 0)
    if dex_id <= 0:
        return None

    forms_out: list[dict[str, Any]] = []
    for f_idx, form in enumerate(obj.get("Forms") or []):
        types: list[str] = []
        for t_key in ("Element1", "Element2"):
            t_val = str(form.get(t_key) or "").strip()
            if t_val and t_val.lower() != "none":
                formatted = title_case_enum(t_val)
                if formatted not in types:
                    types.append(formatted)

        abilities: list[str] = []
        for a_key in ("Intrinsic1", "Intrinsic2", "Intrinsic3"):
            a_val = str(form.get(a_key) or "").strip()
            if a_val and a_val.lower() != "none":
                formatted = title_case_enum(a_val)
                if formatted not in abilities:
                    abilities.append(formatted)

        level_up = [
            {"level": int(ls.get("Level") or 0), "move_slug": str(ls.get("Skill") or "")}
            for ls in (form.get("LevelSkills") or [])
            if ls.get("Skill")
        ]
        teach_skills = [str(s.get("Skill")) for s in (form.get("TeachSkills") or []) if s.get("Skill")]
        shared_skills = [str(s.get("Skill")) for s in (form.get("SharedSkills") or []) if s.get("Skill")]
        secret_skills = [str(s.get("Skill")) for s in (form.get("SecretSkills") or []) if s.get("Skill")]

        forms_out.append(
            {
                "form_index": f_idx,
                "form_name": str((form.get("FormName") or {}).get("DefaultText") or ""),
                "generation": int(form.get("Generation") or 0),
                "released": bool(form.get("Released", True)),
                "temporary": bool(form.get("Temporary", False)),
                "types": types,
                "abilities": abilities,
                "base_stats": {
                    "hp": int(form.get("BaseHP") or 0),
                    "atk": int(form.get("BaseAtk") or 0),
                    "def": int(form.get("BaseDef") or 0),
                    "spa": int(form.get("BaseMAtk") or 0),
                    "spd": int(form.get("BaseMDef") or 0),
                    "spe": int(form.get("BaseSpeed") or 0),
                },
                "exp_yield": int(form.get("ExpYield") or 0),
                "learnset": {
                    "level_up": level_up,
                    "teach_skills": teach_skills,
                    "shared_skills": shared_skills,
                    "secret_skills": secret_skills,
                },
            }
        )

    base_form = forms_out[0] if forms_out else {}
    promotions = [
        {
            "result": str(p.get("Result") or ""),
            "details": [
                {k: v for k, v in det.items()}
                for det in (p.get("Details") or [])
            ],
        }
        for p in (obj.get("Promotions") or [])
    ]

    join_rate = int(obj.get("JoinRate") or 0)
    if join_rate >= 0:
        catch_rate = max(3, min(255, round(45 + join_rate * 2.25)))
    else:
        catch_rate = max(3, min(45, round(45 + join_rate * 1.5)))

    compact_forms = [
        {
            "form_index": f["form_index"],
            "form_name": f["form_name"],
            "generation": f["generation"],
            "released": f["released"],
            "temporary": f["temporary"],
            "types": f["types"],
            "base_stats": f["base_stats"],
        }
        for f in forms_out
    ]

    return {
        "dex_id": dex_id,
        "slug": slug,
        "sprite_id": f"{dex_id:04d}",
        "name": str((obj.get("Name") or {}).get("DefaultText") or title_case_enum(slug)),
        "title": str((obj.get("Title") or {}).get("DefaultText") or ""),
        "released": bool(obj.get("Released", True)),
        "promote_from": str(obj.get("PromoteFrom") or "") or None,
        "promotions": promotions,
        "types": base_form.get("types", []),
        "abilities": base_form.get("abilities", []),
        "base_stats": base_form.get("base_stats", {"hp": 0, "atk": 0, "def": 0, "spa": 0, "spd": 0, "spe": 0}),
        "exp_yield": base_form.get("exp_yield", 0),
        "catch_rate": catch_rate,
        "learnset": base_form.get("learnset", {"level_up": [], "teach_skills": [], "shared_skills": [], "secret_skills": []}),
        "forms": compact_forms,
    }


def extract_pmdo_module(
    http: CachedHttpClient,
    tracker: dict[str, Any] | None,
    pmdo_all_gens: bool,
    pmdo_dex_ids: list[int] | None,
    pmdo_max_skills: int | None,
    workers: int,
    tree_data: dict[str, Any] | None = None,
    pmdo_max_dex: int | None = None,
    pmdo_max_move_id: int | None = None,
    pmdo_released_only: bool = False,
) -> dict[str, Any]:
    """Module 3: Extract post-Gen 4 moves & Pokédex from PMDO (audinowho/DumpAsset)."""
    print("\n[Module 3/3] PMDO (audinowho/DumpAsset) Expansion")
    if tree_data is None:
        tree_data = http.get_json(PMDO_TREE_URL, Path("pmdo") / "tree.json")
    all_paths = [
        item["path"]
        for item in tree_data.get("tree", [])
        if item.get("type") == "blob"
    ]
    skill_paths = sorted(
        p for p in all_paths if p.startswith("Data/Skill/") and p.endswith(".json")
    )
    monster_paths = sorted(
        p for p in all_paths if p.startswith("Data/Monster/") and p.endswith(".json")
    )

    if pmdo_max_skills is not None and pmdo_max_skills >= 0:
        skill_paths = skill_paths[:pmdo_max_skills]

    # 3A. Skills
    print(f"  Fetching {len(skill_paths)} PMDO skill definitions...")
    moves_out: dict[str, Any] = {}
    with ThreadPoolExecutor(max_workers=workers) as pool:
        futures = [pool.submit(_parse_pmdo_skill, sp, http) for sp in skill_paths]
        with ProgressBar(len(futures), desc="PMDO Skills", unit="skill") as bar:
            for fut in as_completed(futures):
                bar.update(1)
                entry = fut.result()
                if entry is None:
                    continue
                if pmdo_released_only and not entry.get("released", True):
                    continue
                if pmdo_max_move_id is not None and entry["move_id"] > pmdo_max_move_id:
                    continue
                if not pmdo_all_gens and entry["move_id"] <= 467:
                    continue
                moves_out[str(entry["move_id"])] = entry

    moves_sorted = dict(sorted(moves_out.items(), key=lambda kv: int(kv[0])))
    write_json_atomic(
        ASSETS_DIR / "data" / "moves_pmdo.json",
        {
            "source": "pmdo",
            "repository": "audinowho/DumpAsset",
            "generated_at": utc_now_iso(),
            "filter": {
                "all_gens": pmdo_all_gens,
                "min_move_id_exclusive": None if pmdo_all_gens else 467,
                "max_skills_scanned": pmdo_max_skills,
            },
            "count": len(moves_sorted),
            "moves": moves_sorted,
        },
    )

    # 3B. Monsters (use SpriteCollab tracker slugs to avoid downloading irrelevant monsters)
    if tracker is None:
        tracker = http.get_json(SPRITECOLLAB_TRACKER_URL, Path("spritecollab") / "tracker.json")

    slug_to_dex: dict[str, int] = {}
    for dex_key, node in tracker.items():
        if dex_key.isdigit() and node.get("name"):
            slug_to_dex[normalize_species_key(str(node["name"]))] = int(dex_key)

    target_dex_set = set(pmdo_dex_ids) if pmdo_dex_ids is not None else None
    selected_monster_paths: list[str] = []
    remaining_monster_paths: list[str] = []

    for mp in monster_paths:
        stem_norm = normalize_species_key(Path(mp).stem)
        inferred_dex = slug_to_dex.get(stem_norm)
        if target_dex_set is not None:
            if inferred_dex in target_dex_set:
                selected_monster_paths.append(mp)
            elif inferred_dex is None:
                remaining_monster_paths.append(mp)
        else:
            if pmdo_max_dex is not None and inferred_dex is not None and inferred_dex > pmdo_max_dex:
                continue
            if not pmdo_all_gens and inferred_dex is not None and inferred_dex <= 493:
                continue
            selected_monster_paths.append(mp)

    print(f"  Fetching {len(selected_monster_paths)} PMDO monster definitions...")
    pokedex_out: dict[str, Any] = {}

    def _fetch_monsters(paths: list[str], desc: str) -> None:
        if not paths:
            return
        with ThreadPoolExecutor(max_workers=workers) as pool:
            futures = [pool.submit(_parse_pmdo_monster, mp, http) for mp in paths]
            with ProgressBar(len(futures), desc=desc, unit="mon") as bar:
                for fut in as_completed(futures):
                    bar.update(1)
                    entry = fut.result()
                    if entry is None:
                        continue
                    dex_id = entry["dex_id"]
                    if pmdo_max_dex is not None and dex_id > pmdo_max_dex:
                        continue
                    if target_dex_set is not None:
                        if dex_id not in target_dex_set:
                            continue
                    elif not pmdo_all_gens and dex_id <= 493:
                        continue
                    pokedex_out[str(dex_id)] = entry

    _fetch_monsters(selected_monster_paths, "PMDO Monsters")

    # Fallback scan only if user asked for specific dex IDs that were missing from slug_to_dex
    if target_dex_set is not None:
        missing_dex = target_dex_set - {int(k) for k in pokedex_out}
        if missing_dex and remaining_monster_paths:
            print(f"  Scanning {len(remaining_monster_paths)} unmatched monster files for {sorted(missing_dex)}...")
            _fetch_monsters(remaining_monster_paths, "PMDO Fallback")

    pokedex_sorted = dict(sorted(pokedex_out.items(), key=lambda kv: int(kv[0])))
    write_json_atomic(
        ASSETS_DIR / "data" / "pokedex_pmdo.json",
        {
            "source": "pmdo",
            "repository": "audinowho/DumpAsset",
            "generated_at": utc_now_iso(),
            "filter": {
                "all_gens": pmdo_all_gens,
                "min_dex_id_exclusive": None if (pmdo_all_gens or pmdo_dex_ids is not None) else 493,
                "dex_ids": pmdo_dex_ids,
            },
            "count": len(pokedex_sorted),
            "entries": pokedex_sorted,
        },
    )
    print(
        f"  Module 3 complete: {len(moves_sorted)} PMDO moves, {len(pokedex_sorted)} PMDO Pokémon."
    )
    return tree_data


# =============================================================================
# Module 3B: PMDO Visual & Audio Assets (VFX .dir, Tilesets .tile, SFX .ogg)
# =============================================================================


def _get_pmdo_tree(
    http: CachedHttpClient, tree_data: dict[str, Any] | None
) -> tuple[dict[str, Any], list[str]]:
    if tree_data is None:
        tree_data = http.get_json(PMDO_TREE_URL, Path("pmdo") / "tree.json")
    paths = [
        item["path"]
        for item in tree_data.get("tree", [])
        if item.get("type") == "blob"
    ]
    return tree_data, paths


def _process_pmdo_vfx_file(
    rel_path: str, http: CachedHttpClient, out_dir: Path, force: bool
) -> tuple[str, dict[str, Any] | None, str | None]:
    stem = Path(rel_path).stem
    try:
        raw = http.get_bytes(f"{PMDO_RAW_BASE}/{quote(rel_path)}", Path("pmdo") / rel_path)
        if len(raw) < 24:
            return stem, None, "File too short"
        png_len = struct.unpack("<Q", raw[:8])[0]
        png_end = 8 + png_len
        if png_end > len(raw):
            return stem, None, "Truncated PNG payload"
        png_bytes = raw[8:png_end]
        sheet_w, sheet_h = read_png_ihdr_dimensions(png_bytes)

        tail = raw[png_end:]
        if len(tail) >= 16:
            frame_w, frame_h, dir_type, frame_count = struct.unpack("<4i", tail[:16])
        else:
            frame_w, frame_h, dir_type, frame_count = sheet_w, sheet_h, 0, 1

        if frame_w <= 0:
            frame_w = sheet_w
        if frame_h <= 0:
            frame_h = sheet_h
        if frame_count <= 0:
            frame_count = max(1, sheet_w // frame_w)
        directions = max(1, sheet_h // frame_h)

        dest = out_dir / f"{stem}.png"
        if force or not dest.is_file() or dest.stat().st_size != len(png_bytes):
            dest.write_bytes(png_bytes)

        return (
            stem,
            {
                "name": stem,
                "sheet": f"vfx/pmdo/{stem}.png",
                "frame_width": int(frame_w),
                "frame_height": int(frame_h),
                "frame_count": int(frame_count),
                "directions": int(directions),
                "dir_type": int(dir_type),
                "sheet_width": int(sheet_w),
                "sheet_height": int(sheet_h),
            },
            None,
        )
    except Exception as exc:
        return stem, None, str(exc)


def _process_pmdo_beam_file(
    rel_path: str, http: CachedHttpClient, out_dir: Path, force: bool, image_cls: Any
) -> tuple[str, dict[str, Any] | None, str | None]:
    stem = Path(rel_path).stem
    try:
        raw = http.get_bytes(f"{PMDO_RAW_BASE}/{quote(rel_path)}", Path("pmdo") / rel_path)
        if len(raw) < 16:
            return stem, None, "File too short"
        png_len = struct.unpack("<Q", raw[:8])[0]
        png_end = 8 + png_len
        if png_end > len(raw):
            return stem, None, "Truncated PNG payload"
        png_bytes = raw[8:png_end]
        sheet_w, sheet_h = read_png_ihdr_dimensions(png_bytes)

        tail = raw[png_end:]
        rects: list[tuple[int, int, int, int]] = []
        if len(tail) >= 4:
            rect_count = struct.unpack("<i", tail[:4])[0]
            max_possible = (len(tail) - 4) // 16
            if 0 < rect_count <= max_possible:
                for i in range(rect_count):
                    rx, ry, rw, rh = struct.unpack("<4i", tail[4 + i * 16 : 20 + i * 16])
                    if rw > 0 and rh > 0:
                        rects.append((rx, ry, rw, rh))

        dest = out_dir / f"{stem}.png"
        if rects and image_cls is not None:
            groups: dict[tuple[int, int], list[tuple[int, int, int, int]]] = {}
            for r in rects:
                groups.setdefault((r[2], r[3]), []).append(r)
            best_size, best_group = max(groups.items(), key=lambda kv: kv[0][0] * kv[0][1])
            frame_w, frame_h = best_size
            src_img = image_cls.open(io.BytesIO(png_bytes)).convert("RGBA")
            strip_w = frame_w * len(best_group)
            strip_h = frame_h
            strip = image_cls.new("RGBA", (strip_w, strip_h), (0, 0, 0, 0))
            for idx, (rx, ry, rw, rh) in enumerate(best_group):
                crop = src_img.crop((rx, ry, rx + rw, ry + rh))
                strip.paste(crop, (idx * frame_w, 0))
            strip.save(dest, format="PNG")
            frame_count = len(best_group)
            out_w, out_h = strip_w, strip_h
        else:
            if force or not dest.is_file() or dest.stat().st_size != len(png_bytes):
                dest.write_bytes(png_bytes)
            frame_w, frame_h, frame_count = sheet_w, sheet_h, 1
            out_w, out_h = sheet_w, sheet_h

        return (
            stem,
            {
                "name": stem,
                "sheet": f"vfx/pmdo/{stem}.png",
                "frame_width": int(frame_w),
                "frame_height": int(frame_h),
                "frame_count": int(frame_count),
                "directions": 1,
                "dir_type": 0,
                "sheet_width": int(out_w),
                "sheet_height": int(out_h),
            },
            None,
        )
    except Exception as exc:
        return stem, None, str(exc)


def extract_pmdo_vfx(
    http: CachedHttpClient,
    tree_data: dict[str, Any] | None,
    max_items: int | None,
    workers: int,
    force: bool,
) -> dict[str, Any]:
    print("\n[PMDO Assets] Extracting VFX (Content/Particle/*.dir + Content/Beam/*.beam)")
    tree_data, all_paths = _get_pmdo_tree(http, tree_data)
    dir_paths = sorted(
        p for p in all_paths if p.startswith("Content/Particle/") and p.endswith(".dir")
    )
    beam_paths = sorted(
        p for p in all_paths if p.startswith("Content/Beam/") and p.endswith(".beam")
    )
    if max_items is not None and max_items >= 0:
        dir_paths = dir_paths[:max_items]
        beam_paths = beam_paths[:max_items]

    try:
        from PIL import Image  # noqa: WPS433
    except ImportError:
        Image = None  # type: ignore

    out_dir = ASSETS_DIR / "vfx" / "pmdo"
    out_dir.mkdir(parents=True, exist_ok=True)
    effects: dict[str, Any] = {}
    errors: list[tuple[str, str]] = []

    with ThreadPoolExecutor(max_workers=workers) as pool:
        futures = [
            pool.submit(_process_pmdo_vfx_file, dp, http, out_dir, force) for dp in dir_paths
        ] + [
            pool.submit(_process_pmdo_beam_file, bp, http, out_dir, force, Image) for bp in beam_paths
        ]
        with ProgressBar(len(futures), desc="PMDO VFX", unit="fx") as bar:
            for fut in as_completed(futures):
                bar.update(1)
                stem, entry, err = fut.result()
                if entry is not None:
                    effects[stem] = entry
                elif err:
                    errors.append((stem, err))

    effects_sorted = dict(sorted(effects.items()))
    write_json_atomic(
        ASSETS_DIR / "vfx" / "vfx_pmdo_index.json",
        {
            "source": "pmdo",
            "repository": "audinowho/DumpAsset",
            "generated_at": utc_now_iso(),
            "count": len(effects_sorted),
            "effects": effects_sorted,
        },
    )
    if errors:
        print(f"  Warnings ({len(errors)} VFX skipped): {errors[:5]}")
    print(f"  PMDO VFX complete: {len(effects_sorted)}/{len(dir_paths) + len(beam_paths)} effects.")
    return tree_data


def _process_pmdo_tileset_file(
    rel_path: str, http: CachedHttpClient, out_dir: Path, force: bool, image_cls: Any
) -> tuple[str, dict[str, Any] | None, str | None]:
    stem = Path(rel_path).stem
    try:
        raw = http.get_bytes(f"{PMDO_RAW_BASE}/{quote(rel_path)}", Path("pmdo") / rel_path)
        if len(raw) < 8:
            return stem, None, "File too short"
        tile_size, tile_count = struct.unpack("<2i", raw[:8])
        if tile_size <= 0 or tile_count <= 0:
            return stem, None, f"Invalid header tile_size={tile_size}, tile_count={tile_count}"
        table_end = 8 + tile_count * 16
        if table_end > len(raw):
            return stem, None, "Truncated tile lookup table"

        entries = [
            struct.unpack("<iiq", raw[8 + i * 16 : 8 + (i + 1) * 16])
            for i in range(tile_count)
        ]
        max_x = max(e[0] for e in entries)
        max_y = max(e[1] for e in entries)
        cols = max_x + 1
        rows = max_y + 1
        width = cols * tile_size
        height = rows * tile_size

        canvas = image_cls.new("RGBA", (width, height), (0, 0, 0, 0))
        valid_tiles = 0
        for x, y, off in entries:
            if off < 0 or off + 8 > len(raw):
                continue
            plen = struct.unpack("<Q", raw[off : off + 8])[0]
            png_bytes = raw[off + 8 : off + 8 + plen]
            if len(png_bytes) != plen or png_bytes[:8] != b"\x89PNG\r\n\x1a\n":
                continue
            tile_img = image_cls.open(io.BytesIO(png_bytes)).convert("RGBA")
            canvas.paste(tile_img, (x * tile_size, y * tile_size))
            valid_tiles += 1

        if valid_tiles == 0:
            return stem, None, "No valid tiles decoded"

        dest = out_dir / f"{stem}.png"
        if force or not dest.is_file():
            canvas.save(dest, format="PNG")

        return (
            stem,
            {
                "name": stem,
                "image": f"tilesets/pmdo/{stem}.png",
                "tile_size": int(tile_size),
                "tile_count": int(valid_tiles),
                "columns": int(cols),
                "rows": int(rows),
                "width": int(width),
                "height": int(height),
            },
            None,
        )
    except Exception as exc:
        return stem, None, str(exc)


def extract_pmdo_tilesets(
    http: CachedHttpClient,
    tree_data: dict[str, Any] | None,
    max_items: int | None,
    tileset_filter: set[str] | None,
    workers: int,
    force: bool,
) -> dict[str, Any]:
    print("\n[PMDO Assets] Extracting Tilesets (Content/Tile/*.tile)")
    tree_data, all_paths = _get_pmdo_tree(http, tree_data)
    try:
        from PIL import Image  # noqa: WPS433
    except ImportError as exc:
        print(f"  Skipped PMDO Tilesets: Pillow is required ({exc}). Install with: pip install pillow")
        return tree_data

    tile_paths = sorted(
        p for p in all_paths if p.startswith("Content/Tile/") and p.endswith(".tile")
    )
    if tileset_filter is not None:
        tile_paths = [
            p for p in tile_paths if Path(p).stem.lower() in tileset_filter
        ]
    if max_items is not None and max_items >= 0:
        tile_paths = tile_paths[:max_items]

    out_dir = ASSETS_DIR / "tilesets" / "pmdo"
    out_dir.mkdir(parents=True, exist_ok=True)
    tilesets: dict[str, Any] = {}
    errors: list[tuple[str, str]] = []

    with ThreadPoolExecutor(max_workers=workers) as pool:
        futures = [
            pool.submit(_process_pmdo_tileset_file, tp, http, out_dir, force, Image)
            for tp in tile_paths
        ]
        with ProgressBar(len(futures), desc="PMDO Tilesets", unit="set") as bar:
            for fut in as_completed(futures):
                bar.update(1)
                stem, entry, err = fut.result()
                if entry is not None:
                    tilesets[stem] = entry
                elif err:
                    errors.append((stem, err))

    tilesets_sorted = dict(sorted(tilesets.items()))
    write_json_atomic(
        ASSETS_DIR / "tilesets" / "tilesets_pmdo_index.json",
        {
            "source": "pmdo",
            "repository": "audinowho/DumpAsset",
            "generated_at": utc_now_iso(),
            "count": len(tilesets_sorted),
            "tilesets": tilesets_sorted,
        },
    )
    if errors:
        print(f"  Warnings ({len(errors)} tilesets skipped): {errors[:5]}")
    print(f"  PMDO Tilesets complete: {len(tilesets_sorted)}/{len(tile_paths)} tilesets.")
    return tree_data


def _process_pmdo_sfx_file(
    rel_path: str, http: CachedHttpClient, out_dir: Path, force: bool
) -> tuple[str, dict[str, Any] | None, str | None]:
    stem = Path(rel_path).stem
    try:
        ogg_bytes = http.get_bytes(f"{PMDO_RAW_BASE}/{quote(rel_path)}", Path("pmdo") / rel_path)
        if not ogg_bytes.startswith(b"OggS"):
            return stem, None, "Invalid OggS header"
        dest = out_dir / f"{stem}.ogg"
        if force or not dest.is_file() or dest.stat().st_size != len(ogg_bytes):
            dest.write_bytes(ogg_bytes)
        return (
            stem,
            {
                "name": stem,
                "file": f"sfx/battle/{stem}.ogg",
                "size_bytes": len(ogg_bytes),
            },
            None,
        )
    except Exception as exc:
        return stem, None, str(exc)


def extract_pmdo_sfx(
    http: CachedHttpClient,
    tree_data: dict[str, Any] | None,
    max_items: int | None,
    workers: int,
    force: bool,
) -> dict[str, Any]:
    print("\n[PMDO Assets] Extracting Battle SFX (Content/Sound/Battle/*.ogg)")
    tree_data, all_paths = _get_pmdo_tree(http, tree_data)
    sfx_paths = sorted(
        p for p in all_paths if p.startswith("Content/Sound/Battle/") and p.endswith(".ogg")
    )
    if max_items is not None and max_items >= 0:
        sfx_paths = sfx_paths[:max_items]

    out_dir = ASSETS_DIR / "sfx" / "battle"
    out_dir.mkdir(parents=True, exist_ok=True)
    sounds: dict[str, Any] = {}
    errors: list[tuple[str, str]] = []

    with ThreadPoolExecutor(max_workers=workers) as pool:
        futures = [
            pool.submit(_process_pmdo_sfx_file, sp, http, out_dir, force) for sp in sfx_paths
        ]
        with ProgressBar(len(futures), desc="PMDO SFX", unit="sfx") as bar:
            for fut in as_completed(futures):
                bar.update(1)
                stem, entry, err = fut.result()
                if entry is not None:
                    sounds[stem] = entry
                elif err:
                    errors.append((stem, err))

    sounds_sorted = dict(sorted(sounds.items()))
    write_json_atomic(
        ASSETS_DIR / "sfx" / "sfx_pmdo_index.json",
        {
            "source": "pmdo",
            "repository": "audinowho/DumpAsset",
            "generated_at": utc_now_iso(),
            "count": len(sounds_sorted),
            "sounds": sounds_sorted,
        },
    )
    if errors:
        print(f"  Warnings ({len(errors)} SFX skipped): {errors[:5]}")
    print(f"  PMDO SFX complete: {len(sounds_sorted)}/{len(sfx_paths)} sounds.")
    return tree_data


# =============================================================================
# CLI Entrypoint
# =============================================================================


def build_arg_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Mystery Dungeon Asset & Data Extraction Pipeline (SkyTemple + SpriteCollab + PMDO)."
    )
    parser.add_argument("--rom", type=str, default=None, help="Path to Explorers of Sky .nds ROM")
    parser.add_argument(
        "--dex",
        type=str,
        default=None,
        help="Dex IDs for SpriteCollab (e.g. '1,4,6,7,19,25', '1-151', or 'all').",
    )
    parser.add_argument(
        "--only",
        type=str,
        default=None,
        help="Comma-separated modules: skytemple,sprites,pmdo,pmdo_vfx,pmdo_tilesets,pmdo_sfx,pmdo_assets",
    )
    parser.add_argument(
        "--no-forms",
        action="store_true",
        help="Skip canonical alternate forms (Mega, Alola, Female, etc.) in SpriteCollab.",
    )
    parser.add_argument(
        "--pmdo",
        action="store_true",
        help="Enable Module 3 (PMDO Gen 5-9 expansion from audinowho/DumpAsset).",
    )
    parser.add_argument(
        "--pmdo-all-gens",
        action="store_true",
        help="Include Gen 1-4 entries in PMDO output instead of filtering move_id > 467 / dex_id > 493.",
    )
    parser.add_argument(
        "--pmdo-dex",
        type=str,
        default=None,
        help="Specific Dex IDs to extract in PMDO module (e.g. '658,887').",
    )
    parser.add_argument(
        "--pmdo-max-skills",
        type=int,
        default=None,
        help="Limit number of PMDO skill JSON files downloaded/processed.",
    )
    parser.add_argument(
        "--pmdo-max-dex",
        type=int,
        default=None,
        help="Upper inclusive Dex ID cap for PMDO monsters (e.g. 649 for Gen 1-5).",
    )
    parser.add_argument(
        "--pmdo-max-move-id",
        type=int,
        default=None,
        help="Upper inclusive move_id cap for PMDO skills (e.g. 559 for Gen 1-5).",
    )
    parser.add_argument(
        "--pmdo-released-only",
        action="store_true",
        help="Only include skills where Released is true in PMDO.",
    )
    parser.add_argument(
        "--pmdo-vfx",
        action="store_true",
        help="Extract PMDO Content/Particle/*.dir VFX spritesheets + vfx_pmdo_index.json.",
    )
    parser.add_argument(
        "--pmdo-tilesets",
        action="store_true",
        help="Extract PMDO Content/Tile/*.tile dungeon tilesets + tilesets_pmdo_index.json.",
    )
    parser.add_argument(
        "--pmdo-sfx",
        action="store_true",
        help="Extract PMDO Content/Sound/Battle/*.ogg battle SFX + sfx_pmdo_index.json.",
    )
    parser.add_argument(
        "--pmdo-assets",
        action="store_true",
        help="Shorthand enabling --pmdo-vfx, --pmdo-tilesets, and --pmdo-sfx.",
    )
    parser.add_argument(
        "--pmdo-max-vfx",
        type=int,
        default=None,
        help="Limit number of PMDO .dir VFX files downloaded/processed.",
    )
    parser.add_argument(
        "--pmdo-max-tilesets",
        type=int,
        default=None,
        help="Limit number of PMDO .tile tileset files downloaded/processed.",
    )
    parser.add_argument(
        "--pmdo-max-sfx",
        type=int,
        default=None,
        help="Limit number of PMDO .ogg battle SFX files downloaded/processed.",
    )
    parser.add_argument(
        "--pmdo-tileset-filter",
        type=str,
        default=None,
        help="Comma-separated PMDO tileset names to extract (e.g. 'BeachCave,AppleWoods').",
    )
    parser.add_argument(
        "--force",
        action="store_true",
        help="Bypass local cache and re-download / regenerate assets.",
    )
    parser.add_argument(
        "--workers",
        type=int,
        default=DEFAULT_WORKERS,
        help=f"ThreadPoolExecutor worker count (default: {DEFAULT_WORKERS}).",
    )
    return parser


def main(argv: list[str] | None = None) -> int:
    parser = build_arg_parser()
    args = parser.parse_args(argv)

    rom_path = args.rom if args.rom is not None else NDS_ROM_PATH
    dex_ids = (
        parse_dex_spec(args.dex)
        if args.dex is not None
        else (list(TARGET_DEX_IDS) if TARGET_DEX_IDS is not None else None)
    )
    include_forms = INCLUDE_FORMS and (not args.no_forms)
    enable_pmdo = ENABLE_PMDO or args.pmdo or bool(args.pmdo_dex) or args.pmdo_all_gens
    pmdo_all_gens = PMDO_ALL_GENS or args.pmdo_all_gens
    pmdo_dex = parse_dex_spec(args.pmdo_dex) if args.pmdo_dex is not None else PMDO_DEX_IDS
    pmdo_max_skills = args.pmdo_max_skills if args.pmdo_max_skills is not None else PMDO_MAX_SKILLS
    enable_pmdo_vfx = ENABLE_PMDO_VFX or args.pmdo_vfx or args.pmdo_assets
    enable_pmdo_tilesets = ENABLE_PMDO_TILESETS or args.pmdo_tilesets or args.pmdo_assets
    enable_pmdo_sfx = ENABLE_PMDO_SFX or args.pmdo_sfx or args.pmdo_assets
    pmdo_max_vfx = args.pmdo_max_vfx if args.pmdo_max_vfx is not None else PMDO_MAX_VFX
    pmdo_max_tilesets = (
        args.pmdo_max_tilesets if args.pmdo_max_tilesets is not None else PMDO_MAX_TILESETS
    )
    pmdo_max_sfx = args.pmdo_max_sfx if args.pmdo_max_sfx is not None else PMDO_MAX_SFX
    tileset_filter = (
        {s.strip().lower() for s in args.pmdo_tileset_filter.split(",") if s.strip()}
        if args.pmdo_tileset_filter
        else None
    )
    force = FORCE_REFRESH or args.force
    workers = max(1, int(args.workers))

    valid_only = {
        "skytemple",
        "sprites",
        "pmdo",
        "pmdo_vfx",
        "pmdo_tilesets",
        "pmdo_sfx",
        "pmdo_assets",
    }
    if args.only:
        enabled_modules = {m.strip().lower() for m in args.only.split(",") if m.strip()}
        invalid = enabled_modules - valid_only
        if invalid:
            parser.error(f"Unknown module(s) in --only: {', '.join(sorted(invalid))}")
        if "pmdo_assets" in enabled_modules:
            enabled_modules.discard("pmdo_assets")
            enabled_modules.update({"pmdo_vfx", "pmdo_tilesets", "pmdo_sfx"})
    else:
        enabled_modules = {"skytemple", "sprites"}
        if enable_pmdo:
            enabled_modules.add("pmdo")
        if enable_pmdo_vfx:
            enabled_modules.add("pmdo_vfx")
        if enable_pmdo_tilesets:
            enabled_modules.add("pmdo_tilesets")
        if enable_pmdo_sfx:
            enabled_modules.add("pmdo_sfx")

    started = time.perf_counter()
    http = CachedHttpClient(cache_dir=CACHE_DIR, force=force)
    tracker: dict[str, Any] | None = None
    tree_data: dict[str, Any] | None = None

    print("=== Mystery Dungeon Asset & Data Extraction Pipeline ===")
    print(f"Output directory : {ASSETS_DIR}")
    print(f"Cache directory  : {CACHE_DIR} (force={force})")
    print(f"Enabled modules  : {', '.join(sorted(enabled_modules))}")

    if "skytemple" in enabled_modules:
        extract_skytemple_module(rom_path)

    if "sprites" in enabled_modules:
        tracker = extract_sprites_module(
            http=http,
            target_dex_ids=dex_ids,
            include_forms=include_forms,
            workers=workers,
            force=force,
        )

    if "pmdo" in enabled_modules:
        tree_data = extract_pmdo_module(
            http=http,
            tracker=tracker,
            pmdo_all_gens=pmdo_all_gens,
            pmdo_dex_ids=pmdo_dex,
            pmdo_max_skills=pmdo_max_skills,
            workers=workers,
            tree_data=tree_data,
            pmdo_max_dex=args.pmdo_max_dex,
            pmdo_max_move_id=args.pmdo_max_move_id,
            pmdo_released_only=args.pmdo_released_only,
        )

    if "pmdo_vfx" in enabled_modules:
        tree_data = extract_pmdo_vfx(
            http=http,
            tree_data=tree_data,
            max_items=pmdo_max_vfx,
            workers=workers,
            force=force,
        )

    if "pmdo_tilesets" in enabled_modules:
        tree_data = extract_pmdo_tilesets(
            http=http,
            tree_data=tree_data,
            max_items=pmdo_max_tilesets,
            tileset_filter=tileset_filter,
            workers=workers,
            force=force,
        )

    if "pmdo_sfx" in enabled_modules:
        tree_data = extract_pmdo_sfx(
            http=http,
            tree_data=tree_data,
            max_items=pmdo_max_sfx,
            workers=workers,
            force=force,
        )

    elapsed = time.perf_counter() - started
    print(
        f"\n=== Done in {elapsed:.2f}s | Cache hits: {http.cache_hits} | "
        f"Network downloads: {http.network_downloads} ({http.bytes_downloaded / 1024:.1f} KiB) ==="
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
