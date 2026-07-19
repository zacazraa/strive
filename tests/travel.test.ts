import assert from "node:assert/strict";
import test from "node:test";
import { estimateGatewayFlightHours, estimateTravelHours } from "../src/engine/travel";

test("gateway flight estimate uses the gateway rather than the destination", () => {
  const origin = { lat: 40.6413, lon: -73.7781 };
  const gateway = { lat: 51.47, lon: -0.4543 };
  const destinationBasedFallback = 20;

  const estimate = estimateGatewayFlightHours(origin, gateway, destinationBasedFallback);

  assert.equal(estimate, 8.5);
  assert.notEqual(estimate, destinationBasedFallback);
});

test("gateway flight estimate preserves the fallback when an airport is unresolved", () => {
  assert.equal(estimateGatewayFlightHours(null, { lat: 0, lon: 0 }, 7), 7);
  assert.equal(estimateGatewayFlightHours({ lat: 0, lon: 0 }, null, null), null);
});

test("a zero-distance flight remains a valid estimate", () => {
  const sameAirport = { lat: 50.1008, lon: 14.26 };
  assert.equal(estimateGatewayFlightHours(sameAirport, sameAirport, 12), estimateTravelHours(0));
  assert.equal(estimateGatewayFlightHours(sameAirport, sameAirport, 12), 1.5);
});
