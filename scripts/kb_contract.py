"""Machine-readable category contracts for the STRIVE knowledge base."""

import re
import math
from datetime import date, datetime
from urllib.parse import urlparse


CHOICE_LIFECYCLES = {"Defined", "Researching", "Live"}
REVIEW_STATUSES = {"Pass", "Fail", "Needs review"}

EXPECTED_DEPTH_TO_PATH = {
    "meaning-extreme": "adventure_extreme",
    "meaning-moderate": "adventure_standard",
    "peace-disappear": "peace_hidden",
    "peace-exhale": "peace_established",
    "perspective-culture": "culture_history",
    "perspective-nightlife": "culture_nightlife",
}
SUPPORTED_PATHS = set(EXPECTED_DEPTH_TO_PATH.values())

EVIDENCE_HEADERS = [
    "Destination",
    "Match path",
    "Review status",
    "Reviewed on",
    "Duration min hours",
    "Duration max hours",
    "Trip days",
    "Difficulty",
    "Technicality",
    "Remoteness",
    "Scenic variety",
    "Access mode",
    "Access minutes",
    "Natural payoff",
    "Seclusion",
    "Facilities",
    "Required walking",
    "Place scope",
    "Europe",
    "Historical depth",
    "Active venue count",
    "Nightlife area verified",
    "Late transport verified",
    "Legal access",
    "Evidence notes",
    "Evidence source URLs",
    "Hero media status",
    "Activity media status",
    "Editorial priority",
    "Editorial rationale",
    "Landscape tags",
    "Popularity",
    "Historical focus tags",
    "Night-out tags",
    "Filter descriptions",
]

DIFFICULTIES = {"Easy", "Moderate", "Hard", "Expert"}
TECHNICALITIES = {"Nontechnical", "Light scrambling", "Scrambling", "Protected", "Technical"}
REMOTENESS = {"Low", "Moderate", "High", "Very high", "Extreme"}
SCENIC_VARIETY = {"Limited", "Strong", "Exceptional"}
YES_NO = {"Yes", "No"}
HERO_MEDIA = {"Curated", "Dynamic", "Needs review"}
ACTIVITY_MEDIA = {"Curated distinct", "Dynamic unique variants", "Needs review"}
EDITORIAL_PRIORITIES = {"Featured", "Strong", "Supporting"}
LANDSCAPE_TAGS = {
    "Alpine peaks",
    "Glacier/snow",
    "Lakes/rivers/waterfalls",
    "Coast/islands",
    "Volcanic/geothermal",
    "Forest/canyon",
    "Village/cultural landscape",
}
HISTORICAL_FOCUS_TAGS = {"Ancient", "Faith", "War"}
NIGHT_OUT_TAGS = {"Bars · social", "Clubs · dancing"}
NIGHTLIFE_SCOPES = {"Compact", "District"}

EUROPE_COUNTRIES = {
    "Albania", "Andorra", "Armenia", "Austria", "Azerbaijan", "Belarus", "Belgium",
    "Bosnia and Herzegovina", "Bulgaria", "Croatia", "Cyprus", "Czechia", "Denmark",
    "Estonia", "Finland", "France", "Georgia", "Germany", "Greece", "Hungary",
    "Iceland", "Ireland", "Italy", "Kosovo", "Latvia", "Liechtenstein", "Lithuania",
    "Luxembourg", "Malta", "Moldova", "Monaco", "Montenegro", "Netherlands",
    "North Macedonia", "Norway", "Poland", "Portugal", "Romania", "San Marino",
    "Serbia", "Slovakia", "Slovenia", "Spain", "Sweden", "Switzerland", "Turkey",
    "Ukraine", "United Kingdom", "Vatican City",
}


def clean(value):
    return str(value).strip() if value is not None else ""


def number(value):
    if value is None or clean(value) == "":
        return None
    try:
        return float(value)
    except (TypeError, ValueError):
        return None


def whole_number(value):
    parsed = number(value)
    if parsed is None or not parsed.is_integer():
        return None
    return int(parsed)


def iso_date(value):
    if isinstance(value, datetime):
        return value.date()
    if isinstance(value, date):
        return value
    try:
        return date.fromisoformat(clean(value))
    except ValueError:
        return None


def urls(value):
    return [item.strip() for item in clean(value).splitlines() if item.strip()]


def comma_values(value):
    return [item.strip() for item in clean(value).split(",") if item.strip()]


