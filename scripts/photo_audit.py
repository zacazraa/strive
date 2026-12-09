#!/usr/bin/env python3
"""Resolve the same photo every place would show live on the site (the
Commons -> Wikipedia -> satellite cascade from src/engine/placePhoto.ts,
ported here so it can run once for all 366 places instead of one at a time
in the browser) and write the results to scripts/photo_audit_data.json for
the review artifact to render.

Usage: python3 scripts/photo_audit.py
"""
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
KB_PATH = os.path.join(ROOT, "src", "data", "kb", "destinations.json")
OUT_PATH = os.path.join(ROOT, "scripts", "photo_audit_data.json")

NOT_A_PHOTO = re.compile(
    r"(\bISS\d|\bSTS-?\d|astronaut|\bsentinel-?\d|landsat|from[ _]space|satellite[ _]image|orbital)"
    r"|\b(flag|coat[ _]of[ _]arms|wappen|escudo|blason|blazon|bandera|map|karte|mapa|locator|location|"
    r"seal|logo|icon|diagram|plan|chart|scheme|gpx|svg|panorama_of_flags|emblem|insignia|crest)\b",
    re.IGNORECASE,
)

UA = {"User-Agent": "offbeat-photo-audit/1.0 (internal review tool)"}


def fetch_json(url, timeout=12, retries=5):
    req = urllib.request.Request(url, headers=UA)
    for attempt in range(retries):
        try:
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                return json.load(resp)
        except urllib.error.HTTPError as e:
            if e.code == 429 and attempt < retries - 1:
                wait = float(e.headers.get("Retry-After", 0)) or (2 ** attempt)
                time.sleep(min(wait, 30))
                continue
            raise
        except (urllib.error.URLError, TimeoutError):
            if attempt < retries - 1:
                time.sleep(2 ** attempt)
                continue
            raise
    raise RuntimeError("unreachable")


def commons_geo_photo(lat, lon):
    qs = urllib.parse.urlencode({
        "action": "query", "format": "json", "origin": "*",
        "generator": "geosearch", "ggscoord": f"{lat}|{lon}",
        "ggsradius": "10000", "ggslimit": "50", "ggsnamespace": "6",
        "prop": "imageinfo", "iiprop": "url|size|mime", "iiurlwidth": "800",
    })
    try:
        data = fetch_json(f"https://commons.wikimedia.org/w/api.php?{qs}")
    except Exception as e:
        print(f"  [commons_geo_photo failed after retries: {e}]", file=sys.stderr)
        return None
    pages = list((data.get("query") or {}).get("pages", {}).values())
    best, best_score = None, -1
    for index, page in enumerate(pages):
        info = (page.get("imageinfo") or [None])[0]
        if not info:
            continue
        if info.get("mime") not in ("image/jpeg", "image/png"):
            continue
        title = page.get("title", "")
        if NOT_A_PHOTO.search(title):
            continue
        width, height = info.get("width", 0), info.get("height", 0)
        if width < 600:
            continue
        landscape = width >= height
        score = (3 if landscape else 0) + min(width, 3000) / 1000 + max(0, 12 - index) * 0.4
        if width >= 2000:
            score += 1
        if score > best_score:
            best_score = score
            best = {
                "src": info.get("thumburl") or info.get("url"),
                "page": f"https://commons.wikimedia.org/wiki/{urllib.parse.quote(title.replace(' ', '_'))}",
                "credit": "Wikimedia Commons",
                "tier": "commons",
            }
    return best


def lead_photo(title):
    try:
        data = fetch_json(f"https://en.wikipedia.org/api/rest_v1/page/summary/{urllib.parse.quote(title)}")
    except Exception as e:
        print(f"  [lead_photo failed after retries: {e}]", file=sys.stderr)
        return None
    thumb = (data.get("thumbnail") or {}).get("source")
    page = (data.get("content_urls") or {}).get("desktop", {}).get("page")
    if not thumb or not page or NOT_A_PHOTO.search(thumb) or ".svg" in thumb.lower():
        return None
    return {"src": thumb, "page": page, "credit": "Wikipedia", "tier": "lead"}


def satellite_photo(lat, lon):
    d = 0.014
    bbox = f"{lon - d},{lat - d},{lon + d},{lat + d}"
    qs = urllib.parse.urlencode({
        "bbox": bbox, "bboxSR": "4326", "imageSR": "3857",
        "size": "800,520", "format": "jpg", "f": "image",
    })
    return {
        "src": f"https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/export?{qs}",
        "page": f"https://www.openstreetmap.org/#map=13/{lat}/{lon}",
        "credit": "Esri satellite",
        "tier": "satellite",
    }


def resolve(place):
    if place.get("heroPhotoUrl"):
        return {
            "src": place["heroPhotoUrl"],
            "page": place.get("photoCreditUrl") or place["heroPhotoUrl"],
            "credit": "Source supplied by STRIVE",
            "tier": "pinned",
        }
    lat, lon = place["coords"]["lat"], place["coords"]["lon"]
    result = commons_geo_photo(lat, lon)
    if result:
        return result
    result = lead_photo(place["name"])
    if result:
        return result
    return satellite_photo(lat, lon)


def main():
    with open(KB_PATH, encoding="utf-8") as f:
        kb = json.load(f)
    places = kb["places"]

    results = []
    total = len(places)
    for i, place in enumerate(places, start=1):
        photo = resolve(place)
        results.append({
            "id": place["id"],
            "name": place["name"],
            "country": place["country"],
            "matchPaths": place["matchPaths"],
            **photo,
        })
        print(f"[{i}/{total}] {photo['tier']:>9}  {place['name']}", file=sys.stderr)
        time.sleep(0.4)

    tier_rank = {"satellite": 0, "lead": 1, "commons": 2, "pinned": 3}
    results.sort(key=lambda r: (tier_rank.get(r["tier"], 9), r["name"]))

    with open(OUT_PATH, "w", encoding="utf-8") as f:
        json.dump(results, f, ensure_ascii=False, indent=1)

    from collections import Counter
    counts = Counter(r["tier"] for r in results)
    print("\nTier summary:", dict(counts), file=sys.stderr)
    print(f"Wrote {len(results)} entries to {OUT_PATH}", file=sys.stderr)


if __name__ == "__main__":
    main()
