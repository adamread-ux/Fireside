import { milesBetween, townByName } from "../shared/towns.ts";
import { activityFor, publicFamily, readDetails, religionShown, type ProfileDetails } from "../shared/profile.ts";
import { roundedMiles } from "../shared/safety.ts";
import { all, get } from "./db.ts";
import { setting } from "./settings.ts";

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
  details: string;
  discovery_paused: number;
  last_active_at: number;
  read_receipts: number;
  show_typing: number;
  media_opt_in: number;
  selfie_status: string;
  membership_status: string;
  cancelled_at: number | null;
  cancel_reason: string;
  voice_path: string | null;
  notify_messages: number;
  notify_matches: number;
  notify_dates: number;
  interest_min: number | null;
};

export const PROFILE_SQL = `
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

export function promptsOf(row: ProfileRow): Prompt[] {
  return JSON.parse(row.prompts) as Prompt[];
}

export function interestsOf(row: ProfileRow): string[] {
  return JSON.parse(row.interests) as string[];
}

export function detailsOf(row: ProfileRow): ProfileDetails {
  return readDetails(row.details);
}

function photosOf(userId: string) {
  return all<{ id: string }>("SELECT id FROM photos WHERE user_id = ? ORDER BY created_at ASC", userId).map(
    (photo) => `/api/photos/${photo.id}`,
  );
}

export function toPublic(row: ProfileRow, viewerId: string | null, opts?: { matched?: boolean; distanceMiles?: number }) {
  const video = approvedVideo(row.user_id);
  const intro = row.intro ? (JSON.parse(row.intro) as IntroLine[]) : [];
  const visual = JSON.parse(row.visual) as Visual;
  const details = detailsOf(row);
  const matched = Boolean(opts?.matched);
  const activity = activityFor(row.last_active_at);
  return {
    id: row.user_id,
    name: row.name,
    age: ageFromDob(row.date_of_birth),
    town: row.town,
    prompts: promptsOf(row),
    interests: interestsOf(row),
    likesYou: viewerId
      ? Boolean(get("SELECT 1 AS ok FROM likes WHERE from_id = ? AND to_id = ?", row.user_id, viewerId))
      : false,
    opener: row.opener,
    intro,
    visual,
    motif: visual.motif,
    isSample: row.is_sample === 1,
    idVerified: row.id_verified === 1,
    videoUrl: video ? `/api/videos/${video.id}` : null,
    intention: details.intention,
    pace: details.pace,
    hasChildren: publicFamily(details),
    wantsChildren: details.wantsChildren,
    smoking: details.smoking,
    drinking: details.drinking,
    lifestyle: details.lifestyle,
    availability: details.availability,
    communication: details.communication,
    expectations: details.expectations,
    story: details.story,
    religion: religionShown(details, matched),
    familyExpectations: matched ? details.familyExpectations : "",
    activity: activity.activity,
    activityLabel: activity.label,
    voiceUrl: row.voice_path ? `/api/voices/${row.user_id}` : null,
    photos: photosOf(row.user_id),
    distanceLabel: opts?.distanceMiles == null ? "" : roundedMiles(opts.distanceMiles),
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
    dateOfBirth: row.date_of_birth,
    town: row.town,
    prompts: promptsOf(row),
    interests: interestsOf(row),
    details: detailsOf(row),
    hasVideo: Boolean(latest),
    videoStatus: latest?.status ?? "none",
    videoSeconds: latest?.seconds ?? 0,
    videoId: latest?.id ?? null,
    videoUrl: latest ? `/api/videos/${latest.id}` : null,
    idVerified: row.id_verified === 1,
    idSkipped: row.id_skipped === 1,
    member: row.member === 1,
    membershipStatus: row.membership_status || "none",
    cancelReason: row.cancel_reason || "",
    finishedIntro: row.finished_intro === 1,
    isSample: row.is_sample === 1,
    ageMin: row.age_min,
    ageMax: row.age_max,
    distanceMiles: row.distance_miles,
    suspended: Boolean(row.suspended_at),
    discoveryPaused: row.discovery_paused === 1,
    readReceipts: row.read_receipts === 1,
    showTyping: row.show_typing !== 0,
    mediaOptIn: row.media_opt_in === 1,
    selfieStatus: row.selfie_status || "none",
    voiceUrl: row.voice_path ? `/api/voices/${row.user_id}` : null,
    photos: photosOf(row.user_id),
    notifyMessages: row.notify_messages !== 0,
    notifyMatches: row.notify_matches !== 0,
    notifyDates: row.notify_dates !== 0,
    interestMin: row.interest_min == null ? null : Number(row.interest_min),
    siteInterestMin: Number(setting("interest_overlap", "3")) || 3,
  };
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

export function distanceBetween(a: ProfileRow, b: ProfileRow): number {
  const home = townByName(a.town);
  const there = townByName(b.town);
  if (!home || !there) return 999;
  return milesBetween(home, there);
}
