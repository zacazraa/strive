import assert from "node:assert/strict";
import test from "node:test";
import { getRangeAvailability, searchKb } from "../src/engine/kb";
import { TRAVEL_RANGES } from "../src/data/filters";
import { formatRangeDistance, RANGE_KM } from "../src/engine/range";
import type { Depth, Desire, Filters, MatchPath, TravelRange } from "../src/types";

const ranges: TravelRange[] = ["nearby", "regional", "continent", "worldwide"];

test("range filters derive their limits and display copy from the search thresholds", () => {
  const byId = Object.fromEntries(TRAVEL_RANGES.map((range) => [range.id, range]));
  for (const range of ranges) assert.equal(byId[range].maxKm, RANGE_KM[range]);
  assert.equal(byId.nearby.description, `Within ${formatRangeDistance("nearby")}`);
  assert.equal(byId.regional.description, `Within ${formatRangeDistance("regional")}`);
  assert.equal(byId.nearby.description, "Within 1,500 km");
  assert.equal(byId.regional.description, "Within 4,000 km");
});

async function countsFromFullSearches(filters: Filters): Promise<Record<TravelRange, number>> {
  const results = await Promise.all(
    ranges.map((travelRange) => searchKb({ ...filters, travelRange })),
  );
  return Object.fromEntries(
    ranges.map((travelRange, index) => [travelRange, results[index].length]),
  ) as Record<TravelRange, number>;
}

test("single-pass range availability matches complete searches", async () => {
  const cases: Filters[] = [
    { origin: "PRG", desire: "meaning", depth: "meaning-extreme", travelRange: null },
    { origin: "JFK", desire: "peace", depth: "peace-disappear", travelRange: null },
    { origin: "SYD", desire: "perspective", depth: "perspective-culture", travelRange: null },
    { origin: "invalid", desire: "meaning", depth: "meaning-moderate", travelRange: null },
  ];

  for (const filters of cases) {
    assert.deepEqual(
      await getRangeAvailability(filters),
      await countsFromFullSearches(filters),
      `${filters.origin} ${filters.depth}`,
    );
  }
});

test("search requires the category depth selected by the wizard", async () => {
  const incomplete: Filters = {
    origin: "PRG",
    desire: "meaning",
    depth: null,
    travelRange: "worldwide",
  };
  assert.deepEqual(await searchKb(incomplete), []);
  assert.deepEqual(
    await getRangeAvailability(incomplete),
    { nearby: 0, regional: 0, continent: 0, worldwide: 0 },
  );
});

test("each depth dispatches to its matching category ranker", async () => {
  const cases: { desire: Desire; depth: Depth; path: MatchPath }[] = [
    { desire: "meaning", depth: "meaning-extreme", path: "adventure_extreme" },
    { desire: "meaning", depth: "meaning-moderate", path: "adventure_standard" },
    { desire: "peace", depth: "peace-disappear", path: "peace_hidden" },
    { desire: "peace", depth: "peace-exhale", path: "peace_established" },
    { desire: "perspective", depth: "perspective-culture", path: "culture_history" },
    { desire: "perspective", depth: "perspective-nightlife", path: "culture_nightlife" },
  ];

  for (const { desire, depth, path } of cases) {
    const results = await searchKb({ origin: "PRG", desire, depth, travelRange: "worldwide" });
    assert.ok(results.length > 0, depth);
    assert.ok(results.every((place) => place.matchPath === path), depth);
    assert.ok(results.every((place) => place.fitReasons.length > 0), depth);
  }
});
