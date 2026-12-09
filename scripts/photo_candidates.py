#!/usr/bin/env python3
"""For each flagged place, fetch several real photo candidates from multiple
sources (not just one heuristic's top pick) so a human can actually judge
subject match, composition, and quality instead of trusting automation alone.

Sources: Wikimedia Commons (coordinate geosearch + text search) and Openverse
(aggregates Flickr, Europeana, and other CC-licensed collections beyond
Commons) — using two independent sources catches cases where Commons simply
has nothing good near a place but the wider web does.

Usage: python3 scripts/photo_candidates.py <ids.json> > scripts/photo_candidates_data.json
"""
import json
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

ROOT_KB = "src/data/kb/destinations.json"
UA = {"User-Agent": "offbeat-photo-review/1.0 (internal review tool)"}

# Minimum native width to accept — below this, images read as soft/pixelated
# once displayed as a full-bleed hero card on modern (retina) screens.
MIN_WIDTH = 1200

NOT_A_PHOTO = re.compile(
    r"(\bISS\d|\bSTS-?\d|astronaut|\bsentinel-?\d|landsat|from[ _]space|satellite[ _]image|orbital)"
    r"|\b(flag|coat[ _]of[ _]arms|wappen|escudo|blason|blazon|bandera|map|karte|mapa|locator|location|"
    r"seal|logo|icon|diagram|plan|chart|scheme|gpx|svg|panorama_of_flags|emblem|insignia|crest|"
    r"menu|receipt|ticket|brochure|poster|signage|sign[_ ]?board)\b",
    re.IGNORECASE,
)


def fetch_json(url, timeout=15, retries=6):
    req = urllib.request.Request(url, headers=UA)
    for attempt in range(retries):
        try:
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                return json.load(resp)
        except urllib.error.HTTPError as e:
            if e.code == 429 and attempt < retries - 1:
                time.sleep(min(float(e.headers.get("Retry-After", 0)) or (2 ** attempt), 30))
                continue
            raise
        except (urllib.error.URLError, TimeoutError):
            if attempt < retries - 1:
                time.sleep(2 ** attempt)
                continue
            raise
    raise RuntimeError("unreachable")


def clean_title(name):
    # Strip route-style sub-descriptions after a colon or "via"/"to" joins so
    # the text search targets the actual place, not a specific stage name.
    name = re.split(r":\s|\bvia\b|\bto\b(?=\s[A-ZÀ-ÿ])", name)[0]
    name = re.sub(r"\s*&\s*.*$", "", name)  # "X & Y" -> X (search the primary landmark)
    name = re.sub(r",.*$", "", name)  # "X, City" -> X
    return name.strip()


def score_and_filter(pages, source="commons"):
    scored = []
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
        if width < MIN_WIDTH:
            continue
        landscape = width >= height
        score = (2 if landscape else 0) + min(width, 4000) / 1000 + max(0, 20 - index) * 0.3
        scored.append({
            "score": score,
            "src": info.get("thumburl") or info.get("url"),
            "page": f"https://commons.wikimedia.org/wiki/{urllib.parse.quote(title.replace(' ', '_'))}",
            "title": title.replace("File:", ""),
            "source": source,
        })
    scored.sort(key=lambda x: -x["score"])
    return scored


def commons_geosearch(lat, lon, limit=40):
    qs = urllib.parse.urlencode({
        "action": "query", "format": "json", "origin": "*",
        "generator": "geosearch", "ggscoord": f"{lat}|{lon}",
        "ggsradius": "10000", "ggslimit": str(limit), "ggsnamespace": "6",
        "prop": "imageinfo", "iiprop": "url|size|mime", "iiurlwidth": "1600",
    })
    data = fetch_json(f"https://commons.wikimedia.org/w/api.php?{qs}")
    pages = list((data.get("query") or {}).get("pages", {}).values())
    return score_and_filter(pages, source="commons")


def commons_textsearch(query, limit=20):
    qs = urllib.parse.urlencode({
        "action": "query", "format": "json", "origin": "*",
        "generator": "search", "gsrsearch": query, "gsrnamespace": "6", "gsrlimit": str(limit),
        "prop": "imageinfo", "iiprop": "url|size|mime", "iiurlwidth": "1600",
    })
    data = fetch_json(f"https://commons.wikimedia.org/w/api.php?{qs}")
    pages = list((data.get("query") or {}).get("pages", {}).values())
    return score_and_filter(pages, source="commons")


def openverse_search(query, limit=20):
    qs = urllib.parse.urlencode({
        "q": query, "license_type": "commercial,modification",
        "page_size": str(limit), "mature": "false",
    })
    data = fetch_json(f"https://api.openverse.org/v1/images/?{qs}")
    scored = []
    for index, r in enumerate(data.get("results", [])):
        title = r.get("title") or ""
        if NOT_A_PHOTO.search(title):
            continue
        width, height = r.get("width") or 0, r.get("height") or 0
        if width < MIN_WIDTH:
            continue
        url = r.get("url")
        if not url:
            continue
        landscape = width >= height
        score = (2 if landscape else 0) + min(width, 4000) / 1000 + max(0, 20 - index) * 0.3
        scored.append({
            "score": score,
            "src": url,
            "page": r.get("foreign_landing_url") or url,
            "title": title or r.get("id", "untitled"),
            "source": r.get("source") or "openverse",
        })
    scored.sort(key=lambda x: -x["score"])
    return scored


def main():
    ids_path = sys.argv[1]
    with open(ids_path, encoding="utf-8") as f:
        wanted_ids = set(json.load(f))
    with open(ROOT_KB, encoding="utf-8") as f:
        kb = json.load(f)
    places = [p for p in kb["places"] if p["id"] in wanted_ids]

    results = []
    for i, place in enumerate(places, start=1):
        lat, lon = place["coords"]["lat"], place["coords"]["lon"]
        clean = clean_title(place["name"])
        candidates = []
        seen = set()

        def add(items, take):
            for c in items[:take]:
                key = c["title"].lower()
                if key in seen:
                    continue
                seen.add(key)
                candidates.append(c)

        try:
            add(commons_geosearch(lat, lon), 6)
        except Exception as e:
            print(f"  commons geosearch failed for {place['name']}: {e}", file=sys.stderr)
        time.sleep(0.3)

        try:
            add(commons_textsearch(clean), 5)
        except Exception as e:
            print(f"  commons textsearch failed for {place['name']}: {e}", file=sys.stderr)
        time.sleep(0.3)

        try:
            add(openverse_search(f"{clean} {place['country']}"), 6)
        except Exception as e:
            print(f"  openverse search failed for {place['name']}: {e}", file=sys.stderr)
        time.sleep(0.3)

        candidates.sort(key=lambda x: -x["score"])
        candidates = candidates[:10]

        results.append({
            "id": place["id"],
            "name": place["name"],
            "country": place["country"],
            "candidates": candidates,
        })
        print(f"[{i}/{len(places)}] {place['name']}: {len(candidates)} candidates", file=sys.stderr)

    print(json.dumps(results, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
