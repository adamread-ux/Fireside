import type { ProfileDetails } from "../shared/profile.ts";
import { EMPTY_DETAILS } from "../shared/profile.ts";
import { all, run } from "./db.ts";

const SAMPLES: Record<string, Partial<ProfileDetails>> = {
  priya: { intention: "long-term", pace: "message_first", hasChildren: "no", wantsChildren: "open", smoking: "no", smokingMode: "dealbreaker", drinking: "socially", availability: ["Weekday evenings", "Weekends"], lifestyle: ["Active", "Early mornings"], communication: "messages" },
  james: { intention: "long-term", pace: "meet_soon", hasChildren: "no", wantsChildren: "open", smoking: "no", drinking: "socially", availability: ["Weekends"], lifestyle: ["Out and about"], communication: "either" },
  daniel: { intention: "marriage", intentionMode: "flexible", pace: "message_first", hasChildren: "no", wantsChildren: "yes", smoking: "no", drinking: "socially", availability: ["Weekday evenings"], lifestyle: ["Quiet evenings"], communication: "messages" },
  eleanor: { intention: "long-term", pace: "slowly", hasChildren: "yes", hasChildrenMode: "flexible", wantsChildren: "no", smoking: "no", drinking: "socially", availability: ["Weekends"], lifestyle: ["Out and about"], communication: "calls" },
  tom: { intention: "casual", pace: "meet_soon", hasChildren: "no", smoking: "yes", drinking: "regularly", availability: ["Weekends"], lifestyle: ["Night owl"] },
  megan: { intention: "long-term", pace: "phone_first", hasChildren: "yes", wantsChildren: "no", smoking: "no", drinking: "no", availability: ["Weekday evenings"], lifestyle: ["Homebody"], communication: "calls" },
  alex: { intention: "unsure", pace: "video_first", hasChildren: "no", wantsChildren: "open", smoking: "sometimes", drinking: "socially", availability: ["Weekends"], lifestyle: ["Active"] },
  hannah: { intention: "marriage", pace: "slowly", hasChildren: "no", wantsChildren: "yes", smoking: "no", smokingMode: "dealbreaker", drinking: "socially", availability: ["Weekends", "Daytime"], lifestyle: ["Quiet evenings"], communication: "messages" },
  owen: { intention: "long-term", pace: "message_first", hasChildren: "yes", wantsChildren: "no", smoking: "no", drinking: "socially", availability: ["Weekday evenings"], lifestyle: ["Early mornings"], communication: "messages" },
  sophie: { intention: "casual", pace: "meet_soon", hasChildren: "no", wantsChildren: "no", smoking: "no", drinking: "socially", availability: ["Weekends"], lifestyle: ["Out and about", "Night owl"] },
};

export function fillSampleDetails() {
  const rows = all<{ user_id: string; details: string }>(
    "SELECT user_id, details FROM profiles WHERE is_sample = 1",
  );
  for (const row of rows) {
    if (row.details && row.details !== "{}") continue;
    const id = row.user_id.replace(/^sample-/, "");
    const patch = SAMPLES[id];
    if (!patch) continue;
    const details: ProfileDetails = {
      ...EMPTY_DETAILS,
      ...patch,
      lifestyle: patch.lifestyle ?? [],
      availability: patch.availability ?? [],
    };
    run("UPDATE profiles SET details = ? WHERE user_id = ?", JSON.stringify(details), row.user_id);
  }
}
