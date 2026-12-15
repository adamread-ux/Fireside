import { townByName, milesBetween } from "../shared/towns.ts";
import { all, get } from "./db.ts";

export type Visual = { from: string; to: string; motif: string };
export type Prompt = { question: string; answer: string };
export type IntroLine = { at: number; text: string };

export type ProfileRow = {
  user_id: string;
  name: string;
  date_of_birth: string;
  town: string;
  interests: string;
  prompts: string;
  id_verified: number;
  id_skipped: number;
  member: number;
  age_min: number;
  age_max: number;
  distance_miles: number;
  is_sample: number;
  sample_likes_back: number;
  opener: string;
  visual: string;
  intro: string | null;
  finished_intro: number;
  email: string;
  role: string;
  suspended_at: number | null;
};

const PROFILE_SQL = `
  SELECT p.*, u.email, u.role, u.suspended_at
  FROM profiles p JOIN users u ON u.id = p.user_id
`;

export function ageFromDob(dob: string, now = new Date()): number {
  const [year, month, day] = dob.split("-").map(Number);
  let age = now.getFullYear() - year;
  const today = (now.getMonth() + 1) * 100 + now.getDate();
  if (today < month * 100 + day) age -= 1;
  return age;
}

export function dobFromAge(age: number, now = new Date()): string {
  return `${now.getFullYear() - age}-01-01`;
}

export function loadProfile(userId: string): ProfileRow | undefined {
  return get<ProfileRow>(`${PROFILE_SQL} WHERE p.user_id = ?`, userId);
}

export function approvedVideo(userId: string) {
  return get<{ id: string; seconds: number; status: string }>(
    `SELECT id, seconds, status FROM videos WHERE user_id = ? AND status = 'approved' ORDER BY created_at DESC LIMIT 1`,
    userId,
  );
}

export function latestVideo(userId: string) {
  return get<{ id: string; seconds: number; status: string }>(
    `SELECT id, seconds, status FROM videos WHERE user_id = ? ORDER BY created_at DESC LIMIT 1`,
    userId,
  );
}

export function blockedEither(a: string, b: string): boolean {
  return Boolean(
    get(
      `SELECT 1 AS ok FROM blocks WHERE (blocker_id = ? AND blocked_id = ?) OR (blocker_id = ? AND blocked_id = ?)`,
      a,
      b,
      b,
      a,
    ),
  );
}

export function toPublic(row: ProfileRow, viewerId: string | null) {
  const video = approvedVideo(row.user_id);
  const intro = row.intro ? (JSON.parse(row.intro) as IntroLine[]) : [];
  return {
    id: row.user_id,
    name: row.name,
    age: ageFromDob(row.date_of_birth),
    town: row.town,
    prompts: JSON.parse(row.prompts) as Prompt[],
    interests: JSON.parse(row.interests) as string[],
    likesYou: viewerId
      ? Boolean(get("SELECT 1 AS ok FROM likes WHERE from_id = ? AND to_id = ?", row.user_id, viewerId))
      : false,
    opener: row.opener,
    intro,
    visual: JSON.parse(row.visual) as Visual,
    motif: (JSON.parse(row.visual) as Visual).motif,
    isSample: row.is_sample === 1,
    idVerified: row.id_verified === 1,
    videoUrl: video ? `/api/videos/${video.id}` : null,
  };
}

export function mePayload(row: ProfileRow) {
  const latest = latestVideo(row.user_id);
  return {
    id: row.user_id,
    email: row.email,
    role: row.role,
    name: row.name,
    age: ageFromDob(row.date_of_birth),
    town: row.town,
    prompts: JSON.parse(row.prompts) as Prompt[],
    interests: JSON.parse(row.interests) as string[],
    hasVideo: Boolean(latest),
    videoStatus: latest?.status ?? "none",
    videoSeconds: latest?.seconds ?? 0,
    videoUrl: latest ? `/api/videos/${latest.id}` : null,
    idVerified: row.id_verified === 1,
    idSkipped: row.id_skipped === 1,
    member: row.member === 1,
    finishedIntro: row.finished_intro === 1,
    isSample: row.is_sample === 1,
    ageMin: row.age_min,
    ageMax: row.age_max,
    distanceMiles: row.distance_miles,
    suspended: Boolean(row.suspended_at),
  };
}

export function discoverFor(viewer: ProfileRow) {
  const home = townByName(viewer.town);
  const rows = all<ProfileRow>(
    `${PROFILE_SQL}
     WHERE p.user_id != ?
       AND u.suspended_at IS NULL
       AND p.finished_intro = 1`,
    viewer.user_id,
  );
  return rows.filter((row) => {
    if (!approvedVideo(row.user_id)) return false;
    if (blockedEither(viewer.user_id, row.user_id)) return false;
    if (get("SELECT 1 AS ok FROM likes WHERE from_id = ? AND to_id = ?", viewer.user_id, row.user_id)) return false;
    if (get("SELECT 1 AS ok FROM passes WHERE from_id = ? AND to_id = ?", viewer.user_id, row.user_id)) return false;
    const age = ageFromDob(row.date_of_birth);
    if (age < viewer.age_min || age > viewer.age_max) return false;
    const there = townByName(row.town);
    if (!home || !there) return false;
    if (milesBetween(home, there) > viewer.distance_miles) return false;
    return true;
  });
}

export function pair(a: string, b: string): [string, string] {
  return a < b ? [a, b] : [b, a];
}

export function matchBetween(a: string, b: string) {
  const [userA, userB] = pair(a, b);
  return get<{ id: string; user_a: string; user_b: string; created_at: number }>(
    "SELECT * FROM matches WHERE user_a = ? AND user_b = ?",
    userA,
    userB,
  );
}
