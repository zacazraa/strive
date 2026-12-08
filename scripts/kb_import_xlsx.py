#!/usr/bin/env python3
"""Validate knowledge-base.xlsx and generate the website's only destination dataset.

Usage: python3 scripts/kb_import_xlsx.py [--dry-run] [--strict]

--strict turns overdue verification dates into errors. Without it they are
reported as a warning so the site still builds from an older workbook.

Only rows whose Status is Published are emitted. Draft rows may remain incomplete.
The website never adds destinations from another source.
"""

import json
import os
import re
import sys
import unicodedata
from datetime import date, datetime
from urllib.parse import urlparse

from openpyxl import load_workbook

from kb_contract import (
    CHOICE_LIFECYCLES,
    EVIDENCE_HEADERS,
    SUPPORTED_PATHS,
    REVIEW_STATUSES,
    comma_values,
    labeled_values,
    iso_date as contract_iso_date,
    validate_category_evidence,
    validate_description,
    validate_featured_cap,
)

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
XLSX = os.environ.get("KB_XLSX", os.path.join(ROOT, "knowledge-base.xlsx"))
OUT = os.path.join(ROOT, "src", "data", "kb", "destinations.json")
AIRPORTS = os.path.join(ROOT, "src", "data", "airports.json")

DESTINATION_HEADERS = [
    "Status",
    "Destination",
    "Country",
    "Latitude",
    "Longitude",
    "Match paths",
    "One-line hook",
    "Things to do",
    "Gateway IATA",
    "Arrival steps",
    "Access",
    "Daily budget low (USD, excl. flights)",
    "Daily budget high (USD, excl. flights)",
    "Primary source URL",
    "Hero photo URL",
    "Photo credit URL",
    "Tourism level",
    "Cash essential",
    "Primary language",
    "Safety level",
    "Final transfer mode",
    "Final transfer cost low (USD, per person)",
    "Final transfer cost high (USD, per person)",
    "Final transfer time estimate",
    "Adventure hike level",
    "Adventure hike notes",
    "Adventure remoteness",
    "Adventure remoteness notes",
    "Adventure safety profile",
    "Adventure safety notes",
    "Research status",
    "Last verified",
    "Safety source URLs",
    "Transportation source URLs",
    "Budget source URLs",
    "Seasonality / closures",
    "Restrictions source URLs",
    "Route evidence type",
    "Route evidence notes",
    "Route source URLs",
    "Peace setting title",
    "Peace setting notes",
    "Peace access title",
    "Peace access notes",
    "Peace caution title",
    "Peace caution notes",
    "Culture character title",
    "Culture character notes",
    "Culture best time title",
    "Culture best time notes",
    "Culture caution title",
    "Culture caution notes",
]

ACCESS_VALUES = {"Easy", "Moderate", "Hard"}
CASH_VALUES = {"Essential", "Strongly recommended", "Useful, not essential", "Rarely needed"}
SAFETY_VALUES = {
    "Level 1: Normal precautions",
    "Level 2: Caution",
    "Level 3: Reconsider travel",
    "Level 4: Do not travel",
}
TOURISM_VALUES = {
    "Low",
    "Low to moderate",
    "Moderate",
    "Moderate to high",
    "High",
    "Seasonal",
    "High in season",
    "High in summer",
}
RESEARCH_STATUS_VALUES = {"Researching", "Verified"}
ROUTE_EVIDENCE_VALUES = {"Official", "Locally documented", "Community corroborated"}


def slugify(value):
    normalized = unicodedata.normalize("NFKD", value).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", normalized.lower()).strip("-") or "destination"


def text(value):
    return str(value).strip() if value is not None else ""


def valid_url(value):
    try:
        parsed = urlparse(value)
        return parsed.scheme in {"http", "https"} and bool(parsed.netloc)
    except ValueError:
        return False


def valid_hero_url(value):
    """Hero images may be remote or a curated asset bundled with the site."""
    if valid_url(value):
        return True
    return bool(
        re.fullmatch(r"/images/[A-Za-z0-9._/-]+", value)
        and ".." not in value.split("/")
    )


def source_urls(value):
    return [item.strip() for item in text(value).splitlines() if item.strip()]


