#!/usr/bin/env python3
"""Post-process photo_audit_data.json: Commons/satellite entries hotlink to
external hosts, which the Artifact sandbox's CSP blocks entirely. Download
each one, shrink it with macOS `sips`, and inline it as a base64 thumbnail
so the review tool actually shows photos.
"""
import base64
import json
import os
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_PATH = os.path.join(ROOT, "scripts", "photo_audit_data.json")
UA = {"User-Agent": "offbeat-photo-audit/1.0 (internal review tool)"}


def download(url, timeout=15, retries=4):
    req = urllib.request.Request(url, headers=UA)
    for attempt in range(retries):
        try:
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                return resp.read()
        except urllib.error.HTTPError as e:
            if e.code == 429 and attempt < retries - 1:
                time.sleep(min(float(e.headers.get("Retry-After", 0)) or (2 ** attempt), 20))
                continue
            raise
        except (urllib.error.URLError, TimeoutError):
            if attempt < retries - 1:
                time.sleep(2 ** attempt)
                continue
            raise
    raise RuntimeError("unreachable")


def shrink_to_data_uri(raw_bytes, tmp_dir, name_hint):
    src_path = os.path.join(tmp_dir, f"{name_hint}.src.jpg")
    out_path = os.path.join(tmp_dir, f"{name_hint}.jpg")
    with open(src_path, "wb") as f:
        f.write(raw_bytes)
    subprocess.run(
        ["sips", "-Z", "420", "-s", "formatOptions", "55", src_path, "--out", out_path],
        check=True, capture_output=True,
    )
    with open(out_path, "rb") as f:
        return "data:image/jpeg;base64," + base64.b64encode(f.read()).decode()


def main():
    with open(DATA_PATH, encoding="utf-8") as f:
        entries = json.load(f)

    total = sum(1 for e in entries if e["src"].startswith("http"))
    done, failed = 0, []
    with tempfile.TemporaryDirectory() as tmp:
        for entry in entries:
            if not entry["src"].startswith("http"):
                continue
            done += 1
            try:
                raw = download(entry["src"])
                entry["src"] = shrink_to_data_uri(raw, tmp, entry["id"])
                print(f"[{done}/{total}] embedded  {entry['name']}", file=sys.stderr)
            except Exception as e:
                failed.append(entry["name"])
                print(f"[{done}/{total}] FAILED    {entry['name']}: {e}", file=sys.stderr)
            time.sleep(0.15)

            # Checkpoint to disk every few entries so a sleep/interrupt mid-run
            # doesn't lose everything already downloaded.
            if done % 10 == 0:
                with open(DATA_PATH, "w", encoding="utf-8") as f:
                    json.dump(entries, f, ensure_ascii=False, indent=1)

    with open(DATA_PATH, "w", encoding="utf-8") as f:
        json.dump(entries, f, ensure_ascii=False, indent=1)

    print(f"\nDone. {done - len(failed)} embedded, {len(failed)} failed.", file=sys.stderr)
    if failed:
        print("Failed:", failed, file=sys.stderr)


if __name__ == "__main__":
    main()
