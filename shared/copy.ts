export const PRICE = "£14.99";
export const CONSENT_VERSION = "2026-12";

export const CLOSE_NOTES = [
  "I enjoyed chatting, but I don't think we're quite the right match.",
  "I don't feel the connection I'm looking for.",
  "I'm currently exploring another connection.",
  "Lovely chatting, but I don't think we're a match. Best of luck!",
] as const;

export const STILL_KEEN_NOTE = "Still here — sorry I went quiet.";

export const CANCEL_REASONS = [
  "I met someone",
  "Too quiet for me",
  "Not the right people",
  "It costs more than I want to pay",
  "I'm taking a break",
  "Something else",
] as const;

export const REPORT_REASONS = [
  { id: "fake", label: "Fake profile or catfish" },
  { id: "impersonation", label: "Pretending to be someone else" },
  { id: "inappropriate", label: "Inappropriate messages or video" },
  { id: "harassment", label: "Harassment" },
  { id: "underage", label: "Under 18" },
  { id: "scam", label: "Scam, money or crypto" },
  { id: "other", label: "Something else" },
] as const;

export type ReportReason = (typeof REPORT_REASONS)[number]["id"];

export const FEEDBACK_CATEGORIES = [
  { id: "idea", label: "An idea" },
  { id: "bug", label: "Something's broken" },
  { id: "frustration", label: "A frustration" },
  { id: "matching", label: "Matching" },
  { id: "cancellation", label: "Why I'm leaving" },
  { id: "enjoy", label: "What I enjoy" },
] as const;

export type FeedbackCategory = (typeof FEEDBACK_CATEGORIES)[number]["id"];

export const INTENTIONS = [
  { id: "long-term", label: "A long-term relationship" },
  { id: "marriage", label: "Marriage" },
  { id: "casual", label: "Something more casual" },
  { id: "unsure", label: "Still working it out" },
] as const;

export type Intention = (typeof INTENTIONS)[number]["id"];

export const PACES = [
  { id: "meet_soon", label: "Happy to meet fairly quickly" },
  { id: "message_first", label: "Messaging first" },
  { id: "phone_first", label: "A phone call first" },
  { id: "video_first", label: "A video call first" },
  { id: "slowly", label: "Taking it slowly" },
] as const;

export type Pace = (typeof PACES)[number]["id"];

export const LIFESTYLES = ["Early mornings", "Night owl", "Homebody", "Out and about", "Active", "Quiet evenings"] as const;

export const AVAILABILITY = ["Weekday evenings", "Weekends", "Daytime"] as const;

export const RELIGIONS = [
  "Christian",
  "Muslim",
  "Jewish",
  "Hindu",
  "Sikh",
  "Buddhist",
  "No religion",
  "Other",
  "Prefer not to say",
] as const;

export const SMOKING = [
  { id: "no", label: "I don't smoke" },
  { id: "sometimes", label: "Sometimes" },
  { id: "yes", label: "I smoke" },
] as const;

export const DRINKING = [
  { id: "no", label: "I don't drink" },
  { id: "socially", label: "Socially" },
  { id: "regularly", label: "Regularly" },
] as const;

export const CHILDREN = [
  { id: "yes", label: "I have children" },
  { id: "no", label: "I don't have children" },
  { id: "prefer_not", label: "Prefer not to say" },
] as const;

export const WANTS_CHILDREN = [
  { id: "yes", label: "I'd like children" },
  { id: "open", label: "I'm open to it" },
  { id: "no", label: "I don't want children" },
  { id: "prefer_not", label: "Prefer not to say" },
] as const;

export const COMMUNICATIONS = [
  { id: "messages", label: "Messages" },
  { id: "calls", label: "Calls" },
  { id: "either", label: "Either is fine" },
] as const;

export const SHARED_QUESTIONS = [
  "What does a good week look like for you just now?",
  "How do you like to spend a Sunday with no plans?",
  "What are you hoping the next year holds?",
  "What do you want a relationship to make easier?",
  "When did you last feel properly looked after?",
] as const;

export const REACTIONS = ["👍", "❤️", "😂", "🔥", "👏"] as const;

/**
 * Public places in Kent. This is a fixed list, not a booking feed.
 * Each one is a well-known public place. Opening times are not checked here.
 */
export const VENUES = [
  {
    id: "mote-park",
    name: "Mote Park",
    town: "Maidstone",
    kind: "A walk in the park",
    note: "A large public park with a lake and a café. Daytime is an easy first meeting.",
  },
  {
    id: "leeds-castle",
    name: "Leeds Castle grounds",
    town: "near Maidstone",
    kind: "A wander and a coffee",
    note: "The castle and grounds are a short trip from Maidstone. Entry is ticketed. Fireside does not book it.",
  },
  {
    id: "pantiles",
    name: "The Pantiles",
    town: "Tunbridge Wells",
    kind: "Coffee",
    note: "The historic colonnade, with public cafés. Agree which one, and meet outside.",
  },
  {
    id: "dunorlan",
    name: "Dunorlan Park",
    town: "Tunbridge Wells",
    kind: "A walk in the park",
    note: "A public park with a lake and a café.",
  },
  {
    id: "westgate",
    name: "Westgate Gardens",
    town: "Canterbury",
    kind: "A walk by the river",
    note: "Public gardens beside the Stour, close to the city centre.",
  },
  {
    id: "goods-shed",
    name: "The Goods Shed",
    town: "Canterbury",
    kind: "Food market",
    note: "The market by Canterbury West station. Busy and public. Not a reservation from Fireside.",
  },
  {
    id: "whitstable-harbour",
    name: "Whitstable Harbour",
    town: "Whitstable",
    kind: "A harbour walk",
    note: "The public harbour front. Easy to keep a first meeting short.",
  },
  {
    id: "folkestone-arm",
    name: "Folkestone Harbour Arm",
    town: "Folkestone",
    kind: "A seafront walk",
    note: "The pier by the harbour. Public and open air.",
  },
  {
    id: "knole",
    name: "Knole Park",
    town: "Sevenoaks",
    kind: "A park walk",
    note: "Parkland around the house. For a first meeting, stay outdoors in the park.",
  },
] as const;

export type VenueId = (typeof VENUES)[number]["id"];

export const BUDGETS = [
  { id: "coffee", label: "A coffee" },
  { id: "modest", label: "Something modest" },
  { id: "treat", label: "Happy to treat" },
] as const;

export const DAY_PARTS = [
  { id: "morning", label: "Morning" },
  { id: "afternoon", label: "Afternoon" },
  { id: "evening", label: "Evening" },
] as const;

export const EVENT_KINDS = [
  { id: "coffee", label: "Coffee morning" },
  { id: "quiz", label: "Quiz" },
  { id: "walk", label: "Walk" },
  { id: "speed", label: "Speed dating" },
] as const;

export const PROMPTS = [
  "A good Sunday looks like…",
  "I'm hoping to meet someone who…",
  "The Kent thing I never get tired of…",
  "The hill I will happily die on…",
  "A small joy I don't apologise for…",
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

export function labelOf(list: readonly { id: string; label: string }[], id: string): string {
  return list.find((item) => item.id === id)?.label ?? "";
}
