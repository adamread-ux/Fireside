import { all, get } from "./db.ts";
import { flag, setting } from "./settings.ts";

function count(sql: string, ...params: unknown[]): number {
  return Number(get<{ n: number }>(sql, ...params)?.n ?? 0);
}

export function adminOverview(now = Date.now()) {
  const day = 86_400_000;
  const real = "u.role = 'member' AND p.is_sample = 0 AND u.suspended_at IS NULL";
  const members = count(`SELECT COUNT(*) AS n FROM users u JOIN profiles p ON p.user_id = u.id WHERE ${real}`);
  const dau = count(`SELECT COUNT(*) AS n FROM users u JOIN profiles p ON p.user_id = u.id WHERE ${real} AND p.last_active_at > ?`, now - day);
  const mau = count(`SELECT COUNT(*) AS n FROM users u JOIN profiles p ON p.user_id = u.id WHERE ${real} AND p.last_active_at > ?`, now - 30 * day);
  const areas = all<{ town: string; n: number }>(
    `SELECT p.town AS town, COUNT(*) AS n FROM users u JOIN profiles p ON p.user_id = u.id WHERE ${real} GROUP BY p.town ORDER BY n DESC`,
  );
  const withVideo = count(
    `SELECT COUNT(DISTINCT v.user_id) AS n FROM videos v JOIN profiles p ON p.user_id = v.user_id JOIN users u ON u.id = p.user_id WHERE v.status = 'approved' AND ${real}`,
  );
  const withPrompts = count(
    `SELECT COUNT(*) AS n FROM users u JOIN profiles p ON p.user_id = u.id WHERE ${real} AND p.prompts != '[]' AND p.interests != '[]'`,
  );
  const withIntention = count(
    `SELECT COUNT(*) AS n FROM users u JOIN profiles p ON p.user_id = u.id WHERE ${real} AND p.details LIKE '%"intention":%' AND p.details NOT LIKE '%"intention":""%'`,
  );
  const matches = count("SELECT COUNT(*) AS n FROM matches");
  const membersWithMatch = count(
    `SELECT COUNT(DISTINCT m.user_id) AS n FROM (
       SELECT user_a AS user_id FROM matches
       UNION
       SELECT user_b AS user_id FROM matches
     ) m JOIN profiles p ON p.user_id = m.user_id JOIN users u ON u.id = p.user_id WHERE ${real}`,
  );
  const conversations = count(
    `SELECT COUNT(*) AS n FROM (
       SELECT match_id FROM messages GROUP BY match_id HAVING COUNT(*) >= 2
     )`,
  );
  const confirmedDates = count("SELECT COUNT(*) AS n FROM date_plans WHERE status = 'confirmed'");
  const membership = {
    launchFree: count("SELECT COUNT(*) AS n FROM profiles WHERE membership_status = 'launch_free' AND is_sample = 0"),
    founding: count("SELECT COUNT(*) AS n FROM profiles WHERE membership_status = 'founding' AND is_sample = 0"),
    cancelled: count("SELECT COUNT(*) AS n FROM profiles WHERE membership_status = 'cancelled' AND is_sample = 0"),
    none: count("SELECT COUNT(*) AS n FROM profiles WHERE membership_status IN ('none', '') AND is_sample = 0"),
  };
  const cancellationReasons = all<{ reason: string; n: number }>(
    `SELECT cancel_reason AS reason, COUNT(*) AS n FROM profiles WHERE membership_status = 'cancelled' AND cancel_reason != '' GROUP BY cancel_reason ORDER BY n DESC`,
  );
  const cohort = count(
    `SELECT COUNT(*) AS n FROM users u JOIN profiles p ON p.user_id = u.id WHERE ${real} AND u.created_at < ?`,
    now - 7 * day,
  );
  const cohortActive = count(
    `SELECT COUNT(*) AS n FROM users u JOIN profiles p ON p.user_id = u.id WHERE ${real} AND u.created_at < ? AND p.last_active_at > ?`,
    now - 7 * day,
    now - 7 * day,
  );
  const feedback = all<{ category: string; n: number }>(
    "SELECT category, COUNT(*) AS n FROM feedback GROUP BY category ORDER BY n DESC",
  );
  return {
    members,
    samples: count("SELECT COUNT(*) AS n FROM profiles WHERE is_sample = 1"),
    dau,
    mau,
    areas,
    verification: {
      videoApproved: withVideo,
      idMarked: count(`SELECT COUNT(*) AS n FROM users u JOIN profiles p ON p.user_id = u.id WHERE ${real} AND p.id_verified = 1`),
      selfieStub: count(`SELECT COUNT(*) AS n FROM users u JOIN profiles p ON p.user_id = u.id WHERE ${real} AND p.selfie_status = 'stubbed'`),
      note: "ID and selfie checks are stubs. These counts are not real verification.",
    },
    profileCompletion: {
      withPromptsAndInterests: withPrompts,
      withIntention: withIntention,
      withVideo,
      members,
    },
    matches,
    messages: count("SELECT COUNT(*) AS n FROM messages"),
    membersWithMatch,
    matchRate: members ? membersWithMatch / members : 0,
    conversations,
    conversationRate: matches ? conversations / matches : 0,
    confirmedDates,
    membership,
    cancellationReasons,
    retention: {
      cohort,
      active: cohortActive,
      note: cohort === 0 ? "Not enough history yet. Retention needs members who joined more than a week ago." : "",
    },
    openReports: count("SELECT COUNT(*) AS n FROM reports WHERE status = 'open'"),
    openFlags: count("SELECT COUNT(*) AS n FROM flags WHERE status = 'open'"),
    feedback,
    errors24h: count("SELECT COUNT(*) AS n FROM errors WHERE created_at > ?", now - day),
    pendingVideos: count("SELECT COUNT(*) AS n FROM videos WHERE status = 'pending'"),
    liveProfiles: count("SELECT COUNT(*) AS n FROM videos WHERE status = 'approved'"),
    autoApprove: flag("video_auto_approve"),
    showSamples: flag("show_samples", true),
    freeLaunch: flag("free_launch", true),
    foundingOffer: flag("founding_offer", true),
    sampleAutoLike: flag("sample_auto_like"),
    requireIdToMessage: flag("require_id_to_message", true),
    retentionDays: Number(setting("retention_days", "365")),
    interestOverlap: Number(setting("interest_overlap", "3")) || 3,
    revenue: {
      live: false,
      collected: "£0.00",
      note: "Payments are not connected. No money has been taken.",
    },
  };
}
