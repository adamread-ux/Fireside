import assert from "node:assert/strict";
import { test } from "node:test";
import {
  ALL_INTERESTS,
  INTEREST_CATEGORIES,
  interestGate,
  interestReason,
  normaliseInterestList,
  passesInterestThreshold,
  sharedInterestNames,
} from "./interests.ts";

test("the catalogue is large, grouped, and keeps the original interests", () => {
  assert.ok(ALL_INTERESTS.length >= 150);
  assert.ok(ALL_INTERESTS.length <= 200);
  assert.ok(INTEREST_CATEGORIES.length >= 12);
  for (const name of ["Walking", "Cooking", "Live music", "Cricket", "Dogs", "Coast walks", "Hop farms"]) {
    assert.ok(ALL_INTERESTS.includes(name), name);
  }
});

test("shared interests are named, and the threshold is strict unless it is zero", () => {
  const shared = sharedInterestNames(["Walking", "Coffee", "Cricket", "Dogs"], ["Cricket", "Walking", "Theatre", "Coffee"]);
  assert.deepEqual(shared, ["Walking", "Coffee", "Cricket"]);
  assert.match(interestReason(shared), /walking, coffee and cricket/i);
  assert.equal(passesInterestThreshold(shared.length, 3), true);
  assert.equal(passesInterestThreshold(2, 3), false);
  assert.equal(passesInterestThreshold(0, 0), true);
});

test("an empty spark explains the threshold instead of going blank", () => {
  const gated = interestGate(
    [
      { id: "a", shared: 1 },
      { id: "b", shared: 2 },
    ],
    3,
  );
  assert.equal(gated.emptyBecauseThreshold, true);
  assert.equal(gated.ready.length, 0);
  assert.equal(gated.blockedByThreshold, 2);
  assert.equal(interestGate([{ id: "a", shared: 3 }], 3).emptyBecauseThreshold, false);
  assert.equal(interestGate([], 3).emptyBecauseThreshold, false);
});

test("old interest lists are kept and not duplicated", () => {
  assert.deepEqual(normaliseInterestList(["Walking", " Walking ", "Cricket", "Walking"]), ["Walking", "Cricket"]);
});