def labeled_values(value):
    """Parse newline-delimited `Label: description` pairs used by result cards."""
    result = {}
    for line_number, line in enumerate(clean(value).splitlines(), start=1):
        if not line.strip():
            continue
        if ":" not in line:
            raise ValueError(f"line {line_number} must use `Label: description`")
        label, description = line.split(":", 1)
        label = label.strip()
        description = description.strip()
        if not label or not description:
            raise ValueError(f"line {line_number} must include both a label and description")
        if label in result:
            raise ValueError(f"duplicate label: {label}")
        result[label] = description
    return result


def validate_filter_descriptions(evidence, required_labels, category_label):
    try:
        descriptions = labeled_values(evidence.get("Filter descriptions"))
    except ValueError as error:
        return [f"{category_label} Filter descriptions are malformed: {error}"]
    allowed_labels = set(required_labels) | {"General 1", "General 2"}
    errors = []
    missing = sorted(set(required_labels) - set(descriptions))
    unsupported = sorted(set(descriptions) - allowed_labels)
    if missing:
        errors.append(f"{category_label} is missing Filter descriptions for: {missing}")
    if unsupported:
        errors.append(f"{category_label} contains unsupported Filter description labels: {unsupported}")
    if any(not 12 <= len(description) <= 80 for description in descriptions.values()):
        errors.append(f"{category_label} Filter descriptions must be 12–80 characters")
    return errors


def validate_featured_cap(priorities, category_label="Adventure Extreme"):
    """Return a publication error when Featured exceeds 20% of a ranked inventory."""
    normalized = [clean(value).lower() for value in priorities]
    featured_count = normalized.count("featured")
    cap = math.floor(len(normalized) * 0.20)
    if normalized and featured_count > cap:
        return (
            f"{category_label} has {featured_count} Featured destinations; "
            f"the 20% cap allows at most {cap}"
        )
    return None


def validate_editorial_fields(evidence, category_label):
    errors = []
    editorial_priority = clean(evidence.get("Editorial priority"))
    editorial_rationale = clean(evidence.get("Editorial rationale"))
    if editorial_priority not in EDITORIAL_PRIORITIES:
        errors.append(f"{category_label} Editorial priority must be Featured, Strong or Supporting")
    if len(editorial_rationale) < 40:
        errors.append(f"{category_label} Editorial rationale must be at least 40 characters")
    return errors


def validate_editorial_profile(evidence, category_label):
    """Validate editorial fields plus the landscape taxonomy used by Adventure and Peace."""
    errors = validate_editorial_fields(evidence, category_label)
    landscape_tags = comma_values(evidence.get("Landscape tags"))
    if not 1 <= len(landscape_tags) <= 3:
        errors.append(f"{category_label} requires one to three Landscape tags")
    elif len(landscape_tags) != len(set(landscape_tags)):
        errors.append(f"{category_label} Landscape tags cannot contain duplicates")
    else:
        unsupported_tags = sorted(set(landscape_tags) - LANDSCAPE_TAGS)
        if unsupported_tags:
            errors.append(f"{category_label} contains unsupported Landscape tags: {unsupported_tags}")
    return errors


def valid_url(value):
    try:
        parsed = urlparse(value)
        return parsed.scheme in {"http", "https"} and bool(parsed.netloc)
    except ValueError:
        return False


def country_is_europe(country):
    countries = [part.strip() for part in clean(country).split("/") if part.strip()]
    return bool(countries) and all(item in EUROPE_COUNTRIES for item in countries)


def validate_description(path, hook, things):
    errors = []
    hook = clean(hook)
    if len(hook) < 55:
        errors.append("One-line hook must be specific and at least 55 characters")
    if len(hook) > 320:
        errors.append("One-line hook must stay under 320 characters")
    if len(things) != 3:
        return errors
    if any(len(clean(item)) < 12 for item in things):
        errors.append("each Things to do suggestion must be at least 12 characters")
    normalized = [re.sub(r"[^a-z0-9]+", " ", clean(item).lower()).strip() for item in things]
    if len(set(normalized)) != 3:
        errors.append("Things to do suggestions must be independently worded")
    if path in {"culture_history", "culture_nightlife"}:
        itinerary = re.compile(r"\b(start (?:at|with|in)|then|next|after that|finish (?:at|with|in)|end (?:at|with|in))\b", re.I)
        if any(itinerary.search(item) for item in things):
            errors.append("Culture suggestions must be independent, not a prescribed itinerary")
    return errors


