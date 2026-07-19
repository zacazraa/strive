import assert from "node:assert/strict";
import test from "node:test";
import {
  emptyEstablishedRefinements,
  emptyHiddenRefinements,
  rankEstablishedPlaces,
  rankHiddenPlaces,
} from "../src/engine/peaceRecommendation";
import type {
  DiscoveredPlace,
  PeaceEstablishedRecommendationProfile,
  PeaceHiddenRecommendationProfile,
} from "../src/types";

function basePlace(name: string, country: string): Omit<DiscoveredPlace, "kb" | "matchPath"> {
  return {
    id: name.toLowerCase().replaceAll(" ", "-"), name, country, tagline: "A test place.", lat: 0, lon: 0,
    gateway: null, distanceFromOriginKm: 100, estimatedTravelHours: 2, fitReasons: [],
  };
}

function hiddenPlace(name: string, overrides: Partial<PeaceHiddenRecommendationProfile> = {}, country = "Testland", verified = "2026-07-19"): DiscoveredPlace {
  const profile: PeaceHiddenRecommendationProfile = {
    accessMode: "Walk", accessMinutes: 20, seclusion: "High", landscapeTags: ["Coast/islands"],
    editorialPriority: "strong", editorialRationale: "A sufficiently detailed rationale for this hidden place.", ...overrides,
  };
  return {
    ...basePlace(name, country), matchPath: "peace_hidden",
    kb: {
      id: name, name, country, coords: { lat: 0, lon: 0 }, blurb: "A test place.", thingsToDo: ["One thing here", "Second thing here", "Third thing here"],
      matchPaths: ["peace_hidden"], gatewayIata: "JFK", arrivalSteps: "Approx. 1 hr by train", access: "moderate",
      dailyBudget: { low: 1, high: 2, currency: "USD" }, tourismLevel: "Low", cashEssential: "Useful, not essential",
      primaryLanguage: "English", safetyLevel: "Level 1 — Normal precautions",
      finalTransfer: { mode: "Boat", costLow: 0, costHigh: 1, currency: "USD", timeEstimate: "20 min" },
      recommendationProfiles: { peace_hidden: profile }, research: { status: "verified", lastVerified: verified },
      routeEvidence: { type: "official", notes: "Test", sources: ["https://example.com"] }, sourceUrl: "https://example.com",
    },
  };
}

function establishedPlace(name: string, overrides: Partial<PeaceEstablishedRecommendationProfile> = {}, country = "Testland", verified = "2026-07-19"): DiscoveredPlace {
  const profile: PeaceEstablishedRecommendationProfile = {
    accessMode: "Public transport", accessMinutes: 30, facilities: "Comfortable", requiredWalking: "Easy",
    popularity: "Low", placeScope: "Town/village", landscapeTags: ["Lakes/rivers/waterfalls"], editorialPriority: "strong",
    editorialRationale: "A sufficiently detailed rationale for this established place.", ...overrides,
  };
  return {
    ...basePlace(name, country), matchPath: "peace_established",
    kb: {
      id: name, name, country, coords: { lat: 0, lon: 0 }, blurb: "A test place.", thingsToDo: ["One thing here", "Second thing here", "Third thing here"],
      matchPaths: ["peace_established"], gatewayIata: "JFK", arrivalSteps: "Approx. 1 hr by train", access: "easy",
      dailyBudget: { low: 1, high: 2, currency: "USD" }, tourismLevel: "Low", cashEssential: "Not essential",
      primaryLanguage: "English", safetyLevel: "Level 1 — Normal precautions",
      finalTransfer: { mode: "Train", costLow: 0, costHigh: 1, currency: "USD", timeEstimate: "30 min" },
      recommendationProfiles: { peace_established: profile }, research: { status: "verified", lastVerified: verified },
      routeEvidence: { type: "official", notes: "Test", sources: ["https://example.com"] }, sourceUrl: "https://example.com",
    },
  };
}

test("Hidden access selections use OR and combine with seclusion using AND", () => {
  const places = [
    hiddenPlace("Walk high"),
    hiddenPlace("Boat very high", { accessMode: "Boat", accessMinutes: null, seclusion: "Very high" }),
    hiddenPlace("Walk very high", { seclusion: "Very high" }),
  ];
  const accessOr = rankHiddenPlaces(places, { access: ["walk", "water"], seclusion: [] });
  assert.equal(accessOr.length, 3);
  const combined = rankHiddenPlaces(places, { access: ["water"], seclusion: ["very-high"] });
  assert.deepEqual(combined.map(({ name }) => name), ["Boat very high"]);
});

test("Established access and popularity mappings are path-specific", () => {
  const places = [
    establishedPlace("Transit low"),
    establishedPlace("Ferry high", { accessMode: "Ferry", popularity: "High" }),
    establishedPlace("Taxi low", { accessMode: "Taxi" }),
    establishedPlace("Mixed high", { accessMode: "Mixed", popularity: "High" }),
  ];
  assert.deepEqual(rankEstablishedPlaces(places, { access: ["public-transport"], popularity: ["high"] }).map(({ name }) => name), ["Ferry high", "Mixed high"]);
  assert.deepEqual(rankEstablishedPlaces(places, { access: ["taxi"], popularity: [] }).map(({ name }) => name), ["Taxi low"]);
});

test("Peace rankings are deterministic and preserve editorial tiers", () => {
  const places = [hiddenPlace("Supporting", { editorialPriority: "supporting" }), hiddenPlace("Featured", { editorialPriority: "featured" }), hiddenPlace("Strong")];
  const first = rankHiddenPlaces(places, emptyHiddenRefinements()).map(({ name }) => name);
  const second = rankHiddenPlaces([...places].reverse(), emptyHiddenRefinements()).map(({ name }) => name);
  assert.deepEqual(first, ["Featured", "Strong", "Supporting"]);
  assert.deepEqual(second, first);
});

test("Peace tie-breaking uses verification date then name", () => {
  const places = [establishedPlace("Zulu", {}, "Same", "2026-07-18"), establishedPlace("Beta", {}, "Same"), establishedPlace("Alpha", {}, "Same")];
  assert.deepEqual(rankEstablishedPlaces(places, emptyEstablishedRefinements()).map(({ name }) => name), ["Alpha", "Beta", "Zulu"]);
});

test("Peace fit explanations stay concise and useful", () => {
  const [hidden] = rankHiddenPlaces([hiddenPlace("Hidden", { accessMinutes: 45, seclusion: "Very high" })], emptyHiddenRefinements());
  const [established] = rankEstablishedPlaces([establishedPlace("Established", { accessMode: "Ferry", popularity: "High" })], emptyEstablishedRefinements());
  assert.deepEqual(hidden.fitReasons, ["45 min walk", "Coast/islands", "Hidden setting"]);
  assert.deepEqual(established.fitReasons, ["Public transport access", "Lakes/rivers/waterfalls", "High popularity"]);
});
