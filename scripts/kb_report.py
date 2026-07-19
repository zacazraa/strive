#!/usr/bin/env python3
"""Print category-first coverage for the canonical workbook."""

import collections
import itertools
import os
from datetime import date, datetime

from openpyxl import load_workbook

from kb_contract import EVIDENCE_HEADERS


ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
XLSX = os.environ.get("KB_XLSX", os.path.join(ROOT, "knowledge-base.xlsx"))
MINIMUM_HEALTHY_PATH = 6

FILTERS_BY_PATH = {
    "adventure_extreme": {
        "Duration": {
            "Day hike": lambda row: number(row.get("Trip days")) == 1,
            "Multi-day": lambda row: (number(row.get("Trip days")) or 0) > 1,
        },
        "Difficulty": {
            "Hard": lambda row: clean(row.get("Difficulty")) == "Hard",
            "Expert": lambda row: clean(row.get("Difficulty")) == "Expert",
        },
        "Remoteness": {
            "High": lambda row: clean(row.get("Remoteness")) == "High",
            "Extreme": lambda row: clean(row.get("Remoteness")) in {"Very high", "Extreme"},
        },
    },
    "adventure_standard": {
        "Duration": {
            "Short · 2–4 hr": lambda row: (number(row.get("Duration max hours")) or 0) <= 4,
            "Longer · 4–6 hr": lambda row: (number(row.get("Duration max hours")) or 0) > 4,
        },
        "Remoteness": {
            "Accessible": lambda row: clean(row.get("Remoteness")) == "Low",
            "More remote": lambda row: clean(row.get("Remoteness")) == "Moderate",
        },
    },
    "peace_hidden": {
        "Access": {
            "On foot": lambda row: clean(row.get("Access mode")) == "Walk",
            "Water access": lambda row: clean(row.get("Access mode")) != "Walk",
        },
        "Seclusion": {
            "High": lambda row: clean(row.get("Seclusion")) == "High",
            "Hidden": lambda row: clean(row.get("Seclusion")) == "Very high",
        },
    },
    "peace_established": {
        "Access": {
            "Public transport": lambda row: clean(row.get("Access mode")) != "Taxi",
            "Taxi · Uber": lambda row: clean(row.get("Access mode")) == "Taxi",
        },
        "Popularity": {
            "Low": lambda row: clean(row.get("Popularity")) == "Low",
            "High": lambda row: clean(row.get("Popularity")) == "High",
        },
    },
    "culture_history": {
        "Setting": {
            "Town · village": lambda row: clean(row.get("Place scope")) == "Town/village",
            "Historic district": lambda row: clean(row.get("Place scope")) == "District",
            "Site complex": lambda row: clean(row.get("Place scope")) == "Site complex",
        },
        "Historical focus": {
            tag: lambda row, tag=tag: tag in comma_values(row.get("Historical focus tags"))
            for tag in ("Ancient", "Faith", "War")
        },
    },
    "culture_nightlife": {
        "Night out": {
            tag: lambda row, tag=tag: tag in comma_values(row.get("Night-out tags"))
            for tag in ("Bars · social", "Clubs · dancing")
        },
        "Area layout": {
            "Compact · easy to hop": lambda row: clean(row.get("Place scope")) == "Compact",
            "District · more to explore": lambda row: clean(row.get("Place scope")) == "District",
        },
    },
}


def clean(value):
    return str(value).strip() if value is not None else ""


def as_date(value):
    if isinstance(value, datetime):
        return value.date()
    if isinstance(value, date):
        return value
    try:
        return date.fromisoformat(clean(value))
    except ValueError:
        return None


def number(value):
    try:
        return float(value)
    except (TypeError, ValueError):
        return None


def comma_values(value):
    return [item.strip() for item in clean(value).split(",") if item.strip()]


def print_filter_intersections(evidence_rows):
    print("\nPublished filter intersections")
    gaps = []
    for path, dimensions in FILTERS_BY_PATH.items():
        rows = evidence_rows.get(path, [])
        print(f"  {path}")
        for (left_name, left_options), (right_name, right_options) in itertools.combinations(dimensions.items(), 2):
            print(f"    {left_name} × {right_name}")
            for left_label, left_match in left_options.items():
                for right_label, right_match in right_options.items():
                    count = sum(left_match(row) and right_match(row) for row in rows)
                    health = "EMPTY" if count == 0 else "THIN" if count == 1 else "OK"
                    label = f"{left_label} + {right_label}"
                    print(f"      {health:5} {count:>2}  {label}")
                    if health != "OK":
                        gaps.append((0 if health == "EMPTY" else 1, path, label, health))
    print("\nPriority research gaps")
    if not gaps:
        print("  None — every two-filter intersection has at least two Published places")
    for _, path, label, health in sorted(gaps):
        print(f"  {health}: {path} — {label}")


