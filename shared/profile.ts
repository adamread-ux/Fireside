import {
  AVAILABILITY,
  COMMUNICATIONS,
  CHILDREN,
  DRINKING,
  INTENTIONS,
  LIFESTYLES,
  PACES,
  RELIGIONS,
  SMOKING,
  WANTS_CHILDREN,
  labelOf,
  type Intention,
  type Pace,
} from "./copy.ts";
import { activityOf, mentionsChildDetail, roundedMiles, type Activity } from "./safety.ts";

export type Mode = "flexible" | "dealbreaker";
export type Visibility = "hidden" | "matches" | "everyone";

export type ProfileDetails = {
  intention: Intention | "";
  intentionMode: Mode;
  hasChildren: "yes" | "no" | "prefer_not" | "";
  hasChildrenMode: Mode;
  wantsChildren: "yes" | "no" | "open" | "prefer_not" | "";
  wantsChildrenMode: Mode;
  smoking: "no" | "sometimes" | "yes" | "";
  smokingMode: Mode;
  drinking: "no" | "socially" | "regularly" | "";
  drinkingMode: Mode;
  religion: string;
  religionMode: Mode;
  religionVisibility: Visibility;
  lifestyle: string[];
  communication: "messages" | "calls" | "either" | "";
  communicationMode: Mode;
  availability: string[];
  pace: Pace | "";
  expectations: string;
  story: string;
  familyExpectations: string;
  hasChildrenVisibility: "hidden" | "profile";
  gender: "" | "woman" | "man" | "non-binary" | "prefer_not";
  seeking: "" | "women" | "men" | "non-binary" | "everyone";
};

export const EMPTY_DETAILS: ProfileDetails = {
  intention: "",
  intentionMode: "flexible",
  hasChildren: "",
  hasChildrenMode: "flexible",
  wantsChildren: "",
  wantsChildrenMode: "flexible",
  smoking: "",
  smokingMode: "flexible",
  drinking: "",
  drinkingMode: "flexible",
  religion: "",
  religionMode: "flexible",
  religionVisibility: "hidden",
  lifestyle: [],
  communication: "",
  communicationMode: "flexible",
  availability: [],
  pace: "",
  expectations: "",
  story: "",
  familyExpectations: "",
  hasChildrenVisibility: "hidden",
  gender: "",
  seeking: "",
};

const RELIGION_NEUTRAL = new Set(["", "Other", "Prefer not to say"]);

function oneOf<T extends string>(value: unknown, allowed: readonly T[]): T | "" {
  return typeof value === "string" && (allowed as readonly string[]).includes(value) ? (value as T) : "";
}

function modeOf(value: unknown, fallback: Mode): Mode {
  return value === "dealbreaker" || value === "flexible" ? value : fallback;
}

function visibilityOf(value: unknown, fallback: Visibility): Visibility {
  return value === "hidden" || value === "matches" || value === "everyone" ? value : fallback;
}

function pickList(value: unknown, allowed: readonly string[], max: number): string[] {
  if (!Array.isArray(value)) return [];
  const chosen: string[] = [];
  for (const item of value) {
    if (typeof item === "string" && allowed.includes(item) && !chosen.includes(item)) chosen.push(item);
    if (chosen.length >= max) break;
  }
  return chosen;
}

export function readDetails(raw: string | null | undefined): ProfileDetails {
  const blank = (): ProfileDetails => ({ ...EMPTY_DETAILS, lifestyle: [], availability: [] });
  if (!raw) return blank();
  try {
    const parsed = normaliseDetails(JSON.parse(raw) as unknown, blank());
    return parsed.ok ? parsed.details : blank();
  } catch {
    return blank();
  }
}

