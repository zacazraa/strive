import assert from "node:assert/strict";
import test from "node:test";
import { getRangeAvailability, searchKb } from "../src/engine/kb";
import type { Filters, TravelRange } from "../src/types";

const ranges: TravelRange[] = ["nearby", "regional", "continent", "worldwide"];

async function countsFromFullSearches(filters: Filters): Promise<Record<TravelRange, number>> {
  const results = await Promise.all(
    ranges.map((travelRange) => searchKb({ ...filters, travelRange }, [])),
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
