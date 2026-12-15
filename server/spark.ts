import { milesBetween, townByName } from "../shared/towns.ts";
import { passesInterestThreshold, sharedInterestNames } from "../shared/interests.ts";
import { compatible, type MatchPerson } from "../shared/profile.ts";
import { londonDay, roundedMiles } from "../shared/safety.ts";
import { all, run } from "./db.ts";
import { detailsOf, interestsOf, loadProfile, PROFILE_SQL, promptsOf, toPublic, type ProfileRow } from "./people.ts";
import { flag, setting } from "./settings.ts";

function asMatch(row: ProfileRow, distanceMiles: number): MatchPerson {
  return {
    id: row.user_id,
    town: row.town,
    interests: interestsOf(row),
    prompts: promptsOf(row),
    details: detailsOf(row),
    lastActiveAt: row.last_active_at || 0,
    distanceMiles,
  };
}

type Candidate = { row: ProfileRow; score: number; reasons: string[]; miles: number; shared: number };

export function eligible(viewer: ProfileRow): Candidate[] {
  const home = townByName(viewer.town);
  if (!home) return [];
  const showSamples = flag("show_samples", true);
  const blocked = new Set<string>();
  for (const row of all<{ id: string }>("SELECT blocked_id AS id FROM blocks WHERE blocker_id = ?", viewer.user_id)) blocked.add(row.id);
  for (const row of all<{ id: string }>("SELECT blocker_id AS id FROM blocks WHERE blocked_id = ?", viewer.user_id)) blocked.add(row.id);
  const liked = new Set(all<{ id: string }>("SELECT to_id AS id FROM likes WHERE from_id = ?", viewer.user_id).map((row) => row.id));
  const passed = new Set(all<{ id: string }>("SELECT to_id AS id FROM passes WHERE from_id = ?", viewer.user_id).map((row) => row.id));
  const approved = new Set(
    all<{ id: string }>("SELECT DISTINCT user_id AS id FROM videos WHERE status = 'approved'").map((row) => row.id),
  );
  const rows = all<ProfileRow>(
    `${PROFILE_SQL}
     WHERE p.user_id != ?
       AND u.suspended_at IS NULL
       AND p.finished_intro = 1
       AND p.discovery_paused = 0`,
    viewer.user_id,
  );
  const viewerMatch = asMatch(viewer, 0);
  const ranked = rows
    .map((row) => {
      if (!approved.has(row.user_id) || blocked.has(row.user_id) || liked.has(row.user_id) || passed.has(row.user_id)) return null;
      if (!showSamples && row.is_sample === 1) return null;
      const there = townByName(row.town);
      if (!there) return null;
      const miles = milesBetween(home, there);
      if (miles > viewer.distance_miles) return null;
      const age = years(row.date_of_birth);
      if (age < viewer.age_min || age > viewer.age_max) return null;
      const other = asMatch(row, miles);
      const fit = compatible(viewerMatch, other);
      if (!fit.ok) return null;
      const shared = sharedInterestNames(viewerMatch.interests, other.interests).length;
      return { row, score: fit.score, reasons: fit.reasons, miles, shared };
    })
    .filter((item): item is Candidate => item != null);
  ranked.sort((a, b) => b.score - a.score || a.row.user_id.localeCompare(b.row.user_id));
  return ranked;
}

function years(dob: string): number {
  const [year, month, day] = dob.split("-").map(Number);
  const now = new Date();
  let age = now.getFullYear() - year;
  if ((now.getMonth() + 1) * 100 + now.getDate() < month * 100 + day) age -= 1;
  return age;
}

export function present(
  viewer: ProfileRow,
  item: { row: ProfileRow; reasons: string[]; miles: number },
) {
  return {
    profile: { ...toPublic(item.row, viewer.user_id, { distanceMiles: item.miles }), distanceLabel: roundedMiles(item.miles) },
    reasons: item.reasons,
    distanceLabel: roundedMiles(item.miles),
  };
}

export function interestMinimum(viewer: ProfileRow): number {
  if (viewer.interest_min == null) {
    const site = Number(setting("interest_overlap", "3"));
    return Number.isInteger(site) && site >= 0 ? site : 3;
  }
  return Math.max(0, Number(viewer.interest_min));
}

