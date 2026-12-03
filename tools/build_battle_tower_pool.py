#!/usr/bin/env python3
"""Generate sorted BST pool JSON for the Battle Tower from pokedex_pmdo.json."""
from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
POKEDEX_PATH = ROOT / "public" / "assets" / "data" / "pokedex_pmdo.json"
OUT_PATH = ROOT / "public" / "assets" / "data" / "battle_tower_pool.json"
MAX_DEX_ID = 649


def main() -> None:
    raw = json.loads(POKEDEX_PATH.read_text(encoding="utf-8"))
    entries = raw.get("entries", {}).values()

    pool: list[dict] = []
    for mon in entries:
        dex_id = int(mon.get("dex_id", 0))
        if dex_id <= 0 or dex_id > MAX_DEX_ID:
            continue
        if mon.get("released") is False:
            continue
        bs = mon.get("base_stats") or {}
        bst = int(
            bs.get("hp", 0)
            + bs.get("atk", 0)
            + bs.get("def", 0)
            + bs.get("spa", 0)
            + bs.get("spd", 0)
            + bs.get("spe", 0)
        )
        if bst <= 0:
            continue
        pool.append(
            {
                "dex_id": dex_id,
                "slug": mon["slug"],
                "bst": bst,
            }
        )

    pool.sort(key=lambda item: (item["bst"], item["dex_id"]))

    unique_bsts: list[int] = []
    bst_start_index: dict[str, int] = {}
    for idx, entry in enumerate(pool):
        bst = entry["bst"]
        key = str(bst)
        if key not in bst_start_index:
            bst_start_index[key] = idx
            unique_bsts.append(bst)

    payload = {
        "source": "pokedex_pmdo.json",
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "count": len(pool),
        "unique_bst_count": len(unique_bsts),
        "unique_bsts": unique_bsts,
        "bst_start_index": bst_start_index,
        "pool": pool,
    }
    OUT_PATH.write_text(json.dumps(payload, indent=2), encoding="utf-8")
    print(
        f"Wrote {len(pool)} Pokémon ({len(unique_bsts)} unique BSTs, min={unique_bsts[0]}, max={unique_bsts[-1]}) to {OUT_PATH.relative_to(ROOT)}"
    )


if __name__ == "__main__":
    main()
