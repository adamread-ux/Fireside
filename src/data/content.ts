import { CLOSE_NOTES, INTERESTS, PRICE, PROMPTS, REPORT_REASONS, STILL_KEEN_NOTE } from "../../shared/copy";

export { CLOSE_NOTES, INTERESTS, PRICE, PROMPTS, REPORT_REASONS, STILL_KEEN_NOTE };
export { TOWNS } from "../../shared/towns";

export function reportReasonLabel(id: string): string {
  return REPORT_REASONS.find((reason) => reason.id === id)?.label ?? "Something else";
}

export const INTRO_SECONDS = 12;
export const MIN_INTRO_SECONDS = 10;
export const MAX_INTRO_SECONDS = 15;
