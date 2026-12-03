#!/usr/bin/env python3
"""Split multi-panel region/city/cave sprite sheets into individual, cleanly trimmed
sub-map PNGs under `public/assets/region_sources/panels/` and register them in
`public/assets/firered_sources/index.json`.

Original source PNGs are preserved untouched on disk. Single-panel maps are left as-is.
"""

from __future__ import annotations

from collections import deque
import json
from pathlib import Path
from PIL import Image

PROJECT_ROOT = Path(__file__).resolve().parent.parent
ASSETS_DIR = PROJECT_ROOT / "public" / "assets"
PANELS_ROOT = ASSETS_DIR / "region_sources" / "panels"
INDEX_PATH = ASSETS_DIR / "firered_sources" / "index.json"


def is_bg_pixel(r: int, g: int, b: int, a: int) -> bool:
    return a < 32 or (r >= 248 and g >= 248 and b >= 248)


def find_sub_panels(im: Image.Image) -> list[tuple[int, int, int, int]]:
    """Find distinct rectangular map panels separated by white/transparent void."""
    w, h = im.size
    px = im.load()

    bw, bh = (w + 3) // 4, (h + 3) // 4
    grid = [[False] * bw for _ in range(bh)]
    for by in range(bh):
        y0 = by * 4
        for bx in range(bw):
            x0 = bx * 4
            hits = 0
            for dy in (0, 2):
                for dx in (0, 2):
                    if not is_bg_pixel(*px[min(w - 1, x0 + dx), min(h - 1, y0 + dy)]):
                        hits += 1
            if hits >= 2:
                grid[by][bx] = True

    vis = [[False] * bw for _ in range(bh)]
    raw_boxes: list[tuple[int, int, int, int]] = []
    for by in range(bh):
        for bx in range(bw):
            if grid[by][bx] and not vis[by][bx]:
                q = deque([(bx, by)])
                vis[by][bx] = True
                x0 = x1 = bx
                y0 = y1 = by
                area = 0
                while q:
                    cx, cy = q.popleft()
                    area += 1
                    if cx < x0:
                        x0 = cx
                    if cx > x1:
                        x1 = cx
                    if cy < y0:
                        y0 = cy
                    if cy > y1:
                        y1 = cy
                    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                        nx, ny = cx + dx, cy + dy
                        if 0 <= nx < bw and 0 <= ny < bh and not vis[ny][nx] and grid[ny][nx]:
                            vis[ny][nx] = True
                            q.append((nx, ny))
                if (x1 - x0 + 1) * 4 >= 160 and (y1 - y0 + 1) * 4 >= 128 and area >= 150:
                    raw_boxes.append((x0 * 4, y0 * 4, min(w, (x1 + 1) * 4), min(h, (y1 + 1) * 4)))

    if len(raw_boxes) <= 1:
        return raw_boxes

    # Tight 1px trim + shear any top text label separated by a full 100% white/alpha row
    clean_boxes: list[tuple[int, int, int, int]] = []
    for bx0, by0, bx1, by1 in raw_boxes:
        x0 = max(0, bx0 - 4)
        y0 = max(0, by0 - 4)
        x1 = min(w, bx1 + 4)
        y1 = min(h, by1 + 4)

        def all_bg_row(yy: int) -> bool:
            return all(is_bg_pixel(*px[xx, yy]) for xx in range(x0, x1, 2))

        def all_bg_col(xx: int) -> bool:
            return all(is_bg_pixel(*px[xx, yy]) for yy in range(y0, y1, 2))

        while y0 < y1 and all_bg_row(y0):
            y0 += 1
        while y1 > y0 and all_bg_row(y1 - 1):
            y1 -= 1
        while x0 < x1 and all_bg_col(x0):
            x0 += 1
        while x1 > x0 and all_bg_col(x1 - 1):
            x1 -= 1

        # If a floating text label ("Poké Mart", "Gym", "(2F)") was bridged into top <=28px,
        # look for a 100% background separator row right below it and shear above it.
        scan_end = min(y1, y0 + 28)
        for yy in range(y0 + 2, scan_end):
            if all_bg_row(yy):
                ny = yy
                while ny < y1 and all_bg_row(ny):
                    ny += 1
                if ny < y1 - 80:
                    y0 = ny
                break

        if (x1 - x0) >= 160 and (y1 - y0) >= 128:
            clean_boxes.append((x0, y0, x1, y1))

    # Sort largest area first so Exterior/Principal is always Área 1
    clean_boxes.sort(key=lambda b: -((b[2] - b[0]) * (b[3] - b[1])))
    return clean_boxes


def main() -> None:
    data = json.loads(INDEX_PATH.read_text(encoding="utf-8"))
    sources = data.get("sources", [])

    # Reconstruct non-panel map base list (remove previously generated panel children if re-run)
    parent_map_entries = [
        s for s in sources if s.get("category") == "map" and not s.get("splitFrom")
    ]
    non_map_entries = [s for s in sources if s.get("category") != "map"]

    # Wait: if a parent was previously replaced by split children, restore from disk index?
    # Better: keep the original full-sheet map entries flagged `hidden` or store `parentEntry`?
    # Even simpler: only read existing map entries from `sources`; track `splitParent` so re-runs stay idempotent!
    new_map_entries: list[dict] = []
    split_sheets = 0
    total_panels = 0

    for entry in sources:
        if entry.get("category") != "map":
            continue
        if entry.get("splitFrom"):
            # Skip old split output if we also still have source, or wait: if parent was replaced, keep as-is!
            new_map_entries.append(entry)
            continue

        rel_file = entry.get("file", "")
        disk_path = ASSETS_DIR / rel_file
        if not disk_path.exists():
            new_map_entries.append(entry)
            continue

        try:
            with Image.open(disk_path) as raw_im:
                im = raw_im.convert("RGBA")
        except Exception:
            new_map_entries.append(entry)
            continue

        boxes = find_sub_panels(im)
        if len(boxes) <= 1:
            new_map_entries.append(entry)
            continue

        split_sheets += 1
        gen = int(entry.get("gen") or 1)
        ts = int(entry.get("tileSize") or (32 if gen == 1 else 16))
        out_dir = PANELS_ROOT / f"g{gen}"
        out_dir.mkdir(parents=True, exist_ok=True)

        for idx, box in enumerate(boxes, start=1):
            sub_im = im.crop(box)
            sub_id = f"{entry['id']}__p{idx}"
            sub_file = out_dir / f"{sub_id}.png"
            sub_im.save(sub_file, format="PNG", optimize=True)
            role_tag = "Principal" if idx == 1 else f"Área {idx}"
            sub_entry = {
                "id": sub_id,
                "name": f"{entry['name']} — {role_tag}",
                "category": "map",
                "gen": gen,
                "version": entry.get("version", ""),
                "file": f"region_sources/panels/g{gen}/{sub_id}.png",
                "width": sub_im.width,
                "height": sub_im.height,
                "tileSize": ts,
                "splitFrom": entry["id"],
            }
            new_map_entries.append(sub_entry)
            total_panels += 1

    # Preserve non-map entries at top followed by map entries
    merged = non_map_entries + new_map_entries
    INDEX_PATH.write_text(
        json.dumps({"sources": merged}, indent=2, ensure_ascii=False) + "\n",
        encoding="utf-8",
    )
    print(
        f"Split {split_sheets} multi-panel map sheets into {total_panels} clean sub-maps. "
        f"Total map entries: {len(new_map_entries)} (total sources={len(merged)})."
    )


if __name__ == "__main__":
    main()