def parse_iso_date(value):
    if isinstance(value, datetime):
        return value.date()
    if isinstance(value, date):
        return value
    try:
        return date.fromisoformat(text(value))
    except ValueError:
        return None


def load_category_evidence(workbook, allowed_paths, errors):
    if "Category Evidence" not in workbook.sheetnames:
        errors.append("missing Category Evidence sheet")
        return {}
    sheet = workbook["Category Evidence"]
    headers = [cell.value for cell in sheet[3]][: len(EVIDENCE_HEADERS)]
    if headers != EVIDENCE_HEADERS:
        errors.append(
            "Category Evidence row 3 changed. Expected: " + ", ".join(EVIDENCE_HEADERS)
        )
        return {}
    records = {}
    for row_number, values in enumerate(
        sheet.iter_rows(min_row=4, max_col=len(EVIDENCE_HEADERS), values_only=True),
        start=4,
    ):
        record = dict(zip(EVIDENCE_HEADERS, values))
        destination = text(record["Destination"])
        path = text(record["Match path"])
        if not destination and not path:
            continue
        if not destination or not path:
            errors.append(f"Category Evidence row {row_number}: Destination and Match path are required")
            continue
        key = (destination, path)
        if key in records:
            errors.append(f"Category Evidence row {row_number}: duplicate record for {destination} / {path}")
            continue
        if path not in allowed_paths:
            errors.append(f"Category Evidence row {row_number}: unsupported Match path '{path}'")
        review_status = text(record["Review status"])
        if review_status not in REVIEW_STATUSES:
            errors.append(
                f"Category Evidence row {row_number}: Review status must be one of {sorted(REVIEW_STATUSES)}"
            )
        reviewed_on = contract_iso_date(record["Reviewed on"])
        if review_status == "Pass" and not reviewed_on:
            errors.append(f"Category Evidence row {row_number}: Passed records require a valid Reviewed on date")
        records[key] = {**record, "_row_number": row_number}
    return records


