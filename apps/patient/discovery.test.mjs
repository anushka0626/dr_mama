import test from "node:test";
import assert from "node:assert/strict";
import { distance, refine, initialFilters, matchesHours } from "./discovery.ts";
const base = {
  id: 1,
  windows: [
    [540, 720],
    [1080, 1200],
  ],
  languages: ["mr"],
  demo_fee: 400,
  fee: null,
  latitude: 18.45,
  longitude: 73.85,
};
const now = new Date("2026-01-01T03:30:00Z");
test("clock filters respect IST and breaks between sessions", () => {
  assert.equal(matchesHours(base, "now", now), true);
  assert.equal(
    matchesHours(base, "now", new Date("2026-01-01T06:30:00Z")),
    false,
  );
  assert.equal(
    matchesHours(base, "now", new Date("2026-01-01T12:30:00Z")),
    true,
  );
  assert.equal(matchesHours(base, "afternoon", now), false);
  assert.equal(matchesHours(base, "evening", now), true);
});
test("distance sort, unknown points and radius cutoff", () => {
  const far = { ...base, id: 2, latitude: 18.46 };
  const missing = { ...base, id: 3, latitude: null, longitude: null };
  assert.ok(Math.abs(distance(base, far) - 1.112) < 0.002);
  const items = [missing, far, base];
  assert.deepEqual(refine(items, initialFilters, base, [], now), [
    base,
    far,
    missing,
  ]);
  assert.deepEqual(
    refine(items, { ...initialFilters, radius: 1 }, base, [], now),
    [base],
  );
});
test("saved and spoken language filters combine with actual or demo fees", () => {
  const items = [
    base,
    { ...base, id: 2, fee: 600 },
    { ...base, id: 3, languages: [] },
    { ...base, id: 4 },
  ];
  const filters = {
    ...initialFilters,
    price: 400,
    language: "mr",
    saved: true,
  };
  assert.deepEqual(refine(items, filters, null, [1, 2, 3], now), [base]);
});
