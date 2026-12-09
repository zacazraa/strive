#!/usr/bin/env python3
"""Write the confirmed photo-review picks into knowledge-base.xlsx.

Reads scripts/photo_candidates_data.json (candidates per flagged place) and a
picks map (place name -> 1-based candidate index, or null to skip), then sets
Hero photo URL / Photo credit URL on the matching Destinations row and Hero
media status = Curated on the matching Category Evidence row(s).

Usage: python3 scripts/photo_apply_picks.py <picks.json>
"""
import json
import sys

from openpyxl import load_workbook

XLSX = "knowledge-base.xlsx"
CANDIDATE_FILES = [
    "scripts/photo_candidates_data.json",
    "scripts/photo_candidates_retry_data.json",
    "scripts/photo_candidates_data_2.json",
]


def main():
    picks_path = sys.argv[1]
    with open(picks_path, encoding="utf-8") as f:
        picks = json.load(f)
    candidates_by_name = {}
    for path in CANDIDATE_FILES:
        try:
            with open(path, encoding="utf-8") as f:
                candidates_by_name.update({d["name"]: d for d in json.load(f)})
        except FileNotFoundError:
            pass

    wb = load_workbook(XLSX)
    dest_ws = wb["Destinations"]
    dest_header = [c.value for c in dest_ws[3]]
    name_col = dest_header.index("Destination") + 1
    hero_col = dest_header.index("Hero photo URL") + 1
    credit_col = dest_header.index("Photo credit URL") + 1

    ev_ws = wb["Category Evidence"]
    ev_header = [c.value for c in ev_ws[3]]
    ev_name_col = ev_header.index("Destination") + 1
    ev_status_col = ev_header.index("Hero media status") + 1

    applied, skipped, missing = [], [], []

    for name, choice in picks.items():
        if choice is None:
            skipped.append(name)
            continue
        entry = candidates_by_name.get(name)
        if not entry:
            missing.append(name)
            continue
        candidate = entry["candidates"][choice - 1]

        row_found = False
        for row in dest_ws.iter_rows(min_row=4):
            if row[name_col - 1].value == name:
                row[hero_col - 1].value = candidate["src"]
                row[credit_col - 1].value = candidate["page"]
                row_found = True
                break
        if not row_found:
            missing.append(name)
            continue

        for row in ev_ws.iter_rows(min_row=4):
            if row[ev_name_col - 1].value == name:
                row[ev_status_col - 1].value = "Curated"

        applied.append(name)

    wb.save(XLSX)

    print(f"Applied: {len(applied)}")
    print(f"Skipped (no clear winner): {len(skipped)}")
    if missing:
        print(f"MISSING (not found in workbook or candidates): {missing}")


if __name__ == "__main__":
    main()