def main():
    workbook = load_workbook(XLSX, read_only=True, data_only=True)
    choices = workbook["Choices"]
    sheet = workbook["Destinations"]
    headers = [cell.value for cell in sheet[3]]
    indexes = {header: index for index, header in enumerate(headers)}
    path_counts = collections.defaultdict(lambda: collections.Counter())
    country_counts = collections.Counter()
    totals = collections.Counter()
    research_counts = collections.Counter()
    evidence_counts = collections.Counter()
    published_review_counts = collections.Counter()
    archive_review_counts = collections.Counter()
    overdue = []
    lifecycle_by_path = {}
    hero_media_counts = collections.Counter()
    activity_media_counts = collections.Counter()

    for values in choices.iter_rows(min_row=8, max_col=6, values_only=True):
        path = clean(values[0])
        if path:
            path_counts[path]
            lifecycle_by_path[path] = clean(values[5])

    for values in sheet.iter_rows(min_row=4, values_only=True):
        status = clean(values[indexes["Status"]])
        name = clean(values[indexes["Destination"]])
        if not status and not name:
            continue
        totals[status] += 1
        research_status = clean(values[indexes["Research status"]])
        research_counts[research_status] += 1
        evidence_type = clean(values[indexes.get("Route evidence type", -1)]) if "Route evidence type" in indexes else ""
        if status == "Published" and evidence_type:
            evidence_counts[evidence_type] += 1
        country = clean(values[indexes["Country"]])
        if status == "Published" and country:
            country_counts[country] += 1
        for path in clean(values[indexes["Match paths"]]).split(","):
            path = path.strip()
            if path:
                path_counts[path][status] += 1

        if status == "Published" and research_status == "Verified":
            verified_date = as_date(values[indexes["Last verified"]])
            paths = clean(values[indexes["Match paths"]]).split(",")
            max_age = 90 if any(path.strip() == "adventure_extreme" for path in paths) else 180
            if verified_date and (date.today() - verified_date).days > max_age:
                overdue.append((name, (date.today() - verified_date).days, max_age))

    published_pairs = {
        (clean(values[indexes["Destination"]]), path.strip())
        for values in sheet.iter_rows(min_row=4, values_only=True)
        if clean(values[indexes["Status"]]) == "Published"
        for path in clean(values[indexes["Match paths"]]).split(",")
        if path.strip()
    }
    published_evidence = collections.defaultdict(list)
    if "Category Evidence" in workbook.sheetnames:
        evidence_sheet = workbook["Category Evidence"]
        evidence_headers = [cell.value for cell in evidence_sheet[3]][: len(EVIDENCE_HEADERS)]
        evidence_indexes = {header: index for index, header in enumerate(evidence_headers)}
        for values in evidence_sheet.iter_rows(min_row=4, max_col=len(EVIDENCE_HEADERS), values_only=True):
            row = {header: values[index] for header, index in evidence_indexes.items()}
            review_status = clean(row.get("Review status"))
            if not review_status:
                continue
            pair = (clean(row.get("Destination")), clean(row.get("Match path")))
            if pair in published_pairs:
                published_review_counts[review_status] += 1
                if review_status == "Pass":
                    path = clean(row.get("Match path"))
                    published_evidence[path].append(row)
                    hero_media_counts[clean(row.get("Hero media status"))] += 1
                    activity_media_counts[clean(row.get("Activity media status"))] += 1
            else:
                archive_review_counts[review_status] += 1

    print(f"Knowledge base: {totals['Published']} Published, {totals['Draft']} Draft")
    print("\nCoverage by category")
    for path in sorted(path_counts):
        published = path_counts[path]["Published"]
        draft = path_counts[path]["Draft"]
        gap = max(0, MINIMUM_HEALTHY_PATH - published)
        lifecycle = lifecycle_by_path.get(path, "?")
        if lifecycle == "Live":
            suffix = f" — needs {gap} more to remain Live" if gap else " — Live minimum met"
        else:
            suffix = " — inventory not required yet"
        print(f"  {path}: {published} Published, {draft} Draft — {lifecycle}{suffix}")
    print("\nPublished countries")
    for country, count in sorted(country_counts.items()):
        print(f"  {country}: {count}")

    print("\nResearch status")
    for status_name in ("Verified", "Researching"):
        print(f"  {status_name}: {research_counts[status_name]}")
    print(f"  Overdue Verified rows: {len(overdue)}")
    for name, age, limit in overdue:
        print(f"    {name}: {age} days old (limit {limit})")

    print("\nPublished route evidence")
    for evidence_type, count in sorted(evidence_counts.items()):
        print(f"  {evidence_type}: {count}")

    print("\nPublished category review status")
    for status_name in ("Pass", "Needs review", "Fail"):
        print(f"  {status_name}: {published_review_counts[status_name]}")

    print("\nDraft and retired evidence archive (not live website failures)")
    for status_name in ("Pass", "Needs review", "Fail"):
        print(f"  {status_name}: {archive_review_counts[status_name]}")

    print("\nPassed category evidence hero media")
    for status_name, count in sorted(hero_media_counts.items()):
        print(f"  {status_name}: {count}")
    print("\nPassed category evidence activity media")
    for status_name, count in sorted(activity_media_counts.items()):
        print(f"  {status_name}: {count}")
    print_filter_intersections(published_evidence)


if __name__ == "__main__":
    main()
