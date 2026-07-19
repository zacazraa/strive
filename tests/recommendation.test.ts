import assert from "node:assert/strict";
import test from "node:test";
import {
  emptyExtremeRefinements,
  EXTREME_DIFFICULTY_OPTIONS,
  EXTREME_REMOTENESS_OPTIONS,
  rankExtremePlaces,
} from "../src/engine/recommendation";
import type {
  AdventureExtremeRecommendationProfile,
  DiscoveredPlace,
  EditorialPriority,
} from "../src/types";

function place(name: string, overrides: Partial<AdventureExtremeRecommendationProfile> = {}, country = "Testland", verified = "2026-07-19"): DiscoveredPlace {
  const profile: AdventureExtremeRecommendationProfile = {
    durationMinHours: 8,
    durationMaxHours: 10,
    tripDays: 1,
    difficulty: "Hard",
    technicality: "Nontechnical",
    remoteness: "High",
    scenicVariety: "Strong",
    landscapeTags: ["Alpine peaks"],
    editorialPriority: "strong",
    editorialRationale: "A sufficiently detailed editorial rationale for the test destination.",
    ...overrides,
  };
  return {
    id: name.toLowerCase().replaceAll(" ", "-"),
    name,
    country,
    tagline: "A test destination.",
    lat: 0,
    lon: 0,
    gateway: null,
    matchPath: "adventure_extreme",
    distanceFromOriginKm: 100,
    estimatedTravelHours: 2,
    fitReasons: [],
    kb: {
      id: name,
      name,
      country,
      coords: { lat: 0, lon: 0 },
      blurb: "A test destination.",
      thingsToDo: ["One", "Two", "Three"],
      matchPaths: ["adventure_extreme"],
      gatewayIata: "JFK",
      arrivalSteps: "Approx. 1 hr by train",
      access: "hard",
      dailyBudget: { low: 1, high: 2, currency: "USD" },
      tourismLevel: "Low",
      cashEssential: "Useful, not essential",
      primaryLanguage: "English",
      safetyLevel: "Level 1 — Normal precautions",
      finalTransfer: { mode: "Train", costLow: 0, costHigh: 1, currency: "USD", timeEstimate: "1 hr" },
      recommendationProfiles: { adventure_extreme: profile },
      research: { status: "verified", lastVerified: verified },
      routeEvidence: { type: "official", notes: "Test", sources: ["https://example.com"] },
      sourceUrl: "https://example.com",
    },
  };
}

test("Extreme exposes the canonical difficulty and remoteness options", () => {
  assert.deepEqual(EXTREME_DIFFICULTY_OPTIONS.map(({ id }) => id), ["Hard", "Expert"]);
  assert.deepEqual(EXTREME_REMOTENESS_OPTIONS.map(({ id }) => id), ["high", "extreme"]);
});

test("duration separates day hikes and multi-day hikes with within-group OR", () => {
  const places = [
    place("Seven", { durationMinHours: 5, durationMaxHours: 7 }),
    place("Eight", { durationMinHours: 8, durationMaxHours: 10 }),
    place("Eleven", { durationMinHours: 11, durationMaxHours: 12 }),
    place("Two day", { durationMinHours: null, durationMaxHours: null, tripDays: 2 }),
    place("Three day", { durationMinHours: null, durationMaxHours: null, tripDays: 3 }),
  ];
  const dayHikes = rankExtremePlaces(places, { ...emptyExtremeRefinements(), durations: ["day-hike"] });
  const multiDay = rankExtremePlaces(places, { ...emptyExtremeRefinements(), durations: ["multi-day"] });
  const either = rankExtremePlaces(places, { ...emptyExtremeRefinements(), durations: ["day-hike", "multi-day"] });
  assert.deepEqual(dayHikes.map(({ name }) => name).sort(), ["Eight", "Eleven", "Seven"]);
  assert.deepEqual(multiDay.map(({ name }) => name).sort(), ["Three day", "Two day"]);
  assert.equal(either.length, 5);
});

