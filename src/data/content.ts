import type { ReportReason } from "../types";

export const PRICE = "£14.99";

export const PROMPTS = [
  "A good Sunday looks like…",
  "I'm hoping to meet someone who…",
  "The Kent thing I never get tired of…",
] as const;

export const INTERESTS = [
  "Walking",
  "Cooking",
  "Live music",
  "Pubs with gardens",
  "Reading",
  "Allotments",
  "Sea swimming",
  "Cycling",
  "Art",
  "Dogs",
  "Coffee",
  "Theatre",
  "Running",
  "Food markets",
  "Cricket",
  "Photography",
] as const;

export { TOWNS } from "../../shared/towns";

export const REPORT_REASONS: { id: ReportReason; label: string }[] = [
  { id: "fake", label: "Fake profile or catfish" },
  { id: "inappropriate", label: "Inappropriate messages or video" },
  { id: "harassment", label: "Harassment" },
  { id: "underage", label: "Underage" },
  { id: "scam", label: "Scam or asking for money" },
  { id: "other", label: "Something else" },
];

export function reportReasonLabel(id: string): string {
  return REPORT_REASONS.find((reason) => reason.id === id)?.label ?? "Something else";
}

export const CLOSE_NOTES = [
  "Lovely chatting, but I don't think we're a match. Best of luck!",
  "I've really enjoyed talking, but I don't think we're quite right. Wishing you the best.",
  "You're lovely — I'm just looking for something a bit different. Take care.",
  "Thank you for the chat. I'm going to step back, and I hope you find someone lovely.",
] as const;

export const STILL_KEEN_NOTE = "Still here — sorry I went quiet.";

export const INTRO_SECONDS = 12;
export const MIN_INTRO_SECONDS = 10;
export const MAX_INTRO_SECONDS = 15;
