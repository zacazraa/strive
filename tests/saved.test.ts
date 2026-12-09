import test from "node:test";
import assert from "node:assert/strict";
import { parseSaved, toggleInList } from "../src/saved";
import { parseRoute, pathFor } from "../src/router";

test("saving a place adds it, saving again removes it", () => {
  const once = toggleInList([], "mount-toubkal", "/adventure/extreme/jfk/worldwide/mount-toubkal", 10);
  assert.deepEqual(once, [{ id: "mount-toubkal", path: "/adventure/extreme/jfk/worldwide/mount-toubkal", savedAt: 10 }]);
  assert.deepEqual(toggleInList(once, "mount-toubkal", "/anywhere", 20), []);
});

test("the newest saved place comes first", () => {
  const list = toggleInList(toggleInList([], "a", "/a", 1), "b", "/b", 2);
  assert.deepEqual(list.map((item) => item.id), ["b", "a"]);
});

test("stored data that is damaged or malformed is ignored", () => {
  assert.deepEqual(parseSaved(null), []);
  assert.deepEqual(parseSaved("not json"), []);
  assert.deepEqual(parseSaved('{"id":"a"}'), []);
  const mixed = JSON.stringify([
    { id: "a", path: "/a", savedAt: 1 },
    { id: "b", path: "https://elsewhere.example/b", savedAt: 2 },
    { id: 3, path: "/c", savedAt: 3 },
    { id: "a", path: "/a-again", savedAt: 5 },
  ]);
  assert.deepEqual(parseSaved(mixed), [{ id: "a", path: "/a-again", savedAt: 5 }]);
});

test("the shortlist has its own address", () => {
  assert.deepEqual(parseRoute("/saved"), { name: "saved" });
  assert.equal(pathFor({ name: "saved" }), "/saved");
});