def main():
    dry_run = "--dry-run" in sys.argv
    strict = "--strict" in sys.argv
    overdue_rows = 0
    if not os.path.exists(XLSX):
        sys.exit(f"not found: {XLSX}")

    wb = load_workbook(XLSX, data_only=True)
    errors = []
    if "Destinations" not in wb.sheetnames:
        errors.append("missing Destinations sheet")
    if "Choices" not in wb.sheetnames:
        errors.append("missing Choices sheet")
    if errors:
        fail(errors)

    choice_ws = wb["Choices"]
    choices = []
    used_choice_paths = set()
    choice_lifecycles = {}
    for row_number, values in enumerate(choice_ws.iter_rows(min_row=8, max_col=6, values_only=True), start=8):
        path_key, first_choice, second_choice, include_when, exclude_when, lifecycle = [text(v) for v in values]
        if not path_key:
            continue
        if not all((first_choice, second_choice, include_when, exclude_when, lifecycle)):
            errors.append(f"Choices row {row_number}: all six fields are required")
            continue
        if not re.fullmatch(r"[a-z]+(?:_[a-z]+)+", path_key):
            errors.append(f"Choices row {row_number}: Path key must use lowercase words separated by underscores")
            continue
        if path_key in used_choice_paths:
            errors.append(f"Choices row {row_number}: duplicate Path key '{path_key}'")
            continue
        used_choice_paths.add(path_key)
        if lifecycle not in CHOICE_LIFECYCLES:
            errors.append(
                f"Choices row {row_number}: Lifecycle must be one of {sorted(CHOICE_LIFECYCLES)}"
            )
            continue
        choice_lifecycles[path_key] = lifecycle
        choices.append({
            "path": path_key,
            "firstChoice": first_choice,
            "secondChoice": second_choice,
            "includeWhen": include_when,
            "excludeWhen": exclude_when,
            "lifecycle": lifecycle.lower(),
        })
    allowed_paths = {choice["path"] for choice in choices}
    if not allowed_paths:
        errors.append("Choices sheet contains no match paths")
    if allowed_paths != SUPPORTED_PATHS:
        missing = sorted(SUPPORTED_PATHS - allowed_paths)
        extra = sorted(allowed_paths - SUPPORTED_PATHS)
        if missing:
            errors.append(f"Choices sheet is missing supported match paths: {', '.join(missing)}")
        if extra:
            errors.append(f"Choices sheet contains unsupported match paths: {', '.join(extra)}")
    category_evidence = load_category_evidence(wb, allowed_paths, errors)

    try:
        with open(AIRPORTS, encoding="utf-8") as handle:
            airport_codes = {text(airport.get("iata")).upper() for airport in json.load(handle)}
    except (OSError, json.JSONDecodeError, TypeError) as exc:
        errors.append(f"could not read airport reference data: {exc}")
        airport_codes = set()

    ws = wb["Destinations"]
    headers = [cell.value for cell in ws[3]][: len(DESTINATION_HEADERS)]
    if headers != DESTINATION_HEADERS:
        errors.append(
            "Destinations row 3 changed. Expected: " + ", ".join(DESTINATION_HEADERS)
        )
        fail(errors)

    places = []
    used_ids = set()
    for row_number, values in enumerate(
        ws.iter_rows(min_row=4, max_col=len(DESTINATION_HEADERS), values_only=True),
        start=4,
    ):
        row = dict(zip(DESTINATION_HEADERS, values))
        status = text(row["Status"])
        name = text(row["Destination"])
        if not status and not name:
            continue
        if status not in {"Draft", "Published"}:
            errors.append(f"Destinations row {row_number} ({name or '?'}): Status must be Draft or Published")
            continue
        if not name:
            errors.append(f"Destinations row {row_number}: Destination is required, including for Draft rows")
            continue
        place_id = slugify(name)
        if place_id in used_ids:
            errors.append(f"Destinations row {row_number} ({name}): duplicate generated id '{place_id}'")
            continue
        used_ids.add(place_id)

        research_status = text(row["Research status"])
        if research_status not in RESEARCH_STATUS_VALUES:
            errors.append(
                f"Destinations row {row_number} ({name}): Research status must be one of "
                f"{sorted(RESEARCH_STATUS_VALUES)}"
            )
            continue

        draft_match_paths = [item.strip() for item in text(row["Match paths"]).split(",") if item.strip()]
        unknown_draft_paths = sorted(set(draft_match_paths) - allowed_paths)
        if unknown_draft_paths:
            errors.append(f"Destinations row {row_number} ({name}): unsupported Match paths: {unknown_draft_paths}")
            continue
        if len(draft_match_paths) != len(set(draft_match_paths)):
            errors.append(f"Destinations row {row_number} ({name}): Match paths contain duplicates")
            continue
        if status == "Draft":
            if research_status != "Researching":
                errors.append(
                    f"Destinations row {row_number} ({name}): Draft rows must have Research status 'Researching'"
                )
            continue
        if research_status == "Researching":
            errors.append(
                f"Destinations row {row_number} ({name}): Published rows cannot have Research status 'Researching'"
            )
            continue
        row_errors = []
        country = text(row["Country"])
        hook = text(row["One-line hook"])
        things = [item.strip() for item in text(row["Things to do"]).splitlines() if item.strip()]
        gateway = text(row["Gateway IATA"]).upper()
        arrival = text(row["Arrival steps"])
        access = text(row["Access"])
        source_url = text(row["Primary source URL"])
        hero_url = text(row["Hero photo URL"])
        credit_url = text(row["Photo credit URL"])
        tourism_level = text(row["Tourism level"])
        cash_essential = text(row["Cash essential"])
        primary_language = text(row["Primary language"])
        safety_level = text(row["Safety level"])
        final_transfer_mode = text(row["Final transfer mode"])
        final_transfer_time = text(row["Final transfer time estimate"])
        adventure_hike_level = text(row["Adventure hike level"])
        adventure_hike_notes = text(row["Adventure hike notes"])
        adventure_remoteness = text(row["Adventure remoteness"])
        adventure_remoteness_notes = text(row["Adventure remoteness notes"])
        adventure_safety_profile = text(row["Adventure safety profile"])
        adventure_safety_notes = text(row["Adventure safety notes"])
        last_verified = parse_iso_date(row["Last verified"])
        safety_sources = source_urls(row["Safety source URLs"])
        transport_sources = source_urls(row["Transportation source URLs"])
        budget_sources = source_urls(row["Budget source URLs"])
        seasonality_closures = text(row["Seasonality / closures"])
        restriction_sources = source_urls(row["Restrictions source URLs"])
        route_evidence_type = text(row["Route evidence type"])
        route_evidence_notes = text(row["Route evidence notes"])
        route_sources = source_urls(row["Route source URLs"])
        peace_setting_title = text(row["Peace setting title"])
        peace_setting_notes = text(row["Peace setting notes"])
        peace_access_title = text(row["Peace access title"])
        peace_access_notes = text(row["Peace access notes"])
        peace_caution_title = text(row["Peace caution title"])
        peace_caution_notes = text(row["Peace caution notes"])
        culture_character_title = text(row["Culture character title"])
        culture_character_notes = text(row["Culture character notes"])
        culture_best_time_title = text(row["Culture best time title"])
        culture_best_time_notes = text(row["Culture best time notes"])
        culture_caution_title = text(row["Culture caution title"])
        culture_caution_notes = text(row["Culture caution notes"])
        match_paths = [item.strip() for item in text(row["Match paths"]).split(",") if item.strip()]
        is_adventure = any(path.startswith("adventure_") for path in match_paths)
        is_peace = any(path in {"peace_hidden", "peace_established"} for path in match_paths)
        is_culture = any(path in {"culture_history", "culture_nightlife"} for path in match_paths)
        extreme_evidence = category_evidence.get((name, "adventure_extreme")) if "adventure_extreme" in match_paths else None
        standard_evidence = category_evidence.get((name, "adventure_standard")) if "adventure_standard" in match_paths else None
        hidden_evidence = category_evidence.get((name, "peace_hidden")) if "peace_hidden" in match_paths else None
        established_evidence = category_evidence.get((name, "peace_established")) if "peace_established" in match_paths else None

        if not country:
            row_errors.append("Country is required")
        try:
            lat = float(row["Latitude"])
            lon = float(row["Longitude"])
            if not (-90 <= lat <= 90 and -180 <= lon <= 180):
                raise ValueError
        except (TypeError, ValueError):
            lat = lon = 0
            row_errors.append("Latitude/Longitude must be valid coordinates")
        if not match_paths:
            row_errors.append("at least one Match path is required")
        unknown_paths = sorted(set(match_paths) - allowed_paths)
        if unknown_paths:
            row_errors.append(f"unsupported Match paths: {unknown_paths}")
        if len(match_paths) != len(set(match_paths)):
            row_errors.append("Match paths contain duplicates")
        for path in match_paths:
            evidence = category_evidence.get((name, path))
            if evidence is None:
                row_errors.append(f"Category Evidence is required for {path}")
                continue
            row_errors.extend(
                f"{path}: {message}"
                for message in validate_category_evidence(path, evidence, country)
            )
            if text(evidence.get("Hero media status")) == "Curated" and not hero_url:
                row_errors.append(f"{path}: Curated hero media requires a Hero photo URL")
        for path in match_paths:
            row_errors.extend(
                f"{path}: {message}"
                for message in validate_description(path, hook, things)
            )
        if not hook:
            row_errors.append("One-line hook is required")
        if len(things) != 3:
            row_errors.append("Things to do must contain exactly three non-empty lines")
        elif len(set(things)) != len(things):
            row_errors.append("Things to do contains duplicate lines")
        if not re.fullmatch(r"[A-Z]{3}", gateway):
            row_errors.append("Gateway IATA must be a three-letter code")
        elif airport_codes and gateway not in airport_codes:
            row_errors.append(f"Gateway IATA '{gateway}' is not present in src/data/airports.json")
        if not arrival:
            row_errors.append("Arrival steps are required")
        elif not arrival.startswith("Approx. ") or not re.search(r"\b(?:hr|min)\b", arrival, flags=re.IGNORECASE):
            row_errors.append("Arrival steps must start with 'Approx. ' and include a duration in hours or minutes")
        if access not in ACCESS_VALUES:
            row_errors.append(f"Access must be one of {sorted(ACCESS_VALUES)}")
        try:
            budget_low = int(row["Daily budget low (USD, excl. flights)"])
            budget_high = int(row["Daily budget high (USD, excl. flights)"])
            if budget_low <= 0 or budget_high < budget_low:
                raise ValueError
        except (TypeError, ValueError):
            budget_low = budget_high = 0
            row_errors.append("Daily budget must be positive whole numbers with high >= low")
        if not valid_url(source_url):
            row_errors.append("Primary source URL must be an http(s) URL")
        if hero_url and not valid_hero_url(hero_url):
            row_errors.append("Hero photo URL must be an http(s) URL or a local /images/ path")
        if hero_url and valid_url(hero_url) and not valid_url(credit_url):
            row_errors.append("Photo credit URL is required for a remote Hero photo URL")
        if credit_url and not valid_url(credit_url):
            row_errors.append("Photo credit URL must be an http(s) URL when supplied")
        if hero_url and re.search(r"(?:satellite|landsat|sentinel|from[-_ ]space|locator|\bmap\b)", hero_url, re.I):
            row_errors.append("Hero photo URL appears to reference a map or satellite image")
        if tourism_level not in TOURISM_VALUES:
            row_errors.append(f"Tourism level must be one of {sorted(TOURISM_VALUES)}")
        if cash_essential not in CASH_VALUES:
            row_errors.append(f"Cash essential must be one of {sorted(CASH_VALUES)}")
        if not primary_language:
            row_errors.append("Primary language is required")
        if safety_level not in SAFETY_VALUES:
            row_errors.append(f"Safety level must be one of {sorted(SAFETY_VALUES)}")
        if not final_transfer_mode:
            row_errors.append("Final transfer mode is required")
        if not final_transfer_time:
            row_errors.append("Final transfer time estimate is required")
        try:
            transfer_cost_low = int(row["Final transfer cost low (USD, per person)"])
            transfer_cost_high = int(row["Final transfer cost high (USD, per person)"])
            if transfer_cost_low < 0 or transfer_cost_high < transfer_cost_low:
                raise ValueError
        except (TypeError, ValueError):
            transfer_cost_low = transfer_cost_high = 0
            row_errors.append("Final transfer cost must be non-negative whole numbers with high >= low")
        if is_adventure and not all((
            adventure_hike_level,
            adventure_hike_notes,
            adventure_remoteness,
            adventure_remoteness_notes,
            adventure_safety_profile,
            adventure_safety_notes,
        )):
            row_errors.append("all six Adventure overview fields are required for an Adventure destination")
        if is_peace and not all((
            peace_setting_title,
            peace_setting_notes,
            peace_access_title,
            peace_access_notes,
            peace_caution_title,
            peace_caution_notes,
        )):
            row_errors.append("all six Peace overview fields are required for a Peace destination")
        if is_culture and not all((
            culture_character_title,
            culture_character_notes,
            culture_best_time_title,
            culture_best_time_notes,
            culture_caution_title,
            culture_caution_notes,
        )):
            row_errors.append("all six Culture overview fields are required for a Culture destination")
        for label, value in (
            ("One-line hook", hook), ("Things to do", text(row["Things to do"])),
            ("Adventure hike notes", adventure_hike_notes), ("Adventure remoteness notes", adventure_remoteness_notes),
            ("Adventure safety profile", adventure_safety_profile), ("Adventure safety notes", adventure_safety_notes),
            ("Seasonality / closures", seasonality_closures), ("Route evidence notes", route_evidence_notes),
            ("Peace setting title", peace_setting_title), ("Peace setting notes", peace_setting_notes),
            ("Peace access title", peace_access_title), ("Peace access notes", peace_access_notes),
            ("Peace caution title", peace_caution_title), ("Peace caution notes", peace_caution_notes),
            ("Culture character title", culture_character_title), ("Culture character notes", culture_character_notes),
            ("Culture best time title", culture_best_time_title), ("Culture best time notes", culture_best_time_notes),
            ("Culture caution title", culture_caution_title), ("Culture caution notes", culture_caution_notes),
        ):
            if "—" in value:
                row_errors.append(f"{label} must not contain an em dash")

        if research_status == "Verified":
            if not last_verified:
                row_errors.append("Last verified must be a valid YYYY-MM-DD date")
            else:
                age_days = (date.today() - last_verified).days
                max_age_days = 90 if "adventure_extreme" in match_paths else 180
                if age_days < 0:
                    row_errors.append("Last verified cannot be in the future")
                elif age_days > max_age_days:
                    if strict:
                        row_errors.append(
                            f"verification is {age_days} days old; this path requires review every {max_age_days} days"
                        )
                    else:
                        overdue_rows += 1
            source_groups = [
                ("Safety source URLs", safety_sources, 1),
                ("Transportation source URLs", transport_sources, 1),
                ("Budget source URLs", budget_sources, 2),
                ("Restrictions source URLs", restriction_sources, 1),
            ]
            for label, urls, minimum in source_groups:
                if len(urls) < minimum:
                    row_errors.append(f"{label} requires at least {minimum} URL(s), one per line")
                elif len(urls) != len(set(urls)):
                    row_errors.append(f"{label} contains duplicate URLs")
                invalid_urls = [url for url in urls if not valid_url(url)]
                if invalid_urls:
                    row_errors.append(f"{label} contains invalid http(s) URLs: {invalid_urls}")
            if not seasonality_closures:
                row_errors.append("Seasonality / closures is required for Verified rows")
            if route_evidence_type not in ROUTE_EVIDENCE_VALUES:
                row_errors.append(
                    f"Route evidence type must be one of {sorted(ROUTE_EVIDENCE_VALUES)}"
                )
            elif route_evidence_type == "Community corroborated":
                row_errors.append("Community corroborated routes must remain Draft until stronger evidence is added")
            if not route_evidence_notes:
                row_errors.append("Route evidence notes are required for Verified rows")
            minimum_route_sources = 1 if route_evidence_type == "Official" else 2
            if len(route_sources) < minimum_route_sources:
                row_errors.append(
                    f"Route source URLs requires at least {minimum_route_sources} URL(s) for {route_evidence_type or 'this evidence type'}"
                )
            elif len(route_sources) != len(set(route_sources)):
                row_errors.append("Route source URLs contains duplicate URLs")
            invalid_route_urls = [url for url in route_sources if not valid_url(url)]
            if invalid_route_urls:
                row_errors.append(f"Route source URLs contains invalid http(s) URLs: {invalid_route_urls}")

        if row_errors:
            errors.extend(
                f"Destinations row {row_number} ({name or '?'}): {message}"
                for message in row_errors
            )
            continue

        recommendation_profiles = {}
        if extreme_evidence:
            recommendation_profiles["adventure_extreme"] = {
                "durationMinHours": float(extreme_evidence["Duration min hours"]) if extreme_evidence.get("Duration min hours") is not None else None,
                "durationMaxHours": float(extreme_evidence["Duration max hours"]) if extreme_evidence.get("Duration max hours") is not None else None,
                "tripDays": int(extreme_evidence["Trip days"]),
                "difficulty": text(extreme_evidence["Difficulty"]),
                "technicality": text(extreme_evidence["Technicality"]),
                "remoteness": text(extreme_evidence["Remoteness"]),
                "scenicVariety": text(extreme_evidence["Scenic variety"]),
                "landscapeTags": comma_values(extreme_evidence["Landscape tags"]),
                "editorialPriority": text(extreme_evidence["Editorial priority"]).lower(),
                "editorialRationale": text(extreme_evidence["Editorial rationale"]),
            }
        if standard_evidence:
            recommendation_profiles["adventure_standard"] = {
                "durationMinHours": float(standard_evidence["Duration min hours"]),
                "durationMaxHours": float(standard_evidence["Duration max hours"]),
                "difficulty": text(standard_evidence["Difficulty"]),
                "remoteness": text(standard_evidence["Remoteness"]),
                "scenicVariety": text(standard_evidence["Scenic variety"]),
                "landscapeTags": comma_values(standard_evidence["Landscape tags"]),
                "editorialPriority": text(standard_evidence["Editorial priority"]).lower(),
                "editorialRationale": text(standard_evidence["Editorial rationale"]),
            }
        if hidden_evidence:
            recommendation_profiles["peace_hidden"] = {
                "accessMode": text(hidden_evidence["Access mode"]),
                "accessMinutes": float(hidden_evidence["Access minutes"]) if hidden_evidence.get("Access minutes") is not None else None,
                "seclusion": text(hidden_evidence["Seclusion"]),
                "landscapeTags": comma_values(hidden_evidence["Landscape tags"]),
                "editorialPriority": text(hidden_evidence["Editorial priority"]).lower(),
                "editorialRationale": text(hidden_evidence["Editorial rationale"]),
            }
        if established_evidence:
            recommendation_profiles["peace_established"] = {
                "accessMode": text(established_evidence["Access mode"]),
                "accessMinutes": float(established_evidence["Access minutes"]),
                "facilities": text(established_evidence["Facilities"]),
                "popularity": text(established_evidence["Popularity"]),
                "requiredWalking": text(established_evidence["Required walking"]),
                "placeScope": text(established_evidence["Place scope"]),
                "landscapeTags": comma_values(established_evidence["Landscape tags"]),
                "editorialPriority": text(established_evidence["Editorial priority"]).lower(),
                "editorialRationale": text(established_evidence["Editorial rationale"]),
            }
        history_evidence = category_evidence.get((name, "culture_history")) if "culture_history" in match_paths else None
        nightlife_evidence = category_evidence.get((name, "culture_nightlife")) if "culture_nightlife" in match_paths else None
        if history_evidence:
            recommendation_profiles["culture_history"] = {
                "setting": text(history_evidence["Place scope"]),
                "focusTags": comma_values(history_evidence["Historical focus tags"]),
                "filterDescriptions": labeled_values(history_evidence["Filter descriptions"]),
                "editorialPriority": text(history_evidence["Editorial priority"]).lower(),
                "editorialRationale": text(history_evidence["Editorial rationale"]),
            }
        if nightlife_evidence:
            recommendation_profiles["culture_nightlife"] = {
                "nightOutTags": comma_values(nightlife_evidence["Night-out tags"]),
                "layout": text(nightlife_evidence["Place scope"]),
                "filterDescriptions": labeled_values(nightlife_evidence["Filter descriptions"]),
                "editorialPriority": text(nightlife_evidence["Editorial priority"]).lower(),
                "editorialRationale": text(nightlife_evidence["Editorial rationale"]),
            }

        places.append({
            "id": place_id,
            "name": name,
            "country": country,
            "coords": {"lat": lat, "lon": lon},
            "matchPaths": match_paths,
            "blurb": hook,
            "thingsToDo": things,
            "gatewayIata": gateway,
            "arrivalSteps": arrival,
            "access": access.lower(),
            "dailyBudget": {"low": budget_low, "high": budget_high, "currency": "USD"},
            "tourismLevel": tourism_level,
            "cashEssential": cash_essential,
            "primaryLanguage": primary_language,
            "safetyLevel": safety_level,
            "finalTransfer": {
                "mode": final_transfer_mode,
                "costLow": transfer_cost_low,
                "costHigh": transfer_cost_high,
                "currency": "USD",
                "timeEstimate": final_transfer_time,
            },
            **({"adventureProfile": {
                "hikeLevel": adventure_hike_level,
                "hikeNotes": adventure_hike_notes,
                "remoteness": adventure_remoteness,
                "remotenessNotes": adventure_remoteness_notes,
                "safetyProfile": adventure_safety_profile,
                "safetyNotes": adventure_safety_notes,
            }} if is_adventure else {}),
            **({"peaceProfile": {
                "settingTitle": peace_setting_title,
                "settingNotes": peace_setting_notes,
                "accessTitle": peace_access_title,
                "accessNotes": peace_access_notes,
                "cautionTitle": peace_caution_title,
                "cautionNotes": peace_caution_notes,
            }} if is_peace else {}),
            **({"cultureProfile": {
                "characterTitle": culture_character_title,
                "characterNotes": culture_character_notes,
                "bestTimeTitle": culture_best_time_title,
                "bestTimeNotes": culture_best_time_notes,
                "cautionTitle": culture_caution_title,
                "cautionNotes": culture_caution_notes,
            }} if is_culture else {}),
            **({"recommendationProfiles": recommendation_profiles} if recommendation_profiles else {}),
            "research": {
                "status": research_status.lower().replace(" ", "-"),
                **({
                    "lastVerified": last_verified.isoformat(),
                    "safetySources": safety_sources,
                    "transportationSources": transport_sources,
                    "budgetSources": budget_sources,
                    "seasonalityClosures": seasonality_closures,
                    "restrictionSources": restriction_sources,
                } if research_status == "Verified" else {}),
            },
            "routeEvidence": {
                "type": route_evidence_type.lower().replace(" ", "-"),
                "notes": route_evidence_notes,
                "sources": route_sources,
            },
            "sourceUrl": source_url,
            **({"heroPhotoUrl": hero_url} if hero_url else {}),
            **({"photoCreditUrl": credit_url} if credit_url else {}),
        })

    destination_names = {
        text(values[1])
        for values in ws.iter_rows(min_row=4, max_col=2, values_only=True)
        if text(values[1])
    }
    for (destination, path), evidence in category_evidence.items():
        if destination not in destination_names:
            errors.append(
                f"Category Evidence row {evidence['_row_number']} ({destination} / {path}): destination does not exist"
            )

    coverage = {path: 0 for path in allowed_paths}
    for place in places:
        for path in place["matchPaths"]:
            coverage[path] += 1
    for path, lifecycle in choice_lifecycles.items():
        if lifecycle == "Live" and coverage.get(path, 0) < 6:
            errors.append(
                f"Live category '{path}' has {coverage.get(path, 0)} Published destinations; at least 6 are required"
            )

    extreme_places = [place for place in places if "adventure_extreme" in place["matchPaths"]]
    editorial_priorities = [
        place.get("recommendationProfiles", {}).get("adventure_extreme", {}).get("editorialPriority", "")
        for place in extreme_places
    ]
    featured_cap_error = validate_featured_cap(editorial_priorities)
    if featured_cap_error:
        errors.append(featured_cap_error)

    standard_places = [place for place in places if "adventure_standard" in place["matchPaths"]]
    standard_priorities = [
        place.get("recommendationProfiles", {}).get("adventure_standard", {}).get("editorialPriority", "")
        for place in standard_places
    ]
    standard_cap_error = validate_featured_cap(standard_priorities, "Adventure Standard")
    if standard_cap_error:
        errors.append(standard_cap_error)

    for path, label in (
        ("peace_hidden", "Peace Hidden"),
        ("peace_established", "Peace Established"),
        ("culture_history", "Culture History"),
        ("culture_nightlife", "Culture Nightlife"),
    ):
        path_places = [place for place in places if path in place["matchPaths"]]
        priorities = [
            place.get("recommendationProfiles", {}).get(path, {}).get("editorialPriority", "")
            for place in path_places
        ]
        cap_error = validate_featured_cap(priorities, label)
        if cap_error:
            errors.append(cap_error)

    if not places:
        errors.append("no Published destinations found")
    if errors:
        fail(errors)

    payload = {
        "source": "knowledge-base.xlsx",
        "choices": choices,
        "places": places,
    }
    if not dry_run:
        temporary_out = f"{OUT}.tmp"
        with open(temporary_out, "w", encoding="utf-8") as handle:
            json.dump(payload, handle, ensure_ascii=False, indent=2)
            handle.write("\n")
        os.replace(temporary_out, OUT)
    prefix = "[dry] " if dry_run else ""
    if overdue_rows:
        print(
            f"warning: {overdue_rows} Published rows are overdue for review; "
            "run npm run kb:audit to list them"
        )
    print(f"{prefix}{len(places)} Published destinations from {len(choices)} match paths")
    if not dry_run:
        print(f"wrote {os.path.relpath(OUT, ROOT)}")


def fail(errors):
    print(f"REFUSING TO WRITE — {len(errors)} problem(s):")
    for error in errors:
        print("  -", error)
    raise SystemExit(1)


if __name__ == "__main__":
    main()