test("different refinement groups combine with AND", () => {
  const places = [
    place("Match", { tripDays: 2, durationMinHours: null, durationMaxHours: null, difficulty: "Expert", remoteness: "Extreme" }),
    place("Wrong difficulty", { tripDays: 2, durationMinHours: null, durationMaxHours: null, difficulty: "Hard", remoteness: "Extreme" }),
    place("Wrong duration", { difficulty: "Expert", remoteness: "Extreme" }),
  ];
  const refinements = {
    ...emptyExtremeRefinements(),
    durations: ["multi-day"] as const,
    difficulties: ["Expert"] as const,
    remoteness: ["extreme"] as const,
  };
  assert.deepEqual(rankExtremePlaces(places, refinements).map(({ name }) => name), ["Match"]);
});

test("remoteness presents High separately and groups Very high with Extreme", () => {
  const places = [
    place("High", { remoteness: "High" }),
    place("Very high", { remoteness: "Very high" }),
    place("Extreme", { remoteness: "Extreme" }),
  ];
  const high = rankExtremePlaces(places, { ...emptyExtremeRefinements(), remoteness: ["high"] });
  const extreme = rankExtremePlaces(places, { ...emptyExtremeRefinements(), remoteness: ["extreme"] });
  assert.deepEqual(high.map(({ name }) => name), ["High"]);
  assert.deepEqual(extreme.map(({ name }) => name).sort(), ["Extreme", "Very high"]);
});

test("ranking is deterministic and preserves editorial tier precedence", () => {
  const priorities: [string, EditorialPriority][] = [["Supporting", "supporting"], ["Featured", "featured"], ["Strong", "strong"]];
  const places = priorities.map(([name, editorialPriority]) => place(name, { editorialPriority }));
  const first = rankExtremePlaces(places, emptyExtremeRefinements()).map(({ name }) => name);
  const second = rankExtremePlaces([...places].reverse(), emptyExtremeRefinements()).map(({ name }) => name);
  assert.deepEqual(first, ["Featured", "Strong", "Supporting"]);
  assert.deepEqual(second, first);
});

test("scenic variety, recency and name break ties in order", () => {
  const places = [
    place("Zulu", { landscapeTags: ["Glacier/snow"], scenicVariety: "Strong" }, "Same", "2026-07-18"),
    place("Alpha", { landscapeTags: ["Glacier/snow"], scenicVariety: "Exceptional" }, "Same", "2026-07-17"),
    place("Beta", { landscapeTags: ["Glacier/snow"], scenicVariety: "Exceptional" }, "Same", "2026-07-19"),
  ];
  assert.deepEqual(rankExtremePlaces(places, emptyExtremeRefinements()).map(({ name }) => name), ["Beta", "Alpha", "Zulu"]);
});

test("the first 12 favor country and primary-landscape diversity without crossing tiers", () => {
  const featured = place("Featured", { editorialPriority: "featured" }, "Repeated");
  const strong = [
    place("A repeated", {}, "Repeated"),
    place("B repeated", {}, "Repeated"),
    place("Z new country", {}, "Different"),
    place("Y new landscape", { landscapeTags: ["Forest/canyon"] }, "Repeated"),
  ];
  const supporting = place("Supporting", { editorialPriority: "supporting" }, "Third");
  const ranked = rankExtremePlaces([supporting, ...strong, featured], emptyExtremeRefinements());
  assert.equal(ranked[0].name, "Featured");
  assert.ok(ranked.slice(1, 3).some(({ name }) => name === "Z new country"));
  assert.ok(ranked.slice(1, 3).some(({ name }) => name === "Y new landscape"));
  assert.equal(ranked.at(-1)?.name, "Supporting");
});

test("fit explanations remain plain-language and limited to three", () => {
  const [ranked] = rankExtremePlaces([
    place("Fit", { durationMinHours: 8, durationMaxHours: 10, landscapeTags: ["Glacier/snow"], remoteness: "Very high" }),
  ], emptyExtremeRefinements());
  assert.deepEqual(ranked.fitReasons, ["8–10 hr day", "Glacier/snow", "Very high remoteness"]);
});