def validate_category_evidence(path, evidence, country=""):
    """Return publication-blocking errors for one destination/path evidence row."""
    errors = []
    if clean(evidence.get("Review status")) != "Pass":
        return ["Category Evidence review status must be Pass"]
    if not iso_date(evidence.get("Reviewed on")):
        errors.append("Reviewed on must be a valid YYYY-MM-DD date")
    if clean(evidence.get("Legal access")) != "Yes":
        errors.append("Legal access must be Yes")
    source_urls = urls(evidence.get("Evidence source URLs"))
    if not source_urls or any(not valid_url(url) for url in source_urls):
        errors.append("Evidence source URLs requires at least one valid http(s) URL")
    if not clean(evidence.get("Evidence notes")):
        errors.append("Evidence notes are required")
    for label in ("Evidence notes", "Editorial rationale", "Filter descriptions"):
        if "—" in clean(evidence.get(label)):
            errors.append(f"{label} must not contain an em dash")
    if clean(evidence.get("Hero media status")) not in {"Curated", "Dynamic"}:
        errors.append("Hero media status must be Curated or Dynamic")
    if clean(evidence.get("Activity media status")) not in {"Curated distinct", "Dynamic unique variants"}:
        errors.append("Activity media status must be Curated distinct or Dynamic unique variants")

    duration_min = number(evidence.get("Duration min hours"))
    duration_max = number(evidence.get("Duration max hours"))
    days = whole_number(evidence.get("Trip days"))
    difficulty = clean(evidence.get("Difficulty"))
    technicality = clean(evidence.get("Technicality"))
    remoteness = clean(evidence.get("Remoteness"))
    scenic = clean(evidence.get("Scenic variety"))

    ranked_labels = {
        "adventure_extreme": "Adventure Extreme",
        "adventure_standard": "Adventure Standard",
        "peace_hidden": "Peace Hidden",
        "peace_established": "Peace Established",
    }
    if path in ranked_labels:
        errors.extend(validate_editorial_profile(evidence, ranked_labels[path]))
    elif path == "culture_history":
        errors.extend(validate_editorial_fields(evidence, "Culture History"))
    elif path == "culture_nightlife":
        errors.extend(validate_editorial_fields(evidence, "Culture Nightlife"))

    if path.startswith("adventure_"):
        if difficulty not in DIFFICULTIES:
            errors.append("Difficulty must use an allowed value")
        if technicality not in TECHNICALITIES:
            errors.append("Technicality must use an allowed value")
        if remoteness not in REMOTENESS:
            errors.append("Remoteness must use an allowed value")
        if scenic not in {"Strong", "Exceptional"}:
            errors.append("Scenic variety must be Strong or Exceptional")
        if days is None:
            errors.append("Trip days must be a whole number")
        elif path == "adventure_extreme" and not 1 <= days <= 3:
            errors.append("Adventure Extreme must take 1–3 days")
        elif path == "adventure_standard" and days != 1:
            errors.append("Adventure Standard must return the same day")
        if days == 1:
            if duration_min is None or duration_max is None or duration_min <= 0 or duration_max < duration_min:
                errors.append("single-day adventures require a valid duration range")
            elif path == "adventure_extreme" and duration_max < 5:
                errors.append("Adventure Extreme day hikes must normally reach about 5 hours")
            elif path == "adventure_standard" and not (1 <= duration_min and duration_max <= 6):
                errors.append("Adventure Standard must fit within 1–6 hours")
        if path == "adventure_extreme":
            if difficulty not in {"Hard", "Expert"}:
                errors.append("Adventure Extreme difficulty must be Hard or Expert")
            if remoteness not in {"High", "Very high", "Extreme"}:
                errors.append("Adventure Extreme remoteness must be High, Very high or Extreme")
        else:
            if difficulty not in {"Easy", "Moderate"}:
                errors.append("Adventure Standard difficulty must be Easy or Moderate")
            if technicality not in {"Nontechnical", "Light scrambling"}:
                errors.append("Adventure Standard cannot require technical terrain or equipment")

    elif path == "peace_hidden":
        access_mode = clean(evidence.get("Access mode"))
        access_minutes = number(evidence.get("Access minutes"))
        if access_mode not in {"Walk", "Boat", "Kayak", "Water taxi", "Mixed"}:
            errors.append("Peace Hidden requires a supported short-access mode")
        if access_mode in {"Walk", "Mixed"} and (access_minutes is None or access_minutes > 60):
            errors.append("Peace Hidden walking access must normally be 60 minutes or less")
        if clean(evidence.get("Natural payoff")) != "Yes":
            errors.append("Peace Hidden requires a natural payoff")
        if clean(evidence.get("Seclusion")) not in {"High", "Very high"}:
            errors.append("Peace Hidden seclusion must be High or Very high")
        if clean(evidence.get("Place scope")) != "Exact natural site":
            errors.append("Peace Hidden must name an exact natural site")

    elif path == "peace_established":
        access_mode = clean(evidence.get("Access mode"))
        access_minutes = number(evidence.get("Access minutes"))
        if access_mode not in {"Public transport", "Ferry", "Taxi", "Mixed"}:
            errors.append("Peace Established requires easy public transport, ferry, taxi or mixed access")
        if access_minutes is None or access_minutes > 120:
            errors.append("Peace Established local access must normally take 120 minutes or less")
        if clean(evidence.get("Facilities")) not in {"Comfortable", "Full"}:
            errors.append("Peace Established requires comfortable facilities")
        if clean(evidence.get("Popularity")) not in {"Low", "High"}:
            errors.append("Peace Established popularity must be Low or High")
        if clean(evidence.get("Required walking")) not in {"None", "Easy"}:
            errors.append("Peace Established cannot require difficult walking")
        if clean(evidence.get("Place scope")) not in {"Town/village", "Waterfront", "Island"}:
            errors.append("Peace Established must name a precise comfortable base")

    elif path == "culture_history":
        if clean(evidence.get("Europe")) not in YES_NO:
            errors.append("Culture History Europe flag must be Yes or No")
        elif (clean(evidence.get("Europe")) == "Yes") != country_is_europe(country):
            errors.append("Culture History Europe flag must match the destination country")
        if clean(evidence.get("Place scope")) not in {"Town/village", "District", "Site complex"}:
            errors.append("Culture History must name a town, district or substantial site complex")
        if clean(evidence.get("Historical depth")) != "High":
            errors.append("Culture History requires high historical depth")
        focus_tags = comma_values(evidence.get("Historical focus tags"))
        if len(focus_tags) > 3:
            errors.append("Culture History allows up to three Historical focus tags")
        elif len(focus_tags) != len(set(focus_tags)):
            errors.append("Culture History Historical focus tags cannot contain duplicates")
        else:
            unsupported = sorted(set(focus_tags) - HISTORICAL_FOCUS_TAGS)
            if unsupported:
                errors.append(f"Culture History contains unsupported Historical focus tags: {unsupported}")
        errors.extend(validate_filter_descriptions(
            evidence,
            {clean(evidence.get("Place scope")), *focus_tags},
            "Culture History",
        ))

    elif path == "culture_nightlife":
        if clean(evidence.get("Europe")) not in YES_NO:
            errors.append("Culture Nightlife Europe flag must be Yes or No")
        elif (clean(evidence.get("Europe")) == "Yes") != country_is_europe(country):
            errors.append("Culture Nightlife Europe flag must match the destination country")
        nightlife_scope = clean(evidence.get("Place scope"))
        if nightlife_scope not in NIGHTLIFE_SCOPES:
            errors.append("Culture Nightlife Place scope must be Compact or District")
        venue_count = whole_number(evidence.get("Active venue count"))
        if venue_count is None or venue_count < 3:
            errors.append("Culture Nightlife requires at least three active venues")
        if clean(evidence.get("Nightlife area verified")) != "Yes":
            errors.append("Culture Nightlife requires a verified current nightlife area")
        if clean(evidence.get("Late transport verified")) != "Yes":
            errors.append("Culture Nightlife requires verified safe late transport")
        night_out_tags = comma_values(evidence.get("Night-out tags"))
        if not 1 <= len(night_out_tags) <= 2:
            errors.append("Culture Nightlife requires one or two Night-out tags")
        elif len(night_out_tags) != len(set(night_out_tags)):
            errors.append("Culture Nightlife Night-out tags cannot contain duplicates")
        else:
            unsupported = sorted(set(night_out_tags) - NIGHT_OUT_TAGS)
            if unsupported:
                errors.append(f"Culture Nightlife contains unsupported Night-out tags: {unsupported}")
        errors.extend(validate_filter_descriptions(
            evidence,
            {nightlife_scope, *night_out_tags},
            "Culture Nightlife",
        ))
    else:
        errors.append(f"unsupported category contract: {path}")
    return errors
