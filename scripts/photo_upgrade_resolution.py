#!/usr/bin/env python3
"""Re-fetch a valid, larger (1600px) thumbnail URL via the Commons API for
every Hero photo URL still pointing at a 500px thumb. Direct URL string
substitution doesn't work — Commons only serves a fixed whitelist of widths
for direct thumb-path requests, so this must go through the API, which can
generate (and cache) any width on demand.
"""
import json
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

from openpyxl import load_workbook

UA = {"User-Agent": "offbeat-photo-review/1.0 (internal review tool)"}
PATTERN = re.compile(r"/wikipedia/commons/thumb/./../([^/]+)/\d+px-")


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


def real_thumburl(filename, width=1600):
    qs = urllib.parse.urlencode({
        "action": "query", "format": "json", "titles": f"File:{filename}",
        "prop": "imageinfo", "iiprop": "url|size", "iiurlwidth": str(width),
    })
    data = fetch_json(f"https://commons.wikimedia.org/w/api.php?{qs}")
    pages = list(data["query"]["pages"].values())
    info = pages[0].get("imageinfo")
    return info[0]["thumburl"] if info else None


def main():
    target_marker = sys.argv[1] if len(sys.argv) > 1 else "1600px-"
    wb = load_workbook("knowledge-base.xlsx")
    ws = wb["Destinations"]
    header = [c.value for c in ws[3]]
    name_col = header.index("Destination") + 1
    hero_col = header.index("Hero photo URL") + 1

    rows = [row for row in ws.iter_rows(min_row=4)
            if isinstance(row[hero_col - 1].value, str) and target_marker in row[hero_col - 1].value]

    fixed, failed = 0, []
    for i, row in enumerate(rows, start=1):
        cell = row[hero_col - 1]
        name = row[name_col - 1].value
        url = cell.value
        m = PATTERN.search(urllib.parse.unquote(url))
        if not m:
            failed.append(name)
            print(f"[{i}/{len(rows)}] NO MATCH  {name}", file=sys.stderr)
            continue
        filename = m.group(1)
        try:
            real = real_thumburl(filename)
            if real:
                cell.value = real
                fixed += 1
                print(f"[{i}/{len(rows)}] fixed     {name}", file=sys.stderr)
            else:
                failed.append(name)
                print(f"[{i}/{len(rows)}] NO INFO   {name}", file=sys.stderr)
        except Exception as e:
            failed.append(name)
            print(f"[{i}/{len(rows)}] FAILED    {name}: {e}", file=sys.stderr)
        time.sleep(0.5)

        if i % 15 == 0:
            wb.save("knowledge-base.xlsx")

    wb.save("knowledge-base.xlsx")
    print(f"\nDone. {fixed} fixed, {len(failed)} failed.", file=sys.stderr)
    if failed:
        print("Failed:", failed, file=sys.stderr)


if __name__ == "__main__":
    main()
