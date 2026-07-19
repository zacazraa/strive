import assert from "node:assert/strict";
import test from "node:test";
import {
  emptyHistoryRefinements,
  emptyNightlifeRefinements,
  rankHistoryPlaces,
  rankNightlifePlaces,
} from "../src/engine/cultureRecommendation";
import type {
  CultureHistoryRecommendationProfile,
  CultureNightlifeRecommendationProfile,
  DiscoveredPlace,
} from "../src/types";

function basePlace(name: string, country: string): Omit<DiscoveredPlace, "kb" | "matchPath"> {
  return {
    id: name.toLowerCase().replaceAll(" ", "-"), name, country, tagline: "A test place.", lat: 0, lon: 0,
    gateway: null, distanceFromOriginKm: 100, estimatedTravelHours: 2, fitReasons: [],
  };
}

function historyPlace(name: string, overrides: Partial<CultureHistoryRecommendationProfile> = {}, country = "Testland", verified = "2026-07-19"): DiscoveredPlace {
  const profile: CultureHistoryRecommendationProfile = {
    setting: "District", focusTags: ["Faith"], editorialPriority: "strong",
    filterDescriptions: { District: "Living historic quarter", Faith: "Religious heritage sites" },
    editorialRationale: "A sufficiently detailed rationale for this history place.", ...overrides,
  };
  return {
    ...basePlace(name, country), matchPath: "culture_history",
    kb: {
      id: name, name, country, coords: { lat: 0, lon: 0 }, blurb: "A test place.", thingsToDo: ["One thing here", "Second thing here", "Third thing here"],
      matchPaths: ["culture_history"], gatewayIata: "JFK", arrivalSteps: "Approx. 1 hr by train", access: "easy",
      dailyBudget: { low: 1, high: 2, currency: "USD" }, tourismLevel: "Moderate", cashEssential: "Not essential",
      primaryLanguage: "English", safetyLevel: "Level 1 — Normal precautions",
      finalTransfer: { mode: "Train", costLow: 0, costHigh: 1, currency: "USD", timeEstimate: "20 min" },
      recommendationProfiles: { culture_history: profile }, research: { status: "verified", lastVerified: verified },
      routeEvidence: { type: "official", notes: "Test", sources: ["https://example.com"] }, sourceUrl: "https://example.com",
    },
  };
}

function nightlifePlace(name: string, overrides: Partial<CultureNightlifeRecommendationProfile> = {}, country = "Testland", verified = "2026-07-19"): DiscoveredPlace {
  const profile: CultureNightlifeRecommendationProfile = {
    nightOutTags: ["Bars · social"], layout: "Compact", editorialPriority: "strong",
    filterDescriptions: { "Bars · social": "Closely grouped social bars", Compact: "Easy-to-hop venue cluster" },
    editorialRationale: "A sufficiently detailed rationale for this nightlife place.", ...overrides,
  };
  return {
    ...basePlace(name, country), matchPath: "culture_nightlife",
    kb: {
      id: name, name, country, coords: { lat: 0, lon: 0 }, blurb: "A test place.", thingsToDo: ["One thing here", "Second thing here", "Third thing here"],
      matchPaths: ["culture_nightlife"], gatewayIata: "JFK", arrivalSteps: "Approx. 1 hr by train", access: "easy",
      dailyBudget: { low: 1, high: 2, currency: "USD" }, tourismLevel: "Moderate", cashEssential: "Not essential",
      primaryLanguage: "English", safetyLevel: "Level 1 — Normal precautions",
      finalTransfer: { mode: "Train", costLow: 0, costHigh: 1, currency: "USD", timeEstimate: "20 min" },
      recommendationProfiles: { culture_nightlife: profile }, research: { status: "verified", lastVerified: verified },
      routeEvidence: { type: "official", notes: "Test", sources: ["https://example.com"] }, sourceUrl: "https://example.com",
    },
  };
}

test("History settings and focus tags combine with OR within groups and AND across groups", () => {
  const places = [
    historyPlace("District faith"),
    historyPlace("Town ancient", { setting: "Town/village", focusTags: ["Ancient"] }),
    historyPlace("Site war", { setting: "Site complex", focusTags: ["War"] }),
  ];
  assert.deepEqual(rankHistoryPlaces(places, { settings: ["town-village", "site-complex"], focuses: [] }).map(({ name }) => name).sort(), ["Site war", "Town ancient"]);
  assert.deepEqual(rankHistoryPlaces(places, { settings: ["site-complex"], focuses: ["War"] }).map(({ name }) => name), ["Site war"]);
});

test("Night-out tags overlap while area layout remains independently selectable", () => {
  const places = [
    nightlifePlace("Compact bars"),
    nightlifePlace("District clubs", { nightOutTags: ["Clubs · dancing"], layout: "District" }),
    nightlifePlace("Compact both", { nightOutTags: ["Bars · social", "Clubs · dancing"] }),
  ];
  assert.deepEqual(rankNightlifePlaces(places, { nightOut: ["clubs-dancing"], layouts: ["compact"] }).map(({ name }) => name), ["Compact both"]);
  assert.equal(rankNightlifePlaces(places, { nightOut: ["bars-social", "clubs-dancing"], layouts: [] }).length, 3);
});

test("Culture rankings are deterministic and preserve editorial tiers", () => {
  const places = [historyPlace("Supporting", { editorialPriority: "supporting" }), historyPlace("Featured", { editorialPriority: "featured" }), historyPlace("Strong")];
  const first = rankHistoryPlaces(places, emptyHistoryRefinements()).map(({ name }) => name);
  const second = rankHistoryPlaces([...places].reverse(), emptyHistoryRefinements()).map(({ name }) => name);
  assert.deepEqual(first, ["Featured", "Strong", "Supporting"]);
  assert.deepEqual(second, first);
});

test("Culture fit explanations prioritize contextual descriptions for selected filters", () => {
  const historyProfile = {
    setting: "Town/village" as const,
    focusTags: ["Ancient", "Faith"] as ("Ancient" | "Faith")[],
    filterDescriptions: { "Town/village": "Preserved historical town", Ancient: "Visible Roman foundations", Faith: "Medieval religious complex" },
  };
  const nightlifeProfile = {
    nightOutTags: ["Bars · social", "Clubs · dancing"] as ("Bars · social" | "Clubs · dancing")[],
    layout: "Compact" as const,
    filterDescriptions: { "Bars · social": "Courtyard bars for groups", "Clubs · dancing": "Multi-room dance venues", Compact: "Walkable single-street cluster" },
  };
  const [history] = rankHistoryPlaces([historyPlace("History", historyProfile)], { settings: [], focuses: ["Faith"] });
  const [nightlife] = rankNightlifePlaces([nightlifePlace("Night", nightlifeProfile)], { nightOut: ["clubs-dancing"], layouts: [] });
  assert.deepEqual(history.fitReasons, ["Medieval religious complex", "Preserved historical town", "Visible Roman foundations"]);
  assert.deepEqual(nightlife.fitReasons, ["Multi-room dance venues", "Courtyard bars for groups", "Walkable single-street cluster"]);
});

test("History places may remain useful without a forced focus tag", () => {
  const place = historyPlace("Setting only", { focusTags: [], filterDescriptions: { District: "Conserved historic district" } });
  assert.equal(rankHistoryPlaces([place], emptyHistoryRefinements()).length, 1);
  assert.equal(rankHistoryPlaces([place], { settings: [], focuses: ["War"] }).length, 0);
});
