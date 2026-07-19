import assert from "node:assert/strict";
import test from "node:test";
import { emptyStandardRefinements, rankStandardPlaces } from "../src/engine/standardRecommendation";
import type { AdventureStandardRecommendationProfile, DiscoveredPlace } from "../src/types";

function place(name: string, overrides: Partial<AdventureStandardRecommendationProfile> = {}, country = "Testland", verified = "2026-07-19"): DiscoveredPlace {
  const profile: AdventureStandardRecommendationProfile = {
    durationMinHours: 3,
    durationMaxHours: 4,
    difficulty: "Moderate",
    remoteness: "Moderate",
    scenicVariety: "Strong",
    landscapeTags: ["Alpine peaks"],
    editorialPriority: "strong",
    editorialRationale: "A sufficiently detailed editorial rationale for this Standard route.",
    ...overrides,
  };
  return {
    id: name.toLowerCase().replaceAll(" ", "-"), name, country, tagline: "A test route.", lat: 0, lon: 0,
    gateway: null, matchPath: "adventure_standard", distanceFromOriginKm: 100, estimatedTravelHours: 2, fitReasons: [],
    kb: {
      id: name, name, country, coords: { lat: 0, lon: 0 }, blurb: "A test route.", thingsToDo: ["One", "Two", "Three"],
      matchPaths: ["adventure_standard"], gatewayIata: "JFK", arrivalSteps: "Approx. 1 hr by train", access: "moderate",
      dailyBudget: { low: 1, high: 2, currency: "USD" }, tourismLevel: "Moderate", cashEssential: "Useful, not essential",
      primaryLanguage: "English", safetyLevel: "Level 1 — Normal precautions",
      finalTransfer: { mode: "Train", costLow: 0, costHigh: 1, currency: "USD", timeEstimate: "1 hr" },
      recommendationProfiles: { adventure_standard: profile }, research: { status: "verified", lastVerified: verified },
      routeEvidence: { type: "official", notes: "Test", sources: ["https://example.com"] }, sourceUrl: "https://example.com",
    },
  };
}

test("Standard duration separates short and longer hikes", () => {
  const places = [place("Short", { durationMinHours: 2, durationMaxHours: 4 }), place("Longer", { durationMinHours: 5, durationMaxHours: 6 })];
  assert.deepEqual(rankStandardPlaces(places, { ...emptyStandardRefinements(), durations: ["short"] }).map(({ name }) => name), ["Short"]);
  assert.deepEqual(rankStandardPlaces(places, { ...emptyStandardRefinements(), durations: ["longer"] }).map(({ name }) => name), ["Longer"]);
});

test("Standard remoteness maps Low to Accessible and Moderate to More remote", () => {
  const places = [place("Accessible", { remoteness: "Low" }), place("High", { remoteness: "Moderate" })];
  assert.deepEqual(rankStandardPlaces(places, { ...emptyStandardRefinements(), remoteness: ["accessible"] }).map(({ name }) => name), ["Accessible"]);
  assert.deepEqual(rankStandardPlaces(places, { ...emptyStandardRefinements(), remoteness: ["more-remote"] }).map(({ name }) => name), ["High"]);
});

test("Standard refinement groups combine with AND", () => {
  const places = [
    place("Match", { durationMinHours: 2, durationMaxHours: 4, remoteness: "Low" }),
    place("Wrong duration", { durationMinHours: 5, durationMaxHours: 6, remoteness: "Low" }),
    place("Wrong setting", { durationMinHours: 2, durationMaxHours: 4, remoteness: "Moderate" }),
  ];
  const refinements = { durations: ["short"] as const, remoteness: ["accessible"] as const };
  assert.deepEqual(rankStandardPlaces(places, refinements).map(({ name }) => name), ["Match"]);
});

test("Standard ranking is deterministic and keeps editorial tier precedence", () => {
  const places = [
    place("Supporting", { editorialPriority: "supporting" }),
    place("Featured", { editorialPriority: "featured" }),
    place("Strong", { editorialPriority: "strong" }),
  ];
  const first = rankStandardPlaces(places, emptyStandardRefinements()).map(({ name }) => name);
  const second = rankStandardPlaces([...places].reverse(), emptyStandardRefinements()).map(({ name }) => name);
  assert.deepEqual(first, ["Featured", "Strong", "Supporting"]);
  assert.deepEqual(second, first);
});

test("Standard tie-breaking uses scenic variety, verification date and name", () => {
  const places = [
    place("Zulu", { scenicVariety: "Strong" }, "Same", "2026-07-19"),
    place("Alpha", { scenicVariety: "Exceptional" }, "Same", "2026-07-18"),
    place("Beta", { scenicVariety: "Exceptional" }, "Same", "2026-07-19"),
  ];
  assert.deepEqual(rankStandardPlaces(places, emptyStandardRefinements()).map(({ name }) => name), ["Beta", "Alpha", "Zulu"]);
});

test("Standard fit explanations stay concise and path-specific", () => {
  const [ranked] = rankStandardPlaces([place("Fit", { durationMinHours: 3, durationMaxHours: 4, remoteness: "Low", landscapeTags: ["Forest/canyon"] })], emptyStandardRefinements());
  assert.deepEqual(ranked.fitReasons, ["3–4 hr hike", "Forest/canyon", "Accessible setting"]);
});
