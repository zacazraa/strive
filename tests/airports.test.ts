import assert from "node:assert/strict";
import test from "node:test";
import { resolveStoredAirport } from "../src/engine/airports";

test("a saved canonical IATA code restores its airport record", async () => {
  const airport = await resolveStoredAirport(" jfk ");
  assert.equal(airport?.iata, "JFK");
  assert.equal(airport?.city, "New York");
});

test("unfinished or invalid saved airport text is rejected", async () => {
  assert.equal(await resolveStoredAirport("New York"), null);
  assert.equal(await resolveStoredAirport("ZZZ"), null);
  assert.equal(await resolveStoredAirport(""), null);
});
