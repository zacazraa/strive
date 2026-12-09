#!/usr/bin/env python3
"""Second-pass search for places whose first-round Commons search failed:
uses hand-picked search terms per place instead of the generic clean_title
heuristic, plus a wider geosearch radius. Reuses scoring from photo_candidates.py.

Usage: python3 scripts/photo_candidates_retry.py > scripts/photo_candidates_retry_data.json
"""
import json
import sys
import time

sys.path.insert(0, "scripts")
from photo_candidates import commons_geosearch, commons_textsearch, score_and_filter

ROOT_KB = "src/data/kb/destinations.json"

RETRY_QUERIES = {
    "Lake Sorapis from Passo Tre Croci": ["Lago di Sorapis", "Sorapis lake Dolomites"],
    "Suchá Belá via Kláštorisko": ["Suchá Belá roklina", "Slovenský raj gorge"],
    "Vourlia Beach, Proti Island": ["Proti island Messinia", "Πρώτη νησί Μεσσηνία"],
    "Playa Quesera, Curú": ["Curu Wildlife Refuge beach", "Refugio Curu Costa Rica"],
    "Kew Mae Pan Nature Trail": ["Kew Mae Pan boardwalk", "Doi Inthanon nature trail"],
    "Thonglor & Ekkamai, Bangkok": ["Thong Lo Bangkok street", "Ekkamai Bangkok"],
    "Long Street & Kloof Nights": ["Long Street Cape Town", "Kloof Street Cape Town"],
    "Camden Street, Dublin": ["Camden Street Dublin Ireland"],
    "Cours Julien, Marseille": ["Cours Julien Marseille place"],
    "Ruzafa, Valencia": ["Russafa Valencia barrio", "Ruzafa Valencia street"],
    "Södermalm Nights, Stockholm": ["Södermalm Stockholm street"],
    "Newtown & Enmore, Sydney": ["King Street Newtown Sydney", "Enmore Road Sydney"],
    "Tallinn Toompea & Lower Town": ["Toompea Tallinn view", "Tallinn old town rooftops"],
    "Wilderness, Garden Route": ["Wilderness Western Cape town", "Wilderness lagoon South Africa"],
    "Margaret River & Prevelly": ["Prevelly Western Australia", "Margaret River town Western Australia"],
    "Cosy Corner, Bay of Fires": ["Bay of Fires Tasmania", "Bay of Fires orange lichen rocks"],
    "Injidup Natural Spa": ["Injidup Western Australia", "Injidup beach"],
    "Arenal 1968 Lava Trails": ["Arenal volcano lava field", "Arenal volcano Costa Rica"],
}


def main():
    with open(ROOT_KB, encoding="utf-8") as f:
        kb = json.load(f)
    by_name = {p["name"]: p for p in kb["places"]}

    results = []
    for name, queries in RETRY_QUERIES.items():
        place = by_name.get(name)
        if not place:
            print(f"  not found in KB: {name}", file=sys.stderr)
            continue
        lat, lon = place["coords"]["lat"], place["coords"]["lon"]
        candidates = []
        seen = set()

        try:
            geo = commons_geosearch(lat, lon, limit=40)
        except Exception as e:
            print(f"  geosearch failed for {name}: {e}", file=sys.stderr)
            geo = []
        time.sleep(0.3)

        text_hits = []
        for q in queries:
            try:
                text_hits += commons_textsearch(q, limit=15)
            except Exception as e:
                print(f"  textsearch '{q}' failed for {name}: {e}", file=sys.stderr)
            time.sleep(0.3)

        for c in text_hits[:8] + geo[:6]:
            if c["title"] in seen:
                continue
            seen.add(c["title"])
            candidates.append(c)

        candidates.sort(key=lambda x: -x["score"])
        candidates = candidates[:8]

        results.append({
            "id": place["id"],
            "name": place["name"],
            "country": place["country"],
            "candidates": candidates,
        })
        print(f"{name}: {len(candidates)} candidates", file=sys.stderr)

    print(json.dumps(results, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
