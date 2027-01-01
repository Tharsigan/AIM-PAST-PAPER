import assert from "node:assert/strict";
import test from "node:test";
import {
  computeProjectileMetrics,
  computeShmPoint,
  simulationCatalog,
} from "./catalog.ts";

test("simulationCatalog has bilingual metadata for Physics, Chemistry, and Combined Mathematics", () => {
  const subjects = new Set(simulationCatalog.map((s) => s.subjectSlug));
  assert.ok(subjects.has("physics"));
  assert.ok(subjects.has("chemistry"));
  assert.ok(subjects.has("combined-mathematics"));

  for (const sim of simulationCatalog) {
    assert.ok(sim.title.en && sim.title.ta);
    assert.ok(sim.description.en && sim.description.ta);
  }
});

test("computeProjectileMetrics computes physical range and max height", () => {
  const m = computeProjectileMetrics(19.6, 30, 9.8);
  assert.ok(Math.abs(m.timeOfFlight - 2.0) < 1e-6);
  assert.ok(Math.abs(m.maxHeight - 4.9) < 1e-6);
});

test("computeShmPoint satisfies a = -omega^2 x", () => {
  const pt = computeShmPoint(4, 2, 0.5);
  assert.ok(Math.abs(pt.a + 4 * pt.x) < 1e-6);
});