export function normaliseDetails(
  input: unknown,
  base: ProfileDetails,
): { ok: true; details: ProfileDetails } | { ok: false; error: string } {
  if (!input || typeof input !== "object") return { ok: false, error: "Those details didn't come through." };
  const body = input as Record<string, unknown>;
  const details: ProfileDetails = {
    ...base,
    lifestyle: [...base.lifestyle],
    availability: [...base.availability],
  };

  if ("intention" in body) details.intention = oneOf(body.intention, INTENTIONS.map((item) => item.id));
  if ("intentionMode" in body) details.intentionMode = modeOf(body.intentionMode, details.intentionMode);
  if ("hasChildren" in body) details.hasChildren = oneOf(body.hasChildren, CHILDREN.map((item) => item.id));
  if ("hasChildrenMode" in body) details.hasChildrenMode = modeOf(body.hasChildrenMode, details.hasChildrenMode);
  if ("wantsChildren" in body) details.wantsChildren = oneOf(body.wantsChildren, WANTS_CHILDREN.map((item) => item.id));
  if ("wantsChildrenMode" in body) details.wantsChildrenMode = modeOf(body.wantsChildrenMode, details.wantsChildrenMode);
  if ("smoking" in body) details.smoking = oneOf(body.smoking, SMOKING.map((item) => item.id));
  if ("smokingMode" in body) details.smokingMode = modeOf(body.smokingMode, details.smokingMode);
  if ("drinking" in body) details.drinking = oneOf(body.drinking, DRINKING.map((item) => item.id));
  if ("drinkingMode" in body) details.drinkingMode = modeOf(body.drinkingMode, details.drinkingMode);
  if ("religion" in body) {
    const religion = typeof body.religion === "string" ? body.religion.trim() : "";
    if (religion && !RELIGIONS.includes(religion as (typeof RELIGIONS)[number])) {
      return { ok: false, error: "Choose a religion from the list, or leave it blank." };
    }
    details.religion = religion;
  }
  if ("religionMode" in body) details.religionMode = modeOf(body.religionMode, details.religionMode);
  if ("religionVisibility" in body) details.religionVisibility = visibilityOf(body.religionVisibility, details.religionVisibility);
  if ("lifestyle" in body) details.lifestyle = pickList(body.lifestyle, LIFESTYLES, 6);
  if ("communication" in body) details.communication = oneOf(body.communication, COMMUNICATIONS.map((item) => item.id));
  if ("communicationMode" in body) details.communicationMode = modeOf(body.communicationMode, details.communicationMode);
  if ("availability" in body) details.availability = pickList(body.availability, AVAILABILITY, 3);
  if ("pace" in body) details.pace = oneOf(body.pace, PACES.map((item) => item.id));
  if ("expectations" in body) details.expectations = clip(body.expectations, 180);
  if ("story" in body) details.story = clip(body.story, 280);
  if ("familyExpectations" in body) details.familyExpectations = clip(body.familyExpectations, 180);
  if ("hasChildrenVisibility" in body) {
    details.hasChildrenVisibility = body.hasChildrenVisibility === "profile" ? "profile" : "hidden";
  }
  if ("gender" in body) details.gender = oneOf(body.gender, ["woman", "man", "non-binary", "prefer_not"]);
  if ("seeking" in body) details.seeking = oneOf(body.seeking, ["women", "men", "non-binary", "everyone"]);

  for (const text of [details.expectations, details.story, details.familyExpectations]) {
    if (mentionsChildDetail(text)) {
      return { ok: false, error: "Please don't include children's names, schools or routines." };
    }
  }
  return { ok: true, details };
}

