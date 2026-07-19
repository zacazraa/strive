import unittest
from pathlib import Path
import re

from scripts.kb_contract import EXPECTED_DEPTH_TO_PATH, validate_category_evidence, validate_description, validate_featured_cap


def base(**overrides):
    record = {
        "Review status": "Pass", "Reviewed on": "2026-07-19", "Legal access": "Yes",
        "Evidence notes": "Specific evidence supports this exact place and category.",
        "Evidence source URLs": "https://example.com/source", "Hero media status": "Curated",
        "Activity media status": "Curated distinct", "Duration min hours": 5,
        "Duration max hours": 7, "Trip days": 1, "Difficulty": "Hard",
        "Technicality": "Nontechnical", "Remoteness": "High", "Scenic variety": "Strong",
        "Editorial priority": "Strong",
        "Editorial rationale": "A sufficiently specific editorial explanation for this recommendation.",
        "Landscape tags": "Alpine peaks, Lakes/rivers/waterfalls",
    }
    record.update(overrides)
    return record


class CategoryContractTests(unittest.TestCase):
    def test_extreme_accepts_hard_five_hour_day(self):
        self.assertEqual(validate_category_evidence("adventure_extreme", base()), [])

    def test_extreme_accepts_three_day_remote_trek(self):
        evidence = base(**{"Trip days": 3, "Duration min hours": None, "Duration max hours": None})
        self.assertEqual(validate_category_evidence("adventure_extreme", evidence), [])

    def test_extreme_rejects_easy_or_longer_than_three_days(self):
        errors = validate_category_evidence("adventure_extreme", base(**{"Difficulty": "Moderate", "Trip days": 4}))
        self.assertTrue(any("1–3 days" in error for error in errors))
        self.assertTrue(any("Hard or Expert" in error for error in errors))

    def test_extreme_rejects_invalid_editorial_fields(self):
        errors = validate_category_evidence("adventure_extreme", base(**{
            "Editorial priority": "Best",
            "Editorial rationale": "Too short",
            "Landscape tags": "Alpine peaks, Alpine peaks, Desert",
        }))
        self.assertTrue(any("Editorial priority" in error for error in errors))
        self.assertTrue(any("at least 40 characters" in error for error in errors))
        self.assertTrue(any("cannot contain duplicates" in error for error in errors))

    def test_extreme_rejects_unknown_landscape_or_more_than_three(self):
        unknown = validate_category_evidence("adventure_extreme", base(**{"Landscape tags": "Desert"}))
        too_many = validate_category_evidence("adventure_extreme", base(**{
            "Landscape tags": "Alpine peaks, Glacier/snow, Coast/islands, Forest/canyon",
        }))
        self.assertTrue(any("unsupported Landscape tags" in error for error in unknown))
        self.assertTrue(any("one to three" in error for error in too_many))

    def test_featured_inventory_cap(self):
        self.assertIsNone(validate_featured_cap(["Featured"] * 2 + ["Strong"] * 8))
        error = validate_featured_cap(["Featured"] * 3 + ["Strong"] * 7)
        self.assertIn("allows at most 2", error)
        standard_error = validate_featured_cap(["Featured"] * 4 + ["Strong"] * 14, "Adventure Standard")
        self.assertIn("Adventure Standard", standard_error)
        self.assertIn("allows at most 3", standard_error)

    def test_standard_contract(self):
        evidence = base(**{"Duration min hours": 2, "Duration max hours": 6, "Difficulty": "Moderate", "Remoteness": "Moderate"})
        self.assertEqual(validate_category_evidence("adventure_standard", evidence), [])
        evidence["Technicality"] = "Protected"
        self.assertTrue(validate_category_evidence("adventure_standard", evidence))

    def test_standard_requires_editorial_profile(self):
        evidence = base(**{"Editorial priority": "", "Editorial rationale": "", "Landscape tags": ""})
        errors = validate_category_evidence("adventure_standard", evidence)
        self.assertTrue(any("Editorial priority" in error for error in errors))
        self.assertTrue(any("Editorial rationale" in error for error in errors))
        self.assertTrue(any("Landscape tags" in error for error in errors))

    def test_hidden_contract(self):
        evidence = base(**{"Access mode": "Walk", "Access minutes": 45, "Natural payoff": "Yes", "Seclusion": "High", "Place scope": "Exact natural site"})
        self.assertEqual(validate_category_evidence("peace_hidden", evidence), [])
        evidence["Access minutes"] = 90
        self.assertTrue(validate_category_evidence("peace_hidden", evidence))

    def test_hidden_accepts_documented_water_access(self):
        evidence = base(**{"Access mode": "Water taxi", "Access minutes": 25, "Natural payoff": "Yes", "Seclusion": "Very high", "Place scope": "Exact natural site"})
        self.assertEqual(validate_category_evidence("peace_hidden", evidence), [])

    def test_hidden_requires_editorial_profile(self):
        evidence = base(**{
            "Access mode": "Walk", "Access minutes": 20, "Natural payoff": "Yes",
            "Seclusion": "High", "Place scope": "Exact natural site",
            "Editorial priority": "", "Editorial rationale": "", "Landscape tags": "",
        })
        errors = validate_category_evidence("peace_hidden", evidence)
        self.assertTrue(any("Peace Hidden Editorial priority" in error for error in errors))
        self.assertTrue(any("Peace Hidden Editorial rationale" in error for error in errors))
        self.assertTrue(any("Peace Hidden requires one to three Landscape tags" in error for error in errors))

    def test_established_contract(self):
        evidence = base(**{"Access mode": "Public transport", "Access minutes": 40, "Facilities": "Comfortable", "Popularity": "Low", "Required walking": "Easy", "Place scope": "Town/village"})
        self.assertEqual(validate_category_evidence("peace_established", evidence), [])

    def test_established_requires_popularity(self):
        evidence = base(**{"Access mode": "Ferry", "Access minutes": 40, "Facilities": "Comfortable", "Popularity": "", "Required walking": "Easy", "Place scope": "Town/village"})
        self.assertTrue(any("popularity" in error for error in validate_category_evidence("peace_established", evidence)))

    def test_peace_featured_cap_uses_category_label(self):
        error = validate_featured_cap(["Featured"] * 3 + ["Strong"] * 9, "Peace Established")
        self.assertIn("Peace Established", error)
        self.assertIn("allows at most 2", error)

    def test_history_contract(self):
        evidence = base(**{"Europe": "Yes", "Place scope": "District", "Historical depth": "High", "Historical focus tags": "Ancient, Faith", "Filter descriptions": "District: Preserved historic district\nAncient: Visible Roman foundations\nFaith: Medieval religious heritage"})
        self.assertEqual(validate_category_evidence("culture_history", evidence, "Czechia"), [])
        self.assertTrue(validate_category_evidence("culture_history", evidence, "Japan"))

    def test_history_rejects_unknown_focus(self):
        evidence = base(**{"Europe": "Yes", "Place scope": "District", "Historical depth": "High", "Historical focus tags": "Trade", "Filter descriptions": "District: Preserved historic district\nTrade: Historic trading heritage"})
        self.assertTrue(any("unsupported Historical focus" in error for error in validate_category_evidence("culture_history", evidence, "Czechia")))

    def test_filter_descriptions_reject_malformed_and_duplicate_labels(self):
        common = {
            "Europe": "Yes", "Place scope": "District", "Historical depth": "High",
            "Historical focus tags": "Ancient",
        }
        malformed = base(**common, **{"Filter descriptions": "District: Preserved center\nAncient without separator"})
        duplicate = base(**common, **{"Filter descriptions": "District: Preserved center\nAncient: Roman remains\nAncient: Older remains"})
        self.assertTrue(any("malformed" in error for error in validate_category_evidence("culture_history", malformed, "Czechia")))
        self.assertTrue(any("duplicate label" in error for error in validate_category_evidence("culture_history", duplicate, "Czechia")))

    def test_nightlife_contract(self):
        evidence = base(**{"Europe": "Yes", "Place scope": "Compact", "Active venue count": 4, "Nightlife area verified": "Yes", "Late transport verified": "Yes", "Night-out tags": "Bars · social, Clubs · dancing", "Filter descriptions": "Bars · social: Closely grouped social bars\nClubs · dancing: Multi-room dance venues\nCompact: Easy-to-hop street cluster"})
        self.assertEqual(validate_category_evidence("culture_nightlife", evidence, "Czechia"), [])
        evidence["Active venue count"] = 2
        evidence["Late transport verified"] = "No"
        errors = validate_category_evidence("culture_nightlife", evidence, "Czechia")
        self.assertTrue(any("three active venues" in error for error in errors))
        self.assertTrue(any("late transport" in error for error in errors))

    def test_nightlife_rejects_unapproved_options(self):
        evidence = base(**{"Europe": "Yes", "Place scope": "Popular", "Active venue count": 4, "Nightlife area verified": "Yes", "Late transport verified": "Yes", "Night-out tags": "Live · alternative", "Filter descriptions": "Live · alternative: Alternative live venues\nPopular: Popular nightlife area"})
        errors = validate_category_evidence("culture_nightlife", evidence, "Czechia")
        self.assertTrue(any("unsupported Night-out" in error for error in errors))
        self.assertTrue(any("Compact or District" in error for error in errors))

    def test_publication_evidence_is_mandatory(self):
        evidence = base(**{"Review status": "Needs review", "Evidence source URLs": ""})
        self.assertEqual(validate_category_evidence("adventure_extreme", evidence), ["Category Evidence review status must be Pass"])

    def test_culture_description_rejects_itinerary_language(self):
        errors = validate_description("culture_nightlife", "A specific nightlife district with current venues, student energy and reliable late transport.", ["Start at the neighborhood pub", "Then visit the underground bar", "Dance at the late club"])
        self.assertTrue(any("not a prescribed itinerary" in error for error in errors))

    def test_runtime_depth_mapping_matches_contract(self):
        source = (Path(__file__).parents[1] / "src" / "engine" / "kb.ts").read_text()
        mapping_block = re.search(r"const DEPTH_TO_PATH[^=]*=\s*\{(.*?)\};", source, re.S)
        self.assertIsNotNone(mapping_block)
        found = dict(re.findall(r'"([^"]+)"\s*:\s*"([^"]+)"', mapping_block.group(1)))
        self.assertEqual(found, EXPECTED_DEPTH_TO_PATH)


if __name__ == "__main__":
    unittest.main()
