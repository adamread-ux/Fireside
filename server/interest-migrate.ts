import { normaliseInterestList } from "../shared/interests.ts";
import { all, run } from "./db.ts";

const SAMPLE_ADDITIONS: Record<string, string[]> = {
  priya: ["Coffee", "Reading", "Coast walks"],
  james: ["Dogs", "Gigs"],
  daniel: ["Coffee", "History"],
  eleanor: ["Coffee", "Galleries"],
  tom: ["Walking", "Whitstable"],
  megan: ["Reading", "Galleries"],
  alex: ["Reading", "Cycling"],
  hannah: ["Coffee", "Theatre"],
  owen: ["Coffee", "Cooking"],
  sophie: ["Coast walks", "Harbour towns"],
};

/** Keep every saved interest. Only trim duplicates and the catalogue cap. Samples also gain a few extras so the demo can share three interests. */
export function migrateInterests() {
  const rows = all<{ user_id: string; interests: string; is_sample: number }>("SELECT user_id, interests, is_sample FROM profiles");
  for (const row of rows) {
    let current: string[] = [];
    try {
      const parsed = JSON.parse(row.interests) as unknown;
      if (Array.isArray(parsed)) current = parsed.map((item) => String(item));
    } catch {
      current = [];
    }
    const id = row.user_id.replace(/^sample-/, "");
    const extras = row.is_sample === 1 ? (SAMPLE_ADDITIONS[id] ?? []) : [];
    const next = normaliseInterestList([...current, ...extras]);
    if (JSON.stringify(next) !== JSON.stringify(current)) {
      run("UPDATE profiles SET interests = ? WHERE user_id = ?", JSON.stringify(next), row.user_id);
    }
  }
}
