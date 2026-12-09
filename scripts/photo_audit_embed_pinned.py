#!/usr/bin/env python3
"""Post-process photo_audit_data.json: pinned entries reference relative
/images/... paths that only resolve on the live site. Since the review
artifact runs standalone, replace those with small base64 thumbnails
generated from the local file via macOS `sips`, so the tool works
regardless of hosting status.
"""
import base64
import json
import os
import subprocess
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_PATH = os.path.join(ROOT, "scripts", "photo_audit_data.json")

with open(DATA_PATH, encoding="utf-8") as f:
    entries = json.load(f)

cache = {}
with tempfile.TemporaryDirectory() as tmp:
    for entry in entries:
        src = entry.get("src", "")
        if not src.startswith("/"):
            continue
        local_path = os.path.join(ROOT, "public", src.lstrip("/"))
        if not os.path.isfile(local_path):
            print(f"missing local file for {entry['name']}: {local_path}")
            continue
        if local_path not in cache:
            thumb_path = os.path.join(tmp, os.path.basename(local_path))
            subprocess.run(
                ["sips", "-Z", "480", "-s", "formatOptions", "60", local_path, "--out", thumb_path],
                check=True, capture_output=True,
            )
            with open(thumb_path, "rb") as img:
                cache[local_path] = "data:image/jpeg;base64," + base64.b64encode(img.read()).decode()
        entry["src"] = cache[local_path]

with open(DATA_PATH, "w", encoding="utf-8") as f:
    json.dump(entries, f, ensure_ascii=False, indent=1)

print(f"embedded {len(cache)} unique local thumbnails across pinned entries")
