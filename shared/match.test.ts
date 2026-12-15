import assert from "node:assert/strict";
import { test } from "node:test";
import { EMPTY_DETAILS, compatible, icebreakers, type MatchPerson, type ProfileDetails } from "./profile.ts";
import { activityCopy, cautionCopy, mentionsChildDetail, roundedMiles, scanMessage } from "./safety.ts";

function person(patch: Omit<Partial<MatchPerson>, "details"> & { details?: Partial<ProfileDetails> }): MatchPerson {
  return {
    id: patch.id ?? "a",
    town: patch.town ?? "Maidstone",
    interests: patch.interests ?? ["Walking"],
    prompts: patch.prompts ?? [],
    lastActiveAt: patch.lastActiveAt ?? Date.now(),
    distanceMiles: patch.distanceMiles ?? 0,
    details: { ...EMPTY_DETAILS, lifestyle: [], availability: [], ...patch.details },
  };
}

test("shared intention is explained in plain English, with no score", () => {
  const result = compatible(
    person({ details: { intention: "long-term", pace: "message_first" } }),
    person({ id: "b", details: { intention: "long-term", pace: "message_first" }, interests: ["Walking", "Cooking"] }),
  );
  assert.equal(result.ok, true);
  assert.ok(result.reasons.some((reason) => reason.toLowerCase().includes("long-term")));
  assert.ok(result.reasons.every((reason) => !/%|score|percent/i.test(reason)));
});

test("a smoking dealbreaker hides a different answer", () => {
  const result = compatible(
    person({ details: { smoking: "no", smokingMode: "dealbreaker" } }),
    person({ id: "b", details: { smoking: "yes", smokingMode: "flexible" } }),
  );
  assert.equal(result.ok, false);
  assert.deepEqual(result.reasons, []);
});

test("hidden religion is not used as a filter", () => {
  const result = compatible(
    person({ details: { religion: "Christian", religionMode: "dealbreaker", religionVisibility: "hidden" } }),
    person({ id: "b", details: { religion: "Hindu", religionVisibility: "everyone", religionMode: "flexible" } }),
  );
  assert.equal(result.ok, true);
});

test("public religions can be a dealbreaker", () => {
  const result = compatible(
    person({ details: { religion: "Christian", religionMode: "dealbreaker", religionVisibility: "everyone" } }),
    person({ id: "b", details: { religion: "Hindu", religionVisibility: "everyone" } }),
  );
  assert.equal(result.ok, false);
});

test("quiet profiles rank below active ones", () => {
  const viewer = person({});
  const active = compatible(viewer, person({ id: "active", lastActiveAt: Date.now() }));
  const away = compatible(viewer, person({ id: "away", lastActiveAt: Date.now() - 40 * 86_400_000 }));
  assert.ok(active.score > away.score);
  assert.equal(activityCopy("away"), "Taking a break");
});

test("distance is rounded and never exact", () => {
  assert.equal(roundedMiles(2.4), "Under 5 miles");
  assert.equal(roundedMiles(12.4), "About 10 miles");
  assert.equal(roundedMiles(13), "About 15 miles");
  assert.ok(!roundedMiles(12.4).includes("12"));
});

test("scam phrases are named, not blocked as a percentage", () => {
  const scanned = scanMessage("Send me bitcoin on whatsapp https://pay.example");
  assert.equal(scanned.caution, true);
  assert.ok(scanned.kinds.includes("crypto"));
  assert.ok(scanned.kinds.includes("link"));
  assert.match(cautionCopy(scanned.kinds), /money or crypto/i);
});

test("child details are rejected and icebreakers stay suggestions", () => {
  assert.equal(mentionsChildDetail("My daughter goes to nursery"), true);
  assert.equal(mentionsChildDetail("I have children and evenings work better"), false);
  const lines = icebreakers(
    person({ town: "Canterbury", interests: ["Cooking"] }),
    person({ id: "b", town: "Canterbury", interests: ["Cooking"], prompts: [{ question: "A good Sunday looks like…", answer: "Lunch" }] }),
  );
  assert.ok(lines.length >= 1);
  assert.ok(lines.length <= 3);
});