export function todaysSpark(viewer: ProfileRow) {
  const day = londonDay();
  const interestThreshold = interestMinimum(viewer);
  if (viewer.discovery_paused === 1) {
    return { day, paused: true, people: [], extraAvailable: 0, interestThreshold, emptyBecauseThreshold: false, blockedByThreshold: 0 };
  }
  const everyone = eligible(viewer);
  const pool = everyone.filter((item) => passesInterestThreshold(item.shared, interestThreshold));
  const emptyBecauseThreshold = pool.length === 0 && everyone.length > 0 && interestThreshold > 0;
  const blockedByThreshold = everyone.length - pool.length;
  const poolIds = new Set(pool.map((item) => item.row.user_id));
  let stored = all<{ target_id: string; reasons: string; position: number }>(
    "SELECT target_id, reasons, position FROM sparks WHERE user_id = ? AND day = ? ORDER BY position ASC",
    viewer.user_id,
    day,
  );
  if (stored.length === 0 && pool.length > 0) {
    pool.slice(0, 5).forEach((item, index) => {
      run(
        "INSERT OR IGNORE INTO sparks (user_id, day, target_id, position, reasons) VALUES (?, ?, ?, ?, ?)",
        viewer.user_id,
        day,
        item.row.user_id,
        index,
        JSON.stringify(item.reasons),
      );
    });
    stored = all(
      "SELECT target_id, reasons, position FROM sparks WHERE user_id = ? AND day = ? ORDER BY position ASC",
      viewer.user_id,
      day,
    );
  }
  const people = stored
    .filter((row) => poolIds.has(row.target_id))
    .map((row) => {
      const item = pool.find((candidate) => candidate.row.user_id === row.target_id)!;
      const reasons = item.reasons.length ? item.reasons : (JSON.parse(row.reasons) as string[]);
      return present(viewer, { row: item.row, reasons, miles: item.miles });
    });
  const picked = new Set(stored.map((row) => row.target_id));
  const extraAvailable = pool.filter((item) => !picked.has(item.row.user_id)).length;
  return { day, paused: false, people, extraAvailable, interestThreshold, emptyBecauseThreshold, blockedByThreshold };
}

export function extraSpark(viewer: ProfileRow) {
  const today = todaysSpark(viewer);
  if (today.paused) return { people: [] as ReturnType<typeof present>[] };
  const picked = new Set(
    all<{ target_id: string }>("SELECT target_id FROM sparks WHERE user_id = ? AND day = ?", viewer.user_id, today.day).map(
      (row) => row.target_id,
    ),
  );
  const people = eligible(viewer)
    .filter((item) => passesInterestThreshold(item.shared, interestMinimum(viewer)))
    .filter((item) => !picked.has(item.row.user_id))
    .slice(0, 8)
    .map((item) => present(viewer, item));
  return { people };
}

export function passedPeople(viewer: ProfileRow) {
  const home = townByName(viewer.town);
  const rows = all<ProfileRow>(
    `${PROFILE_SQL}
     JOIN passes s ON s.to_id = p.user_id
     WHERE s.from_id = ?
       AND u.suspended_at IS NULL
     ORDER BY s.created_at DESC`,
    viewer.user_id,
  );
  return rows
    .filter((row) => {
      if (!home) return false;
      const blocked = all<{ ok: number }>(
        `SELECT 1 AS ok FROM blocks WHERE (blocker_id = ? AND blocked_id = ?) OR (blocker_id = ? AND blocked_id = ?)`,
        viewer.user_id,
        row.user_id,
        row.user_id,
        viewer.user_id,
      );
      return blocked.length === 0;
    })
    .map((row) => {
      const there = townByName(row.town);
      const miles = home && there ? milesBetween(home, there) : 0;
      const fit = compatible(asMatch(viewer, 0), asMatch(row, miles));
      const reasons = fit.ok
        ? fit.reasons
        : ["A dealbreaker you set now filters them out of Today's Spark. Saying hello again is still up to you."];
      return present(viewer, { row, reasons, miles });
    });
}

export function localDensity(viewer: ProfileRow): { real: number; samples: number } {
  const home = townByName(viewer.town);
  if (!home) return { real: 0, samples: 0 };
  const blocked = new Set<string>();
  for (const row of all<{ id: string }>("SELECT blocked_id AS id FROM blocks WHERE blocker_id = ?", viewer.user_id)) blocked.add(row.id);
  for (const row of all<{ id: string }>("SELECT blocker_id AS id FROM blocks WHERE blocked_id = ?", viewer.user_id)) blocked.add(row.id);
  const approved = new Set(
    all<{ id: string }>("SELECT DISTINCT user_id AS id FROM videos WHERE status = 'approved'").map((row) => row.id),
  );
  const rows = all<ProfileRow>(
    `${PROFILE_SQL} WHERE p.user_id != ? AND u.suspended_at IS NULL AND p.finished_intro = 1 AND p.discovery_paused = 0`,
    viewer.user_id,
  );
  let real = 0;
  let samples = 0;
  for (const row of rows) {
    if (!approved.has(row.user_id) || blocked.has(row.user_id)) continue;
    const there = townByName(row.town);
    if (!there || milesBetween(home, there) > viewer.distance_miles) continue;
    const age = years(row.date_of_birth);
    if (age < viewer.age_min || age > viewer.age_max) continue;
    if (row.is_sample === 1) samples += 1;
    else real += 1;
  }
  return { real, samples };
}

export function reloadViewer(userId: string): ProfileRow | undefined {
  return loadProfile(userId);
}
