const MONEY = /\b(bitcoin|crypto|cryptocurrency|nft|seed phrase|western union|gift ?cards?|bank transfer|wire transfer|paypal|send (me )?money|investment opportunity)\b/i;
const LINK = /https?:\/\/|www\./i;
const OFFPLATFORM = /\b(whatsapp|telegram|signal|text me on|my number is)\b/i;

export function scanMessage(text: string): { caution: boolean; kinds: string[] } {
  const kinds: string[] = [];
  if (LINK.test(text)) kinds.push("link");
  if (/\b(bitcoin|crypto|cryptocurrency|nft|seed phrase)\b/i.test(text)) kinds.push("crypto");
  if (MONEY.test(text) && !kinds.includes("crypto")) kinds.push("money");
  if (OFFPLATFORM.test(text)) kinds.push("offplatform");
  return { caution: kinds.length > 0, kinds };
}

export function seriousScam(kinds: string[]): boolean {
  return kinds.includes("money") || kinds.includes("crypto");
}

/** Reject profile text that names children or their schools and routines. */
export function mentionsChildDetail(text: string): boolean {
  return /\b(my (son|daughter|kid|child|boy|girl)('s| is)? name|named [A-Z][a-z]+|goes to\b|nursery\b|school run\b|year\s*[0-9]|primary school|secondary school)\b/i.test(
    text,
  );
}

export function roundedMiles(miles: number): string {
  if (!Number.isFinite(miles) || miles < 5) return "Under 5 miles";
  const rounded = Math.max(5, Math.round(miles / 5) * 5);
  return `About ${rounded} miles`;
}

export type Activity = "active" | "quiet" | "away";

export function activityOf(lastActiveAt: number, now = Date.now()): Activity {
  if (!lastActiveAt) return "quiet";
  const days = (now - lastActiveAt) / 86_400_000;
  if (days <= 7) return "active";
  if (days <= 21) return "quiet";
  return "away";
}

export function activityCopy(activity: Activity): string {
  if (activity === "active") return "Active this week";
  if (activity === "quiet") return "Recently quiet";
  return "Taking a break";
}

export function londonDay(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/London",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function cautionCopy(kinds: string[]): string {
  if (kinds.includes("money") || kinds.includes("crypto")) {
    return "This mentions money or crypto. You never have to pay anyone you meet here. Fireside will not ask you to.";
  }
  if (kinds.includes("link")) {
    return "There's a link in this message. Take a moment before you open it.";
  }
  if (kinds.includes("offplatform")) {
    return "Moving off Fireside early is a common scam pattern. You can stay in this chat.";
  }
  return "";
}