function clip(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

export type MatchPerson = {
  id: string;
  town: string;
  interests: string[];
  prompts: { question: string; answer: string }[];
  details: ProfileDetails;
  lastActiveAt: number;
  distanceMiles: number;
};

export function religionShown(details: ProfileDetails, matched: boolean): string {
  if (!details.religion || RELIGION_NEUTRAL.has(details.religion)) return "";
  if (details.religionVisibility === "everyone") return details.religion;
  if (details.religionVisibility === "matches" && matched) return details.religion;
  return "";
}

function religionUsable(details: ProfileDetails): string {
  if (details.religionVisibility !== "everyone") return "";
  if (RELIGION_NEUTRAL.has(details.religion)) return "";
  return details.religion;
}

function shownChildren(details: ProfileDetails): string {
  return details.hasChildrenVisibility === "profile" ? details.hasChildren : "";
}

function conflicts(mode: Mode, mine: string, theirs: string, neutral: string[] = []): boolean {
  if (mode !== "dealbreaker" || !mine || !theirs) return false;
  if (neutral.includes(mine) || neutral.includes(theirs)) return false;
  return mine !== theirs;
}

export function compatible(viewer: MatchPerson, other: MatchPerson, now = Date.now()): { ok: boolean; score: number; reasons: string[] } {
  const a = viewer.details;
  const b = other.details;
  const blocked =
    !seekingOk(viewer, other) ||
    !seekingOk(other, viewer) ||
    conflicts(a.intentionMode, a.intention, b.intention, ["unsure"]) ||
    conflicts(b.intentionMode, b.intention, a.intention, ["unsure"]) ||
    conflicts(a.hasChildrenMode, shownChildren(a), shownChildren(b), ["prefer_not"]) ||
    conflicts(b.hasChildrenMode, shownChildren(b), shownChildren(a), ["prefer_not"]) ||
    conflicts(a.wantsChildrenMode, a.wantsChildren, b.wantsChildren, ["open", "prefer_not"]) ||
    conflicts(b.wantsChildrenMode, b.wantsChildren, a.wantsChildren, ["open", "prefer_not"]) ||
    conflicts(a.smokingMode, a.smoking, b.smoking) ||
    conflicts(b.smokingMode, b.smoking, a.smoking) ||
    conflicts(a.drinkingMode, a.drinking, b.drinking) ||
    conflicts(b.drinkingMode, b.drinking, a.drinking) ||
    conflicts(a.communicationMode, a.communication, b.communication, ["either"]) ||
    conflicts(b.communicationMode, b.communication, a.communication, ["either"]) ||
    conflicts(a.religionMode, religionUsable(a), religionUsable(b)) ||
    conflicts(b.religionMode, religionUsable(b), religionUsable(a));

  if (blocked) return { ok: false, score: 0, reasons: [] };

  let score = 20;
  const ranked: { weight: number; text: string }[] = [];

  if (a.intention && a.intention === b.intention && a.intention !== "unsure") {
    score += 18;
    ranked.push({ weight: 100, text: `You both want ${labelOf(INTENTIONS, a.intention).toLowerCase()}.` });
  }
  if (a.pace && a.pace === b.pace) {
    score += 10;
    ranked.push({ weight: 90, text: `You both prefer ${labelOf(PACES, a.pace).toLowerCase()}.` });
  }
  if (a.hasChildren && a.hasChildren === b.hasChildren && a.hasChildren !== "prefer_not") {
    score += 8;
    ranked.push({ weight: 80, text: "You're in a similar place about children." });
  }
  if (a.wantsChildren && a.wantsChildren === b.wantsChildren && !["open", "prefer_not"].includes(a.wantsChildren)) {
    score += 6;
    ranked.push({ weight: 70, text: "You're hoping for something similar around family." });
  }

  const shared = viewer.interests.filter((interest) => other.interests.includes(interest));
  if (shared.length) {
    score += Math.min(24, shared.length * 6);
    const list = shared.slice(0, 2).join(" and ").toLowerCase();
    ranked.push({ weight: 60, text: `You both like ${list}.` });
  }

  const sharedTime = a.availability.filter((item) => b.availability.includes(item));
  if (sharedTime.length) {
    score += 6;
    ranked.push({ weight: 50, text: `You're both free ${sharedTime[0].toLowerCase()}.` });
  }

  const sharedLife = a.lifestyle.filter((item) => b.lifestyle.includes(item));
  if (sharedLife.length) {
    score += Math.min(12, sharedLife.length * 4);
    ranked.push({ weight: 40, text: `A similar rhythm: ${sharedLife[0].toLowerCase()}.` });
  }

  if (viewer.town === other.town) {
    score += 8;
    ranked.push({ weight: 55, text: `You're both in ${viewer.town}.` });
  } else if (other.distanceMiles >= 0) {
    ranked.push({ weight: 30, text: `${roundedMiles(other.distanceMiles)} apart.` });
  }

  if (a.communication && a.communication === b.communication && a.communication !== "either") {
    score += 4;
    ranked.push({ weight: 35, text: "You like to keep in touch the same way." });
  }

  const activity = activityOf(other.lastActiveAt, now);
  if (activity === "quiet") score -= 8;
  if (activity === "away") score -= 20;

  ranked.sort((left, right) => right.weight - left.weight);
  const reasons = ranked.slice(0, 4).map((item) => item.text);
  if (!reasons.length) reasons.push("You're both in Kent, within the distance you chose.");
  return { ok: true, score, reasons };
}

export function icebreakers(me: MatchPerson, them: MatchPerson): string[] {
  const lines: string[] = [];
  const shared = me.interests.filter((interest) => them.interests.includes(interest));
  if (shared[0]) lines.push(`${shared[0]} is on both our lists. What got you into it?`);
  if (me.town && me.town === them.town) lines.push(`We're both in ${me.town}. Is there a corner of it you'd actually recommend?`);
  if (me.details.pace && me.details.pace === them.details.pace) {
    lines.push(`We both said "${labelOf(PACES, me.details.pace).toLowerCase()}". How does that usually go for you?`);
  }
  const prompt = them.prompts.find((item) => item.answer.trim());
  if (prompt && lines.length < 3) lines.push(`Your line about "${prompt.question.replace(/…$/, "")}" stayed with me.`);
  if (!lines.length) lines.push("What does a good ordinary week look like for you?");
  return lines.slice(0, 3);
}

export function paceLabel(pace: string): string {
  return labelOf(PACES, pace);
}

export function publicFamily(details: ProfileDetails): string {
  if (details.hasChildrenVisibility !== "profile") return "";
  if (details.hasChildren === "yes") return "Has children";
  if (details.hasChildren === "no") return "No children";
  return "";
}

const SEEKING_TO_GENDER: Record<string, string> = {
  women: "woman",
  men: "man",
  "non-binary": "non-binary",
};

function seekingOk(viewer: MatchPerson, other: MatchPerson): boolean {
  const seeking = viewer.details.seeking;
  if (!seeking || seeking === "everyone") return true;
  const gender = other.details.gender;
  if (!gender || gender === "prefer_not") return true;
  return gender === SEEKING_TO_GENDER[seeking];
}

export type SparkReason = { text: string };

export function activityFor(lastActiveAt: number, now = Date.now()): { activity: Activity; label: string } {
  const activity = activityOf(lastActiveAt, now);
  const label =
    activity === "active" ? "Active this week" : activity === "quiet" ? "Recently quiet" : "Taking a break";
  return { activity, label };
}
