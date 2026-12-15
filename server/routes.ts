import { spawnSync } from "node:child_process";
import { join } from "node:path";
import type { Context, Hono } from "hono";
import {
  BUDGETS,
  CANCEL_REASONS,
  CLOSE_NOTES,
  CONSENT_VERSION,
  DAY_PARTS,
  EVENT_KINDS,
  FEEDBACK_CATEGORIES,
  REACTIONS,
  REPORT_REASONS,
  SHARED_QUESTIONS,
  STILL_KEEN_NOTE,
  VENUES,
  type ReportReason,
} from "../shared/copy.ts";
import { icebreakers, normaliseDetails, type MatchPerson } from "../shared/profile.ts";
import { INTEREST_MAX, INTEREST_MIN, isKnownInterest, normaliseInterestList } from "../shared/interests.ts";
import { mentionsChildDetail, scanMessage, seriousScam } from "../shared/safety.ts";
import { londonDay } from "../shared/safety.ts";
import { townByName } from "../shared/towns.ts";
import { deleteAccount } from "./account.ts";
import { adminOverview } from "./admin-stats.ts";
import { audit, raiseFlag } from "./audit.ts";
import {
  checkPassword,
  clearSession,
  currentUser,
  hashPassword,
  newId,
  passwordLengthOk,
  requireAdmin,
  requireUser,
  sessionToken,
  setSession,
  touchActivity,
  type SessionUser,
} from "./auth.ts";
import { billingStatus, startCheckout } from "./billing.ts";
import { chatFor, chatsFor, loadMatch, waitingOnYou } from "./chatview.ts";
import { dataDir } from "./config.ts";
import { all, get, run } from "./db.ts";
import { requestCount } from "./metrics.ts";
import { mediaType, readMedia, removeMedia, saveMedia } from "./files.ts";
import { markTyping } from "./presence.ts";
import { allow } from "./ratelimit.ts";
import {
  ageFromDob,
  approvedVideo,
  blockedEither,
  detailsOf,
  interestsOf,
  latestVideo,
  loadProfile,
  mePayload,
  pair,
  promptsOf,
  toPublic,
  type ProfileRow,
} from "./people.ts";
import { flag, setSetting } from "./settings.ts";
import { extraSpark, localDensity, passedPeople, todaysSpark } from "./spark.ts";
import { verificationInfo } from "./verification.ts";

const DAY = 24 * 60 * 60 * 1000;
const EDIT_WINDOW = 15 * 60 * 1000;
const REPORT_IDS = new Set(REPORT_REASONS.map((item) => item.id));

function isUser(value: SessionUser | Response): value is SessionUser {
  return !(value instanceof Response);
}

function member(c: Context, allowSuspended = false): SessionUser | Response {
  if (!allowSuspended) return requireUser(c);
  const user = currentUser(c);
  if (!user) return c.json({ error: "Please log in." }, 401);
  return user;
}

async function readJson(c: Context): Promise<Record<string, unknown>> {
  const body = await c.req.json().catch(() => null);
  return body && typeof body === "object" ? (body as Record<string, unknown>) : {};
}

function nameOk(name: string): boolean {
  const trimmed = name.trim();
  return trimmed.length >= 2 && trimmed.length <= 24 && /^[\p{L}][\p{L} '\u2019-]{0,23}$/u.test(trimmed);
}

function dobProblem(dob: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dob)) return "Enter your date of birth.";
  const [year, month, day] = dob.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    return "Enter a real date of birth.";
  }
  const age = ageFromDob(dob);
  if (age < 18) return "Fireside is for adults aged 18 and over.";
  if (age < 30 || age > 45) return "Fireside is for ages 30 to 45.";
  return null;
}

function payload(userId: string) {
  const profile = loadProfile(userId);
  return profile ? mePayload(profile) : null;
}

function asMatch(row: ProfileRow): MatchPerson {
  return {
    id: row.user_id,
    town: row.town,
    interests: interestsOf(row),
    prompts: promptsOf(row),
    details: detailsOf(row),
    lastActiveAt: row.last_active_at || 0,
    distanceMiles: 0,
  };
}

function ensureMatch(a: string, b: string, opener: string, openerFrom: string): string {
  const [userA, userB] = pair(a, b);
  const existing = get<{ id: string }>("SELECT id FROM matches WHERE user_a = ? AND user_b = ?", userA, userB);
  if (existing) return existing.id;
  const id = newId();
  const now = Date.now();
  run("INSERT INTO matches (id, user_a, user_b, created_at) VALUES (?, ?, ?, ?)", id, userA, userB, now);
  if (opener.trim() && get<{ is_sample: number }>("SELECT is_sample FROM profiles WHERE user_id = ?", openerFrom)?.is_sample === 1) {
    run("INSERT INTO messages (id, match_id, sender_id, body, created_at, kind) VALUES (?, ?, ?, ?, ?, 'text')", newId(), id, openerFrom, opener.trim(), now);
  }
  return id;
}

function sparkBody(profile: ProfileRow) {
  const density = { ...localDensity(profile), showSamples: flag("show_samples", true) };
  if (profile.discovery_paused === 1) {
    return { day: londonDay(), paused: true, heldForReplies: false, waiting: 0, extraAvailable: 0, density, people: [] };
  }
  const waiting = waitingOnYou(profile.user_id);
  const spark = todaysSpark(profile);
  if (waiting >= 3) {
    return { ...spark, people: [], extraAvailable: 0, heldForReplies: true, waiting, density };
  }
  return { ...spark, heldForReplies: false, waiting, density };
}

function reportCopy(status: string): string {
  if (status === "suspended") return "Reviewed. We've limited this account.";
  if (status === "dismissed") return "Reviewed. We didn't suspend the account.";
  return "Received. A person will look at this.";
}

export function mount(app: Hono) {
  app.post("/api/auth/signup", async (c) => {
    const body = await readJson(c);
    const email = String(body.email ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");
    const name = String(body.name ?? "").trim();
    const dob = String(body.dob ?? "");
    const town = String(body.town ?? "");
    const consents = (body.consents ?? {}) as Record<string, unknown>;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 120) return c.json({ error: "Enter a real email address." }, 400);
    if (!passwordLengthOk(password)) return c.json({ error: "Use a password of 8 to 200 characters." }, 400);
    if (!nameOk(name)) return c.json({ error: "Use a first name, letters only." }, 400);
    const dobError = dobProblem(dob);
    if (dobError) return c.json({ error: dobError }, 400);
    if (!townByName(town)) return c.json({ error: "Choose a town in Kent." }, 400);
    for (const kind of ["terms", "privacy", "age", "guidelines"]) {
      if (consents[kind] !== true) return c.json({ error: "Please confirm you're 18 or over, and agree to the terms, privacy notice and community guidelines." }, 400);
    }
    if (get("SELECT 1 AS ok FROM users WHERE email = ?", email)) return c.json({ error: "That email already has an account. Log in instead." }, 409);
    const id = newId();
    const now = Date.now();
    run("INSERT INTO users (id, email, password_hash, role, created_at) VALUES (?, ?, ?, 'member', ?)", id, email, hashPassword(password), now);
    run(
      `INSERT INTO profiles (user_id, name, date_of_birth, town, visual, last_active_at) VALUES (?, ?, ?, ?, ?, ?)`,
      id,
      name,
      dob,
      townByName(town)!.name,
      JSON.stringify({ from: "#f6e6d4", to: "#b5522a", motif: "arch" }),
      now,
    );
    for (const kind of ["terms", "privacy", "age", "guidelines"]) {
      run("INSERT INTO consents (id, user_id, kind, version, granted, created_at) VALUES (?, ?, ?, ?, 1, ?)", newId(), id, kind, CONSENT_VERSION, now);
    }
    const duplicate = get("SELECT user_id FROM profiles WHERE lower(name) = lower(?) AND date_of_birth = ? AND user_id != ?", name, dob, id);
    if (duplicate) raiseFlag(id, "duplicate", "Same name and date of birth as another profile.");
    audit(id, "signup", id);
    setSession(c, id);
    return c.json({ me: payload(id) });
  });

  app.post("/api/auth/login", async (c) => {
    const body = await readJson(c);
    const email = String(body.email ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");
    if (password.length > 200) return c.json({ error: "Email or password is wrong." }, 401);
    const user = get<{ id: string; password_hash: string; suspended_at: number | null }>("SELECT id, password_hash, suspended_at FROM users WHERE email = ?", email);
    if (!user || !checkPassword(password, user.password_hash)) return c.json({ error: "Email or password is wrong." }, 401);
    setSession(c, user.id);
    audit(user.id, "login", user.id);
    touchActivity(user.id);
    return c.json({ me: payload(user.id), suspended: Boolean(user.suspended_at) });
  });

  app.post("/api/auth/logout", (c) => {
    const user = currentUser(c);
    clearSession(c, sessionToken(c));
    if (user) audit(user.id, "logout", user.id);
    return c.json({ ok: true });
  });

  app.get("/api/me", (c) => {
    const user = member(c, true);
    if (!isUser(user)) return user;
    const me = payload(user.id);
    if (!me) return c.json({ error: "Profile missing." }, 404);
    if (!user.suspended_at) touchActivity(user.id);
    const note = get<{ suspension_note: string }>("SELECT suspension_note FROM users WHERE id = ?", user.id);
    return c.json({
      me,
      suspended: Boolean(user.suspended_at),
      suspensionNote: user.suspended_at ? note?.suspension_note || "A moderator has paused this account." : "",
      billing: billingStatus(),
      verification: verificationInfo(),
    });
  });

  app.patch("/api/me/profile", async (c) => {
    const user = member(c);
    if (!isUser(user)) return user;
    const body = await readJson(c);
    const profile = loadProfile(user.id);
    if (!profile) return c.json({ error: "Profile missing." }, 404);
    if (Array.isArray(body.prompts)) {
      const clean = body.prompts
        .filter((item) => item && typeof item === "object")
        .map((item) => item as { question?: string; answer?: string })
        .filter((item) => typeof item.question === "string" && typeof item.answer === "string")
        .map((item) => ({ question: item.question!.slice(0, 80), answer: item.answer!.trim().slice(0, 180) }))
        .filter((item) => item.answer.length >= 10);
      if (clean.length < 2) return c.json({ error: "Answer at least two prompts." }, 400);
      if (clean.some((item) => mentionsChildDetail(item.answer))) return c.json({ error: "Please don't include children's names, schools or routines." }, 400);
      run("UPDATE profiles SET prompts = ? WHERE user_id = ?", JSON.stringify(clean), user.id);
    }
    if (Array.isArray(body.interests)) {
      const interests = normaliseInterestList(body.interests.map((item) => String(item).slice(0, 40)));
      if (interests.length < INTEREST_MIN) return c.json({ error: `Pick at least ${INTEREST_MIN} interests. Five is enough for a good profile.` }, 400);
      if (interests.length > INTEREST_MAX) return c.json({ error: `Pick up to ${INTEREST_MAX} interests.` }, 400);
      if (interests.some((item) => !isKnownInterest(item))) return c.json({ error: "Choose interests from the list." }, 400);
      if (interests.some((item) => mentionsChildDetail(item))) return c.json({ error: "Please don't include children's names, schools or routines." }, 400);
      run("UPDATE profiles SET interests = ? WHERE user_id = ?", JSON.stringify(interests), user.id);
    }
    if (body.interestMin === null) {
      run("UPDATE profiles SET interest_min = NULL WHERE user_id = ?", user.id);
    } else if (body.interestMin != null) {
      const minimum = Number(body.interestMin);
      if (!Number.isInteger(minimum) || minimum < 0 || minimum > 15) return c.json({ error: "Choose a number from 0 to 15." }, 400);
      run("UPDATE profiles SET interest_min = ? WHERE user_id = ?", minimum, user.id);
    }
    if (body.details && typeof body.details === "object") {
      const next = normaliseDetails(body.details, detailsOf(loadProfile(user.id)!));
      if (!next.ok) return c.json({ error: next.error }, 400);
      run("UPDATE profiles SET details = ? WHERE user_id = ?", JSON.stringify(next.details), user.id);
    }
    if (body.ageMin != null || body.ageMax != null || body.distanceMiles != null) {
      const current = loadProfile(user.id)!;
      const ageMin = clamp(Number(body.ageMin ?? current.age_min), 30, 45);
      const ageMax = clamp(Number(body.ageMax ?? current.age_max), ageMin, 45);
      const distanceMiles = clamp(Number(body.distanceMiles ?? current.distance_miles), 5, 80);
      run("UPDATE profiles SET age_min = ?, age_max = ?, distance_miles = ? WHERE user_id = ?", ageMin, ageMax, distanceMiles, user.id);
    }
    const toggles: [string, string][] = [
      ["readReceipts", "read_receipts"],
      ["showTyping", "show_typing"],
      ["mediaOptIn", "media_opt_in"],
      ["notifyMessages", "notify_messages"],
      ["notifyMatches", "notify_matches"],
      ["notifyDates", "notify_dates"],
    ];
    for (const [key, column] of toggles) {
      if (typeof body[key] === "boolean") run(`UPDATE profiles SET ${column} = ? WHERE user_id = ?`, body[key] ? 1 : 0, user.id);
    }
    return c.json({ me: payload(user.id) });
  });

  app.post("/api/me/video", async (c) => {
    const user = member(c);
    if (!isUser(user)) return user;
    const type = c.req.header("content-type") || "";
    if (!type.startsWith("video/")) return c.json({ error: "Record a video in the app. Uploading a file isn’t allowed." }, 400);
    const bytes = Buffer.from(await c.req.arrayBuffer());
    if (bytes.length < 1000 || bytes.length > 20_000_000) return c.json({ error: "That recording didn’t come through. Try again." }, 400);
    const claimed = Number(c.req.header("x-video-seconds"));
    if (!Number.isFinite(claimed) || claimed < 10 || claimed > 15) return c.json({ error: "Intros are 10 to 15 seconds." }, 400);
    const id = newId();
    const ext = type.includes("mp4") ? "mp4" : "webm";
    const stored = saveMedia(id, ext, bytes);
    const probed = probeDuration(stored);
    if (probed != null && (probed < 9 || probed > 17)) return c.json({ error: "Intros are 10 to 15 seconds." }, 400);
    const auto = flag("video_auto_approve");
    const status = auto ? "approved" : "pending";
    const now = Date.now();
    run("INSERT INTO videos (id, user_id, path, seconds, status, created_at, reviewed_at) VALUES (?, ?, ?, ?, ?, ?, ?)", id, user.id, stored, Math.round(claimed), status, now, auto ? now : null);
    return c.json({ me: payload(user.id), video: { id, status } });
  });

  app.post("/api/me/voice", async (c) => {
    const user = member(c);
    if (!isUser(user)) return user;
    const type = c.req.header("content-type") || "";
    if (!type.startsWith("audio/")) return c.json({ error: "Record a voice note in the app." }, 400);
    const bytes = Buffer.from(await c.req.arrayBuffer());
    const claimed = Number(c.req.header("x-audio-seconds"));
    if (!Number.isFinite(claimed) || claimed < 3 || claimed > 30 || bytes.length < 400 || bytes.length > 1_500_000) {
      return c.json({ error: "Voice intros are 3 to 30 seconds." }, 400);
    }
    const profile = loadProfile(user.id);
    if (profile?.voice_path) removeMedia(profile.voice_path);
    const ext = type.includes("mp4") ? "m4a" : type.includes("ogg") ? "ogg" : "webm";
    const id = newId();
    const stored = saveMedia(id, ext, bytes);
    run("UPDATE profiles SET voice_path = ? WHERE user_id = ?", stored, user.id);
    return c.json({ me: payload(user.id) });
  });

  app.post("/api/me/photos", async (c) => {
    const user = member(c);
    if (!isUser(user)) return user;
    const count = Number(get<{ n: number }>("SELECT COUNT(*) AS n FROM photos WHERE user_id = ?", user.id)?.n ?? 0);
    if (count >= 3) return c.json({ error: "Three extra photos is enough." }, 400);
    const type = c.req.header("content-type") || "";
    if (!type.startsWith("image/")) return c.json({ error: "Take the photo in the app. Gallery uploads aren’t used." }, 400);
    const bytes = Buffer.from(await c.req.arrayBuffer());
    if (bytes.length < 1000 || bytes.length > 5_000_000) return c.json({ error: "That photo didn’t come through." }, 400);
    const ext = type.includes("png") ? "png" : type.includes("webp") ? "webp" : "jpg";
    const id = newId();
    const stored = saveMedia(id, ext, bytes);
    run("INSERT INTO photos (id, user_id, path, created_at) VALUES (?, ?, ?, ?)", id, user.id, stored, Date.now());
    return c.json({ me: payload(user.id) });
  });

  app.delete("/api/me/photos/:id", (c) => {
    const user = member(c);
    if (!isUser(user)) return user;
    const photo = get<{ path: string }>("SELECT path FROM photos WHERE id = ? AND user_id = ?", c.req.param("id"), user.id);
    if (!photo) return c.json({ error: "That photo isn’t here." }, 404);
    removeMedia(photo.path);
    run("DELETE FROM photos WHERE id = ?", c.req.param("id"));
    return c.json({ me: payload(user.id) });
  });

  app.post("/api/me/verification", (c) => {
    const user = member(c);
    if (!isUser(user)) return user;
    const info = verificationInfo();
    if (!info.stub) return c.json({ error: "The identity provider has to confirm this." }, 400);
    run("UPDATE profiles SET id_verified = 1, id_skipped = 0 WHERE user_id = ?", user.id);
    audit(user.id, "id_stub", user.id);
    return c.json({ me: payload(user.id), verification: info });
  });

  app.post("/api/me/verification/skip", (c) => {
    const user = member(c);
    if (!isUser(user)) return user;
    run("UPDATE profiles SET id_skipped = 1 WHERE user_id = ?", user.id);
    return c.json({ me: payload(user.id) });
  });

  app.post("/api/me/selfie", (c) => {
    const user = member(c);
    if (!isUser(user)) return user;
    run("UPDATE profiles SET selfie_status = 'stubbed' WHERE user_id = ?", user.id);
    audit(user.id, "selfie_stub", user.id);
    return c.json({
      me: payload(user.id),
      stub: true,
      stored: false,
      note: "No selfie was stored. This is not a real check until a provider is connected.",
    });
  });

  app.post("/api/me/finish", (c) => {
    const user = member(c);
    if (!isUser(user)) return user;
    if (!latestVideo(user.id)) return c.json({ error: "Record your intro first." }, 400);
    run("UPDATE profiles SET finished_intro = 1 WHERE user_id = ?", user.id);
    return c.json({ me: payload(user.id) });
  });

  app.post("/api/me/membership", async (c) => {
    const user = member(c);
    if (!isUser(user)) return user;
    const checkout = await startCheckout(user.id);
    const billing = billingStatus();
    const status = billing.freeLaunch ? "launch_free" : billing.foundingOffer ? "founding" : "pending";
    run("UPDATE profiles SET member = ?, membership_status = ?, cancelled_at = NULL WHERE user_id = ?", status === "pending" ? 0 : 1, status, user.id);
    audit(user.id, "membership", status);
    return c.json({ me: payload(user.id), checkout, billing });
  });

  app.post("/api/me/cancel", async (c) => {
    const user = member(c);
    if (!isUser(user)) return user;
    const body = await readJson(c);
    const reason = String(body.reason ?? "").trim().slice(0, 80);
    if (reason && !CANCEL_REASONS.includes(reason as (typeof CANCEL_REASONS)[number])) return c.json({ error: "Choose a reason, or skip it." }, 400);
    const now = Date.now();
    run(
      "UPDATE profiles SET member = 0, membership_status = 'cancelled', cancelled_at = ?, cancel_reason = ?, discovery_paused = 1 WHERE user_id = ?",
      now,
      reason,
      user.id,
    );
    if (reason || String(body.note ?? "").trim()) {
      run(
        "INSERT INTO feedback (id, user_id, category, body, created_at) VALUES (?, ?, 'cancellation', ?, ?)",
        newId(),
        user.id,
        `${reason}${body.note ? ` — ${String(body.note).trim().slice(0, 280)}` : ""}`.trim(),
        now,
      );
    }
    audit(user.id, "cancel_membership", reason);
    return c.json({ me: payload(user.id), billing: billingStatus() });
  });

  app.post("/api/me/focus", async (c) => {
    const user = member(c);
    if (!isUser(user)) return user;
    const body = await readJson(c);
    run("UPDATE profiles SET discovery_paused = ? WHERE user_id = ?", body.paused ? 1 : 0, user.id);
    audit(user.id, body.paused ? "focus_on" : "focus_off", user.id);
    return c.json({ me: payload(user.id) });
  });

  app.get("/api/me/export", (c) => {
    const user = member(c, true);
    if (!isUser(user)) return user;
    const profile = loadProfile(user.id);
    if (!profile) return c.json({ error: "Profile missing." }, 404);
    const consents = all("SELECT kind, version, granted, created_at FROM consents WHERE user_id = ? ORDER BY created_at", user.id);
    const messages = all("SELECT match_id, body, created_at, kind FROM messages WHERE sender_id = ? ORDER BY created_at", user.id);
    const feedback = all("SELECT category, body, created_at FROM feedback WHERE user_id = ? ORDER BY created_at", user.id);
    const reports = all<{ reason: string; status: string; created_at: number }>("SELECT reason, status, created_at FROM reports WHERE reporter_id = ?", user.id);
    audit(user.id, "export", user.id);
    return c.json({
      exportedAt: new Date().toISOString(),
      profile: payload(user.id),
      consents,
      messagesSent: messages,
      feedback,
      reports: reports.map((row) => ({ ...row, outcome: reportCopy(row.status) })),
      note: "This is your own record. It does not include other people's contact details.",
    });
  });

  app.delete("/api/me", async (c) => {
    const user = member(c, true);
    if (!isUser(user)) return user;
    const body = await readJson(c);
    const row = get<{ password_hash: string }>("SELECT password_hash FROM users WHERE id = ?", user.id);
    if (!row || !checkPassword(String(body.password ?? ""), row.password_hash)) return c.json({ error: "That password doesn’t match." }, 401);
    audit(user.id, "delete_account", user.id);
    deleteAccount(user.id);
    clearSession(c, sessionToken(c));
    return c.json({ ok: true });
  });

  app.post("/api/me/appeal", async (c) => {
    const user = member(c, true);
    if (!isUser(user)) return user;
    if (!user.suspended_at) return c.json({ error: "This account isn’t paused." }, 400);
    const body = await readJson(c);
    const note = String(body.note ?? "").trim().slice(0, 500);
    if (note.length < 10) return c.json({ error: "Tell us briefly what you’d like reviewed." }, 400);
    run("INSERT INTO feedback (id, user_id, category, body, created_at) VALUES (?, ?, 'frustration', ?, ?)", newId(), user.id, `Appeal: ${note}`, Date.now());
    audit(user.id, "appeal", user.id);
    return c.json({ ok: true, message: "We’ve received your appeal. A person will read it." });
  });

  app.get("/api/billing", (c) => c.json(billingStatus()));

  app.get("/api/spark", (c) => {
    const user = member(c);
    if (!isUser(user)) return user;
    const profile = loadProfile(user.id);
    if (!profile?.finished_intro) return c.json({ error: "Finish joining first." }, 403);
    return c.json(sparkBody(profile));
  });

  app.get("/api/discover", (c) => {
    const user = member(c);
    if (!isUser(user)) return user;
    const profile = loadProfile(user.id);
    if (!profile?.finished_intro) return c.json({ error: "Finish joining first." }, 403);
    return c.json(sparkBody(profile));
  });

  app.get("/api/discover/extra", (c) => {
    const user = member(c);
    if (!isUser(user)) return user;
    const profile = loadProfile(user.id);
    if (!profile?.finished_intro) return c.json({ error: "Finish joining first." }, 403);
    if (profile.discovery_paused === 1 || waitingOnYou(user.id) >= 3) return c.json({ people: [], held: true });
    return c.json(extraSpark(profile));
  });

  app.get("/api/passed", (c) => {
    const user = member(c);
    if (!isUser(user)) return user;
    const profile = loadProfile(user.id);
    if (!profile) return c.json({ error: "Profile missing." }, 404);
    return c.json({ people: passedPeople(profile) });
  });

  app.post("/api/discover/:id/like", (c) => {
    const user = member(c);
    if (!isUser(user)) return user;
    const profile = loadProfile(user.id);
    if (!profile) return c.json({ error: "Profile missing." }, 404);
    if (profile.discovery_paused === 1) return c.json({ error: "Discovery is paused. Turn it back on when you want to say hello." }, 403);
    if (waitingOnYou(user.id) >= 3) {
      return c.json({ error: "You have conversations waiting. Reply, or close one kindly, before saying hello to someone new." }, 403);
    }
    const targetId = c.req.param("id");
    const target = loadProfile(targetId);
    if (!target || target.suspended_at || !target.finished_intro || target.discovery_paused === 1) return c.json({ error: "That person isn’t available." }, 404);
    if (targetId === user.id || blockedEither(user.id, targetId)) return c.json({ error: "That person isn’t available." }, 403);
    if (!approvedVideo(targetId)) return c.json({ error: "Their intro isn’t live yet." }, 403);
    if (!flag("show_samples", true) && target.is_sample === 1) return c.json({ error: "That person isn’t available." }, 404);
    const now = Date.now();
    run("INSERT OR IGNORE INTO likes (from_id, to_id, created_at) VALUES (?, ?, ?)", user.id, targetId, now);
    run("DELETE FROM passes WHERE from_id = ? AND to_id = ?", user.id, targetId);
    let matched = Boolean(get("SELECT 1 AS ok FROM likes WHERE from_id = ? AND to_id = ?", targetId, user.id));
    if (!matched && target.sample_likes_back === 1 && target.is_sample === 1 && flag("sample_auto_like")) {
      run("INSERT OR IGNORE INTO likes (from_id, to_id, created_at) VALUES (?, ?, ?)", targetId, user.id, now);
      matched = true;
    }
    let matchId: string | null = null;
    if (matched) matchId = ensureMatch(user.id, targetId, target.opener, targetId);
    return c.json({ matched, matchId, person: toPublic(target, user.id, { matched }) });
  });

  app.post("/api/discover/:id/pass", (c) => {
    const user = member(c);
    if (!isUser(user)) return user;
    run("INSERT OR IGNORE INTO passes (from_id, to_id, created_at) VALUES (?, ?, ?)", user.id, c.req.param("id"), Date.now());
    run("DELETE FROM sparks WHERE user_id = ? AND target_id = ?", user.id, c.req.param("id"));
    return c.json({ ok: true });
  });

  app.delete("/api/discover/:id/pass", (c) => {
    const user = member(c);
    if (!isUser(user)) return user;
    const target = c.req.param("id");
    if (blockedEither(user.id, target)) return c.json({ error: "A block stays in place." }, 403);
    run("DELETE FROM passes WHERE from_id = ? AND to_id = ?", user.id, target);
    return c.json({ ok: true });
  });

  app.delete("/api/passes", (c) => {
    const user = member(c);
    if (!isUser(user)) return user;
    run("DELETE FROM passes WHERE from_id = ?", user.id);
    return c.json({ ok: true });
  });

  app.get("/api/chats", (c) => {
    const user = member(c);
    if (!isUser(user)) return user;
    return c.json({ chats: chatsFor(user.id) });
  });

  app.get("/api/chats/:id", (c) => {
    const user = member(c);
    if (!isUser(user)) return user;
    const chat = chatFor(user.id, c.req.param("id"));
    if (!chat) return c.json({ error: "That chat isn’t here." }, 404);
    return c.json({ chat });
  });

  app.post("/api/chats/:id/read", (c) => {
    const user = member(c);
    if (!isUser(user)) return user;
    const match = loadMatch(user.id, c.req.param("id"));
    if (!match) return c.json({ error: "That chat isn’t here." }, 404);
    run(
      "INSERT INTO reads (user_id, match_id, read_at) VALUES (?, ?, ?) ON CONFLICT(user_id, match_id) DO UPDATE SET read_at = excluded.read_at",
      user.id,
      match.id,
      Date.now(),
    );
    return c.json({ ok: true });
  });

  app.post("/api/chats/:id/messages", async (c) => sendText(c));
  app.post("/api/chats/:id/typing", (c) => {
    const user = member(c);
    if (!isUser(user)) return user;
    const profile = loadProfile(user.id);
    const match = loadMatch(user.id, c.req.param("id"));
    if (!match || !profile || profile.show_typing === 0) return c.json({ ok: true });
    markTyping(match.id, user.id);
    return c.json({ ok: true });
  });

  app.patch("/api/chats/:id/messages/:messageId", async (c) => {
    const user = member(c);
    if (!isUser(user)) return user;
    const match = loadMatch(user.id, c.req.param("id"));
    if (!match) return c.json({ error: "That chat isn’t here." }, 404);
    if (get("SELECT 1 AS ok FROM chat_closures WHERE match_id = ?", match.id)) return c.json({ error: "This chat is closed." }, 403);
    const message = get<{ sender_id: string; created_at: number; kind: string }>("SELECT sender_id, created_at, kind FROM messages WHERE id = ? AND match_id = ?", c.req.param("messageId"), match.id);
    if (!message || message.sender_id !== user.id || message.kind !== "text") return c.json({ error: "That message can’t be edited." }, 404);
    if (Date.now() - message.created_at > EDIT_WINDOW) return c.json({ error: "Messages can be edited for 15 minutes." }, 403);
    const body = await readJson(c);
    const text = String(body.text ?? "").trim().slice(0, 500);
    if (!text) return c.json({ error: "Write a message first." }, 400);
    if (mentionsChildDetail(text)) return c.json({ error: "Please don't include children's names, schools or routines." }, 400);
    const scanned = scanMessage(text);
    run("UPDATE messages SET body = ?, edited_at = ?, caution = ?, caution_kinds = ? WHERE id = ?", text, Date.now(), scanned.caution ? 1 : 0, scanned.kinds.join(","), c.req.param("messageId"));
    return c.json({ chat: chatFor(user.id, match.id), cautionNote: scanned.caution ? "Take care with links, money and moving off Fireside." : "" });
  });

  app.post("/api/chats/:id/messages/:messageId/react", async (c) => {
    const user = member(c);
    if (!isUser(user)) return user;
    const match = loadMatch(user.id, c.req.param("id"));
    if (!match) return c.json({ error: "That chat isn’t here." }, 404);
    const body = await readJson(c);
    const emoji = String(body.emoji ?? "");
    if (!REACTIONS.includes(emoji as (typeof REACTIONS)[number])) return c.json({ error: "Choose one of the reactions." }, 400);
    const message = get("SELECT 1 AS ok FROM messages WHERE id = ? AND match_id = ?", c.req.param("messageId"), match.id);
    if (!message) return c.json({ error: "That message isn’t here." }, 404);
    run(
      "INSERT INTO reactions (message_id, user_id, emoji, created_at) VALUES (?, ?, ?, ?) ON CONFLICT(message_id, user_id) DO UPDATE SET emoji = excluded.emoji",
      c.req.param("messageId"),
      user.id,
      emoji,
      Date.now(),
    );
    return c.json({ chat: chatFor(user.id, match.id) });
  });

  app.post("/api/chats/:id/media-opt-in", (c) => {
    const user = member(c);
    if (!isUser(user)) return user;
    const match = loadMatch(user.id, c.req.param("id"));
    if (!match) return c.json({ error: "That chat isn’t here." }, 404);
    run("INSERT OR IGNORE INTO media_optins (match_id, user_id, created_at) VALUES (?, ?, ?)", match.id, user.id, Date.now());
    const count = Number(get<{ n: number }>("SELECT COUNT(*) AS n FROM media_optins WHERE match_id = ?", match.id)?.n ?? 0);
    if (count >= 2) run("UPDATE messages SET held = 0 WHERE match_id = ? AND held = 1", match.id);
    return c.json({ chat: chatFor(user.id, match.id) });
  });

  app.post("/api/chats/:id/voice", async (c) => sendMedia(c, "voice"));
  app.post("/api/chats/:id/media", async (c) => sendMedia(c, "image"));

  app.post("/api/chats/:id/close", async (c) => {
    const user = member(c);
    if (!isUser(user)) return user;
    const match = loadMatch(user.id, c.req.param("id"));
    if (!match) return c.json({ error: "That chat isn’t here." }, 404);
    if (get("SELECT 1 AS ok FROM chat_closures WHERE match_id = ?", match.id)) return c.json({ error: "This chat is already closed." }, 409);
    const body = await readJson(c);
    const text = String(body.text ?? "");
    if (!CLOSE_NOTES.includes(text as (typeof CLOSE_NOTES)[number])) return c.json({ error: "Choose one of the notes." }, 400);
    run("INSERT INTO chat_closures (match_id, closed_by, note, created_at) VALUES (?, ?, ?, ?)", match.id, user.id, text, Date.now());
    return c.json({ chat: chatFor(user.id, match.id) });
  });

  app.post("/api/chats/:id/keen", (c) => {
    const user = member(c);
    if (!isUser(user)) return user;
    if (needsId(user.id)) return c.json({ error: "Verify your ID before you can send a message." }, 403);
    const match = loadMatch(user.id, c.req.param("id"));
    if (!match) return c.json({ error: "That chat isn’t here." }, 404);
    const chat = chatFor(user.id, match.id);
    if (!chat?.nudge) return c.json({ chat });
    run("INSERT INTO messages (id, match_id, sender_id, body, created_at, kind) VALUES (?, ?, ?, ?, ?, 'text')", newId(), match.id, user.id, STILL_KEEN_NOTE, Date.now());
    return c.json({ chat: chatFor(user.id, match.id) });
  });

  app.get("/api/chats/:id/icebreakers", (c) => {
    const user = member(c);
    if (!isUser(user)) return user;
    const match = loadMatch(user.id, c.req.param("id"));
    if (!match) return c.json({ error: "That chat isn’t here." }, 404);
    const me = loadProfile(user.id);
    const otherId = match.user_a === user.id ? match.user_b : match.user_a;
    const other = loadProfile(otherId);
    if (!me || !other) return c.json({ suggestions: [] });
    return c.json({ suggestions: icebreakers(asMatch(me), asMatch(other)), autoSend: false });
  });

  app.get("/api/chats/:id/questions", (c) => {
    const user = member(c);
    if (!isUser(user)) return user;
    const match = loadMatch(user.id, c.req.param("id"));
    if (!match) return c.json({ error: "That chat isn’t here." }, 404);
    return c.json({ cards: questionCards(match, user.id), prompts: SHARED_QUESTIONS });
  });

  app.post("/api/chats/:id/questions", async (c) => {
    const user = member(c);
    if (!isUser(user)) return user;
    const match = loadMatch(user.id, c.req.param("id"));
    if (!match) return c.json({ error: "That chat isn’t here." }, 404);
    const body = await readJson(c);
    const prompt = String(body.prompt ?? "");
    if (!SHARED_QUESTIONS.includes(prompt as (typeof SHARED_QUESTIONS)[number])) return c.json({ error: "Choose one of the questions." }, 400);
    run("INSERT INTO question_cards (id, match_id, prompt, created_at) VALUES (?, ?, ?, ?)", newId(), match.id, prompt, Date.now());
    return c.json({ cards: questionCards(match, user.id) });
  });

  app.post("/api/chats/:id/questions/:cardId/answer", async (c) => {
    const user = member(c);
    if (!isUser(user)) return user;
    const match = loadMatch(user.id, c.req.param("id"));
    if (!match) return c.json({ error: "That chat isn’t here." }, 404);
    const card = get<{ id: string }>("SELECT id FROM question_cards WHERE id = ? AND match_id = ?", c.req.param("cardId"), match.id);
    if (!card) return c.json({ error: "That question isn’t here." }, 404);
    const body = await readJson(c);
    const text = String(body.text ?? "").trim().slice(0, 280);
    if (text.length < 2) return c.json({ error: "Write a short answer." }, 400);
    if (mentionsChildDetail(text)) return c.json({ error: "Please don't include children's names, schools or routines." }, 400);
    const column = match.user_a === user.id ? "answer_a" : "answer_b";
    run(`UPDATE question_cards SET ${column} = ? WHERE id = ?`, text, card.id);
    return c.json({ cards: questionCards(match, user.id) });
  });

  app.get("/api/venues", (c) => c.json({ venues: VENUES, budgets: BUDGETS, parts: DAY_PARTS, note: "A fixed list of public places. Fireside does not book tables or check opening times." }));

  app.get("/api/chats/:id/dates", (c) => {
    const user = member(c);
    if (!isUser(user)) return user;
    const match = loadMatch(user.id, c.req.param("id"));
    if (!match) return c.json({ error: "That chat isn’t here." }, 404);
    return c.json({ dates: datePlans(match.id) });
  });

  app.post("/api/chats/:id/dates", async (c) => {
    const user = member(c);
    if (!isUser(user)) return user;
    const match = loadMatch(user.id, c.req.param("id"));
    if (!match) return c.json({ error: "That chat isn’t here." }, 404);
    const body = await readJson(c);
    const venue = VENUES.find((item) => item.id === String(body.venueId ?? ""));
    const budget = BUDGETS.find((item) => item.id === String(body.budget ?? ""));
    const part = DAY_PARTS.find((item) => item.id === String(body.part ?? ""));
    const day = String(body.day ?? "");
    if (!venue || !budget || !part || !/^\d{4}-\d{2}-\d{2}$/.test(day) || day < londonDay()) {
      return c.json({ error: "Choose a place, a budget, a day and a time of day." }, 400);
    }
    const id = newId();
    const now = Date.now();
    run(
      "INSERT INTO date_plans (id, match_id, proposed_by, venue_id, budget, day, part, status, note, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, 'proposed', ?, ?, ?)",
      id,
      match.id,
      user.id,
      venue.id,
      budget.id,
      day,
      part.id,
      String(body.note ?? "").trim().slice(0, 180),
      now,
      now,
    );
    return c.json({ dates: datePlans(match.id) });
  });

  app.post("/api/dates/:id/respond", async (c) => {
    const user = member(c);
    if (!isUser(user)) return user;
    const plan = get<{ id: string; match_id: string; proposed_by: string; status: string }>("SELECT * FROM date_plans WHERE id = ?", c.req.param("id"));
    if (!plan || !loadMatch(user.id, plan.match_id)) return c.json({ error: "That plan isn’t here." }, 404);
    if (plan.proposed_by === user.id) return c.json({ error: "The other person confirms this." }, 403);
    const body = await readJson(c);
    const status = body.accept === true ? "confirmed" : "declined";
    run("UPDATE date_plans SET status = ?, updated_at = ? WHERE id = ?", status, Date.now(), plan.id);
    return c.json({ dates: datePlans(plan.match_id) });
  });

  app.post("/api/dates/:id/checkin", async (c) => {
    const user = member(c);
    if (!isUser(user)) return user;
    const plan = get<{ id: string; match_id: string; status: string }>("SELECT * FROM date_plans WHERE id = ?", c.req.param("id"));
    if (!plan || !loadMatch(user.id, plan.match_id) || plan.status !== "confirmed") return c.json({ error: "That plan isn’t confirmed." }, 404);
    const body = await readJson(c);
    const checkin = body.status === "home" ? "home" : body.status === "out" ? "out" : "";
    if (!checkin) return c.json({ error: "Tell us if you’re home, or still out and fine." }, 400);
    run("UPDATE date_plans SET checkin = ?, updated_at = ? WHERE id = ?", checkin, Date.now(), plan.id);
    return c.json({ dates: datePlans(plan.match_id), note: "This is a reminder for you. Fireside is not monitoring you and this is not an emergency service." });
  });

  app.post("/api/dates/:id/met", async (c) => {
    const user = member(c);
    if (!isUser(user)) return user;
    const plan = get<{ id: string; match_id: string }>("SELECT * FROM date_plans WHERE id = ?", c.req.param("id"));
    if (!plan || !loadMatch(user.id, plan.match_id)) return c.json({ error: "That plan isn’t here." }, 404);
    const body = await readJson(c);
    const met = body.met === "yes" || body.met === "no" || body.met === "rather_not" ? body.met : "";
    if (!met) return c.json({ error: "Choose an answer, or skip it." }, 400);
    run("UPDATE date_plans SET met = ?, updated_at = ? WHERE id = ?", met, Date.now(), plan.id);
    return c.json({ dates: datePlans(plan.match_id) });
  });

  app.get("/api/search", (c) => {
    const user = member(c);
    if (!isUser(user)) return user;
    const q = String(c.req.query("q") ?? "").trim().slice(0, 60);
    if (q.length < 2) return c.json({ hits: [] });
    const rows = all<{ id: string; match_id: string; body: string; created_at: number }>(
      `SELECT m.id, m.match_id, m.body, m.created_at FROM messages m
       JOIN matches t ON t.id = m.match_id
       WHERE (t.user_a = ? OR t.user_b = ?) AND m.body LIKE ? AND m.held = 0
       ORDER BY m.created_at DESC LIMIT 30`,
      user.id,
      user.id,
      `%${q.replace(/[%_]/g, "")}%`,
    );
    return c.json({
      hits: rows.map((row) => {
        const chat = chatFor(user.id, row.match_id);
        return { messageId: row.id, matchId: row.match_id, text: row.body.slice(0, 140), at: row.created_at, name: chat?.profile.name ?? "" };
      }),
    });
  });

  app.get("/api/events", (c) => {
    const user = member(c);
    if (!isUser(user)) return user;
    return c.json({ events: listEvents(user.id) });
  });

  app.get("/api/events/:id", (c) => {
    const user = member(c);
    if (!isUser(user)) return user;
    const event = listEvents(user.id).find((item) => item.id === c.req.param("id"));
    if (!event) return c.json({ error: "That event isn’t here." }, 404);
    return c.json({ event });
  });

  app.post("/api/events/:id/rsvp", (c) => {
    const user = member(c);
    if (!isUser(user)) return user;
    const event = get<{ id: string; capacity: number; status: string }>("SELECT id, capacity, status FROM events WHERE id = ?", c.req.param("id"));
    if (!event || event.status !== "open") return c.json({ error: "That event isn’t open." }, 404);
    const going = Number(get<{ n: number }>("SELECT COUNT(*) AS n FROM rsvps WHERE event_id = ?", event.id)?.n ?? 0);
    if (going >= event.capacity) return c.json({ error: "This one’s full." }, 409);
    run("INSERT OR IGNORE INTO rsvps (event_id, user_id, created_at) VALUES (?, ?, ?)", event.id, user.id, Date.now());
    return c.json({ event: listEvents(user.id).find((item) => item.id === event.id) });
  });

  app.delete("/api/events/:id/rsvp", (c) => {
    const user = member(c);
    if (!isUser(user)) return user;
    run("DELETE FROM rsvps WHERE event_id = ? AND user_id = ?", c.req.param("id"), user.id);
    return c.json({ ok: true });
  });

  app.post("/api/events/:id/report", async (c) => {
    const user = member(c);
    if (!isUser(user)) return user;
    const event = get("SELECT id FROM events WHERE id = ?", c.req.param("id"));
    if (!event) return c.json({ error: "That event isn’t here." }, 404);
    const body = await readJson(c);
    const reason = String(body.reason ?? "");
    if (!REPORT_IDS.has(reason as ReportReason)) return c.json({ error: "Choose a reason." }, 400);
    run(
      "INSERT INTO reports (id, reporter_id, target_id, reason, note, status, created_at, target_kind) VALUES (?, ?, ?, ?, ?, 'open', ?, 'event')",
      newId(),
      user.id,
      c.req.param("id"),
      reason,
      String(body.note ?? "").trim().slice(0, 280),
      Date.now(),
    );
    return c.json({ ok: true, message: "Received. A person will look at this. The organiser is not told it was you." });
  });

  app.post("/api/users/:id/report", async (c) => {
    const user = member(c);
    if (!isUser(user)) return user;
    const target = loadProfile(c.req.param("id"));
    if (!target || target.user_id === user.id) return c.json({ error: "That person isn’t available." }, 404);
    const body = await readJson(c);
    const reason = String(body.reason ?? "");
    if (!REPORT_IDS.has(reason as ReportReason)) return c.json({ error: "Choose a reason." }, 400);
    if (!allow(`report:${user.id}`, 10, 60 * 60 * 1000)) return c.json({ error: "You’ve sent several reports. Give it a little while." }, 429);
    run(
      "INSERT INTO reports (id, reporter_id, target_id, reason, note, status, created_at, target_kind) VALUES (?, ?, ?, ?, ?, 'open', ?, 'user')",
      newId(),
      user.id,
      target.user_id,
      reason,
      String(body.note ?? "").trim().slice(0, 280),
      Date.now(),
    );
    audit(user.id, "report", target.user_id, { reason });
    return c.json({ ok: true, message: `${target.name} won’t know it was you. You’ll see here when it’s been reviewed.` });
  });

  app.get("/api/reports/mine", (c) => {
    const user = member(c);
    if (!isUser(user)) return user;
    const rows = all<{ id: string; reason: string; status: string; created_at: number; target_kind: string }>(
      "SELECT id, reason, status, created_at, target_kind FROM reports WHERE reporter_id = ? ORDER BY created_at DESC",
      user.id,
    );
    return c.json({ reports: rows.map((row) => ({ ...row, outcome: reportCopy(row.status) })) });
  });

  app.post("/api/users/:id/block", (c) => {
    const user = member(c);
    if (!isUser(user)) return user;
    const target = loadProfile(c.req.param("id"));
    if (!target || target.user_id === user.id) return c.json({ error: "That person isn’t available." }, 404);
    run("INSERT OR IGNORE INTO blocks (blocker_id, blocked_id, created_at) VALUES (?, ?, ?)", user.id, target.user_id, Date.now());
    run("DELETE FROM sparks WHERE user_id = ? AND target_id = ?", user.id, target.user_id);
    audit(user.id, "block", target.user_id);
    return c.json({ ok: true });
  });

  app.delete("/api/users/:id/block", (c) => {
    const user = member(c);
    if (!isUser(user)) return user;
    run("DELETE FROM blocks WHERE blocker_id = ? AND blocked_id = ?", user.id, c.req.param("id"));
    return c.json({ ok: true });
  });

  app.get("/api/blocks", (c) => {
    const user = member(c);
    if (!isUser(user)) return user;
    const rows = all<ProfileRow>(
      `SELECT p.*, u.email, u.role, u.suspended_at FROM blocks b
       JOIN profiles p ON p.user_id = b.blocked_id JOIN users u ON u.id = p.user_id
       WHERE b.blocker_id = ? ORDER BY b.created_at DESC`,
      user.id,
    );
    return c.json({ people: rows.map((row) => toPublic(row, user.id)) });
  });

  app.post("/api/feedback", async (c) => {
    const user = member(c);
    if (!isUser(user)) return user;
    const body = await readJson(c);
    const category = String(body.category ?? "");
    if (!FEEDBACK_CATEGORIES.some((item) => item.id === category)) return c.json({ error: "Choose a kind of feedback." }, 400);
    const text = String(body.body ?? "").trim().slice(0, 1000);
    if (text.length < 4) return c.json({ error: "Write a few words so we can understand." }, 400);
    if (!allow(`feedback:${user.id}`, 10, 60 * 60 * 1000)) return c.json({ error: "We’ve got your recent notes. Thank you." }, 429);
    run("INSERT INTO feedback (id, user_id, category, body, created_at) VALUES (?, ?, ?, ?, ?)", newId(), user.id, category, text, Date.now());
    return c.json({ ok: true, message: "Thank you. A person reads these." });
  });

  app.get("/api/videos/:id", (c) => serveOwnedMedia(c));
  app.get("/api/voices/:id", (c) => {
    const user = currentUser(c);
    if (!user) return c.json({ error: "Please log in." }, 401);
    const row = get<{ voice_path: string | null; user_id: string }>("SELECT user_id, voice_path FROM profiles WHERE user_id = ?", c.req.param("id"));
    if (!row?.voice_path) return c.json({ error: "No voice intro." }, 404);
    if (row.user_id !== user.id && user.role !== "admin" && blockedEither(user.id, row.user_id)) return c.json({ error: "That intro isn’t available." }, 403);
    const data = readMedia(row.voice_path);
    if (!data) return c.json({ error: "That intro isn’t here." }, 404);
    return c.body(bytes(data), 200, { "content-type": mediaType(row.voice_path), "cache-control": "private, max-age=3600" });
  });
  app.get("/api/photos/:id", (c) => {
    const user = currentUser(c);
    if (!user) return c.json({ error: "Please log in." }, 401);
    const photo = get<{ path: string; user_id: string }>("SELECT path, user_id FROM photos WHERE id = ?", c.req.param("id"));
    if (!photo) return c.json({ error: "That photo isn’t here." }, 404);
    if (photo.user_id !== user.id && user.role !== "admin" && blockedEither(user.id, photo.user_id)) return c.json({ error: "That photo isn’t available." }, 403);
    const data = readMedia(photo.path);
    if (!data) return c.json({ error: "That photo isn’t here." }, 404);
    return c.body(bytes(data), 200, { "content-type": mediaType(photo.path), "cache-control": "private, max-age=3600" });
  });
  app.get("/api/message-media/:id", (c) => {
    const user = currentUser(c);
    if (!user) return c.json({ error: "Please log in." }, 401);
    const message = get<{ match_id: string; sender_id: string; media_path: string | null; held: number }>("SELECT match_id, sender_id, media_path, held FROM messages WHERE id = ?", c.req.param("id"));
    if (!message?.media_path || !loadMatch(user.id, message.match_id)) return c.json({ error: "That file isn’t here." }, 404);
    if (message.held === 1 && message.sender_id !== user.id) return c.json({ error: "This stays hidden until you’ve both allowed photos and video." }, 403);
    const data = readMedia(message.media_path);
    if (!data) return c.json({ error: "That file isn’t here." }, 404);
    return c.body(bytes(data), 200, { "content-type": mediaType(message.media_path), "cache-control": "private, max-age=3600" });
  });
  app.get("/api/me/video", (c) => {
    const user = member(c);
    if (!isUser(user)) return user;
    const video = latestVideo(user.id);
    if (!video) return c.json({ error: "No intro yet." }, 404);
    return c.redirect(`/api/videos/${video.id}`);
  });

  app.get("/api/stream", (c) => {
    const user = member(c);
    if (!isUser(user)) return user;
    let timer: ReturnType<typeof setInterval> | undefined;
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      start(controller) {
        const send = () => {
          const rev = chatsFor(user.id).map((chat) => `${chat.id}:${chat.messages.at(-1)?.at ?? 0}:${chat.typing ? 1 : 0}`).join("|");
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({ rev })}\n\n`));
        };
        send();
        timer = setInterval(send, 3000);
      },
      cancel() {
        if (timer) clearInterval(timer);
      },
    });
    return new Response(stream, { headers: { "content-type": "text/event-stream", "cache-control": "no-cache" } });
  });

  app.get("/api/admin/stats", (c) => {
    const admin = requireAdmin(c);
    if (admin instanceof Response) return admin;
    return c.json({ ...adminOverview(), uptimeSeconds: Math.round(process.uptime()), requestsServed: requestCount() });
  });
  app.get("/api/admin/reports", (c) => {
    const admin = requireAdmin(c);
    if (admin instanceof Response) return admin;
    const rows = all<{ id: string; target_id: string; reason: string; note: string; status: string; created_at: number; target_kind: string; name: string | null; town: string | null; date_of_birth: string | null; title: string | null }>(
      `SELECT r.id, r.target_id, r.reason, r.note, r.status, r.created_at, r.target_kind, p.name, p.town, p.date_of_birth, e.title
       FROM reports r
       LEFT JOIN profiles p ON r.target_kind = 'user' AND p.user_id = r.target_id
       LEFT JOIN events e ON r.target_kind = 'event' AND e.id = r.target_id
       ORDER BY r.created_at DESC`,
    );
    return c.json({
      reports: rows.map((row) => ({
        id: row.id,
        profileId: row.target_id,
        name: row.name || row.title || "Event",
        town: row.town || "",
        age: row.date_of_birth ? ageFromDob(row.date_of_birth) : null,
        reason: row.reason,
        note: row.note,
        status: row.status,
        targetKind: row.target_kind || "user",
        at: row.created_at,
      })),
    });
  });
  app.post("/api/admin/reports/:id/dismiss", (c) => {
    const admin = requireAdmin(c);
    if (admin instanceof Response) return admin;
    run("UPDATE reports SET status = 'dismissed' WHERE id = ? AND status = 'open'", c.req.param("id"));
    audit(admin.id, "report_dismiss", c.req.param("id"));
    return c.json({ ok: true });
  });
  app.post("/api/admin/reports/:id/suspend", (c) => {
    const admin = requireAdmin(c);
    if (admin instanceof Response) return admin;
    const report = get<{ target_id: string; target_kind: string }>("SELECT target_id, target_kind FROM reports WHERE id = ? AND status = 'open'", c.req.param("id"));
    if (!report) return c.json({ error: "That report is already handled." }, 404);
    const now = Date.now();
    run("UPDATE reports SET status = 'suspended' WHERE id = ?", c.req.param("id"));
    if ((report.target_kind || "user") === "user") {
      run("UPDATE users SET suspended_at = ?, suspension_note = ? WHERE id = ? AND role != 'admin'", now, "A moderator paused this account after a report. You can appeal.", report.target_id);
    } else {
      run("UPDATE events SET status = 'cancelled' WHERE id = ?", report.target_id);
    }
    audit(admin.id, "report_suspend", report.target_id);
    return c.json({ ok: true });
  });
  app.get("/api/admin/videos", (c) => {
    const admin = requireAdmin(c);
    if (admin instanceof Response) return admin;
    const rows = all<{ id: string; user_id: string; seconds: number; status: string; created_at: number; name: string; town: string }>(
      `SELECT v.id, v.user_id, v.seconds, v.status, v.created_at, p.name, p.town
       FROM videos v JOIN profiles p ON p.user_id = v.user_id
       WHERE v.status = 'pending' ORDER BY v.created_at ASC`,
    );
    return c.json({
      videos: rows.map((row) => ({ id: row.id, userId: row.user_id, name: row.name, town: row.town, seconds: row.seconds, status: row.status, at: row.created_at, url: `/api/videos/${row.id}` })),
    });
  });
  app.post("/api/admin/videos/:id/approve", (c) => reviewVideo(c, "approved"));
  app.post("/api/admin/videos/:id/reject", (c) => reviewVideo(c, "rejected"));
  app.post("/api/admin/settings/auto-approve", async (c) => {
    const admin = requireAdmin(c);
    if (admin instanceof Response) return admin;
    const body = await readJson(c);
    setSetting("video_auto_approve", body.enabled ? "1" : "0");
    audit(admin.id, "auto_approve", body.enabled ? "1" : "0");
    return c.json({ autoApprove: Boolean(body.enabled) });
  });
  app.post("/api/admin/settings", async (c) => {
    const admin = requireAdmin(c);
    if (admin instanceof Response) return admin;
    const body = await readJson(c);
    const key = String(body.key ?? "");
    const value = String(body.value ?? "");
    if (!setSetting(key, value)) return c.json({ error: "That setting can’t be changed." }, 400);
    audit(admin.id, "setting", key, { value });
    return c.json({ ok: true, stats: adminOverview() });
  });
  app.get("/api/admin/flags", (c) => {
    const admin = requireAdmin(c);
    if (admin instanceof Response) return admin;
    return c.json({
      flags: all("SELECT f.id, f.user_id, f.kind, f.detail, f.status, f.created_at, p.name FROM flags f LEFT JOIN profiles p ON p.user_id = f.user_id ORDER BY f.created_at DESC LIMIT 100"),
    });
  });
  app.post("/api/admin/flags/:id/dismiss", (c) => {
    const admin = requireAdmin(c);
    if (admin instanceof Response) return admin;
    run("UPDATE flags SET status = 'dismissed' WHERE id = ?", c.req.param("id"));
    audit(admin.id, "flag_dismiss", c.req.param("id"));
    return c.json({ ok: true });
  });
  app.get("/api/admin/feedback", (c) => {
    const admin = requireAdmin(c);
    if (admin instanceof Response) return admin;
    return c.json({
      themes: all("SELECT category, COUNT(*) AS n FROM feedback GROUP BY category ORDER BY n DESC"),
      items: all("SELECT id, category, body, created_at FROM feedback ORDER BY created_at DESC LIMIT 100"),
    });
  });
  app.get("/api/admin/audit", (c) => {
    const admin = requireAdmin(c);
    if (admin instanceof Response) return admin;
    return c.json({ entries: all("SELECT id, actor_id, action, target, meta, created_at FROM audit_log ORDER BY created_at DESC LIMIT 100") });
  });
  app.post("/api/admin/events", async (c) => {
    const admin = requireAdmin(c);
    if (admin instanceof Response) return admin;
    const body = await readJson(c);
    const title = String(body.title ?? "").trim().slice(0, 80);
    const kind = EVENT_KINDS.find((item) => item.id === String(body.kind ?? ""));
    const town = townByName(String(body.town ?? ""));
    const venue = String(body.venue ?? "").trim().slice(0, 80);
    const guidance = String(body.guidance ?? "").trim().slice(0, 400);
    const startsOn = String(body.startsOn ?? "");
    const part = DAY_PARTS.find((item) => item.id === String(body.part ?? ""));
    const capacity = clamp(Number(body.capacity ?? 12), 2, 40);
    if (!title || !kind || !town || venue.length < 3 || guidance.length < 20 || !part || !/^\d{4}-\d{2}-\d{2}$/.test(startsOn)) {
      return c.json({ error: "Add a title, kind, town, public venue, date and safety note." }, 400);
    }
    const id = newId();
    run(
      "INSERT INTO events (id, title, kind, town, venue, starts_on, part, capacity, guidance, created_by, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', ?)",
      id,
      title,
      kind.id,
      town.name,
      venue,
      startsOn,
      part.id,
      capacity,
      guidance,
      admin.id,
      Date.now(),
    );
    audit(admin.id, "event_create", id);
    return c.json({ id });
  });
  app.post("/api/admin/events/:id/cancel", (c) => {
    const admin = requireAdmin(c);
    if (admin instanceof Response) return admin;
    run("UPDATE events SET status = 'cancelled' WHERE id = ?", c.req.param("id"));
    audit(admin.id, "event_cancel", c.req.param("id"));
    return c.json({ ok: true });
  });
}

function needsId(userId: string): boolean {
  if (!flag("require_id_to_message")) return false;
  return loadProfile(userId)?.id_verified !== 1;
}

async function sendText(c: Context) {
  const user = member(c);
  if (!isUser(user)) return user;
  if (needsId(user.id)) return c.json({ error: "Verify your ID before you can send a message." }, 403);
  const match = loadMatch(user.id, c.req.param("id"));
  if (!match) return c.json({ error: "That chat isn’t here." }, 404);
  if (get("SELECT 1 AS ok FROM chat_closures WHERE match_id = ?", match.id)) return c.json({ error: "This chat is closed." }, 403);
  const other = match.user_a === user.id ? match.user_b : match.user_a;
  if (blockedEither(user.id, other)) return c.json({ error: "This chat isn’t available." }, 403);
  if (!allow(`msg:${user.id}`, 30, 60 * 1000)) return c.json({ error: "That’s a lot of messages. Take a breath and try again." }, 429);
  const body = await readJson(c);
  const text = String(body.text ?? "").trim().slice(0, 500);
  if (!text) return c.json({ error: "Write a message first." }, 400);
  if (mentionsChildDetail(text)) return c.json({ error: "Please don't include children's names, schools or routines." }, 400);
  const replyTo = String(body.replyTo ?? "");
  if (replyTo && !get("SELECT 1 AS ok FROM messages WHERE id = ? AND match_id = ?", replyTo, match.id)) return c.json({ error: "That reply isn’t in this chat." }, 400);
  if (newAccountBlocked(user.id, match.id)) {
    return c.json({ error: "New accounts can start five conversations on the first day. You can keep replying to people who wrote first. This slows scammers down." }, 403);
  }
  const scanned = scanMessage(text);
  run(
    "INSERT INTO messages (id, match_id, sender_id, body, created_at, reply_to, kind, caution, caution_kinds) VALUES (?, ?, ?, ?, ?, ?, 'text', ?, ?)",
    newId(),
    match.id,
    user.id,
    text,
    Date.now(),
    replyTo || null,
    scanned.caution ? 1 : 0,
    scanned.kinds.join(","),
  );
  if (seriousScam(scanned.kinds)) raiseFlag(user.id, "scam_language", scanned.kinds.join(","));
  const copies = Number(get<{ n: number }>("SELECT COUNT(DISTINCT match_id) AS n FROM messages WHERE sender_id = ? AND body = ? AND created_at > ?", user.id, text, Date.now() - 10 * 60 * 1000)?.n ?? 0);
  if (copies >= 3) raiseFlag(user.id, "copy_paste", "The same message went to several chats.");
  return c.json({ chat: chatFor(user.id, match.id), cautionNote: scanned.caution ? "Take care with links, money and moving off Fireside." : "" });
}

function newAccountBlocked(userId: string, matchId: string): boolean {
  const created = get<{ created_at: number }>("SELECT created_at FROM users WHERE id = ?", userId);
  if (!created || Date.now() - created.created_at > DAY) return false;
  const already = get("SELECT 1 AS ok FROM messages WHERE match_id = ? AND sender_id = ?", matchId, userId);
  if (already) return false;
  const rows = all<{ sender: string | null }>(
    `SELECT (SELECT sender_id FROM messages WHERE match_id = m.id ORDER BY created_at ASC LIMIT 1) AS sender
     FROM matches m WHERE (m.user_a = ? OR m.user_b = ?)`,
    userId,
    userId,
  );
  return rows.filter((row) => row.sender === userId).length >= 5;
}

async function sendMedia(c: Context, fallback: "voice" | "image") {
  const user = member(c);
  if (!isUser(user)) return user;
  if (needsId(user.id)) return c.json({ error: "Verify your ID before you can send a message." }, 403);
  const match = loadMatch(user.id, c.req.param("id"));
  if (!match) return c.json({ error: "That chat isn’t here." }, 404);
  if (get("SELECT 1 AS ok FROM chat_closures WHERE match_id = ?", match.id)) return c.json({ error: "This chat is closed." }, 403);
  const type = c.req.header("content-type") || "";
  const bytes = Buffer.from(await c.req.arrayBuffer());
  const voice = type.startsWith("audio/");
  const image = type.startsWith("image/");
  const video = type.startsWith("video/");
  if (fallback === "voice" && !voice) return c.json({ error: "Record a voice note in the app." }, 400);
  if (fallback === "image" && !image && !video) return c.json({ error: "Record that in the app." }, 400);
  if (!voice && !image && !video) return c.json({ error: "Record that in the app." }, 400);
  if (bytes.length < 400 || bytes.length > (video ? 8_000_000 : 2_000_000)) return c.json({ error: "That didn’t come through. Try a shorter one." }, 400);
  const kind = video ? "video" : image ? "image" : "voice";
  const opted = Number(get<{ n: number }>("SELECT COUNT(*) AS n FROM media_optins WHERE match_id = ?", match.id)?.n ?? 0);
  if (kind !== "voice" && opted < 2) {
    const mine = get("SELECT 1 AS ok FROM media_optins WHERE match_id = ? AND user_id = ?", match.id, user.id);
    if (!mine) return c.json({ error: "Allow photos and video in this chat first. Voice notes don’t need that." }, 403);
  }
  const ext = video ? (type.includes("mp4") ? "mp4" : "webm") : image ? "jpg" : "webm";
  const id = newId();
  const stored = saveMedia(id, ext, bytes);
  const held = kind !== "voice" && opted < 2 ? 1 : 0;
  run(
    "INSERT INTO messages (id, match_id, sender_id, body, created_at, kind, media_path, held) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    id,
    match.id,
    user.id,
    kind === "voice" ? "Voice note" : kind === "video" ? "Video message" : "Photo",
    Date.now(),
    kind,
    stored,
    held,
  );
  return c.json({ chat: chatFor(user.id, match.id) });
}

function questionCards(match: { id: string; user_a: string; user_b: string }, userId: string) {
  const mineIsA = match.user_a === userId;
  return all<{ id: string; prompt: string; answer_a: string | null; answer_b: string | null }>(
    "SELECT id, prompt, answer_a, answer_b FROM question_cards WHERE match_id = ? ORDER BY created_at ASC",
    match.id,
  ).map((row) => {
    const mine = mineIsA ? row.answer_a : row.answer_b;
    const theirs = mineIsA ? row.answer_b : row.answer_a;
    const revealed = Boolean(row.answer_a && row.answer_b);
    return { id: row.id, prompt: row.prompt, mine: mine ?? "", theirs: revealed ? theirs ?? "" : "", revealed };
  });
}

function datePlans(matchId: string) {
  return all<{ id: string; proposed_by: string; venue_id: string; budget: string; day: string; part: string; status: string; note: string; checkin: string | null; met: string | null }>(
    "SELECT id, proposed_by, venue_id, budget, day, part, status, note, checkin, met FROM date_plans WHERE match_id = ? ORDER BY created_at DESC",
    matchId,
  ).map((row) => ({
    ...row,
    venue: VENUES.find((venue) => venue.id === row.venue_id) ?? null,
    budgetLabel: BUDGETS.find((item) => item.id === row.budget)?.label ?? row.budget,
    partLabel: DAY_PARTS.find((item) => item.id === row.part)?.label ?? row.part,
  }));
}

function listEvents(userId: string) {
  const rows = all<{ id: string; title: string; kind: string; town: string; venue: string; starts_on: string; part: string; capacity: number; guidance: string; status: string; created_at: number }>(
    "SELECT id, title, kind, town, venue, starts_on, part, capacity, guidance, status, created_at FROM events ORDER BY starts_on ASC",
  );
  return rows.map((row) => {
    const going = Number(get<{ n: number }>("SELECT COUNT(*) AS n FROM rsvps WHERE event_id = ?", row.id)?.n ?? 0);
    const mine = Boolean(get("SELECT 1 AS ok FROM rsvps WHERE event_id = ? AND user_id = ?", row.id, userId));
    return {
      ...row,
      going,
      mine,
      full: going >= row.capacity,
      kindLabel: EVENT_KINDS.find((item) => item.id === row.kind)?.label ?? row.kind,
      partLabel: DAY_PARTS.find((item) => item.id === row.part)?.label ?? row.part,
    };
  });
}

function reviewVideo(c: Context, status: "approved" | "rejected") {
  const admin = requireAdmin(c);
  if (admin instanceof Response) return admin;
  const video = get<{ id: string }>("SELECT id FROM videos WHERE id = ? AND status = 'pending'", c.req.param("id"));
  if (!video) return c.json({ error: "That intro isn’t waiting." }, 404);
  run("UPDATE videos SET status = ?, reviewed_at = ? WHERE id = ?", status, Date.now(), video.id);
  audit(admin.id, status === "approved" ? "video_approve" : "video_reject", video.id);
  return c.json({ ok: true });
}

function serveOwnedMedia(c: Context) {
  const user = currentUser(c);
  if (!user) return c.json({ error: "Please log in." }, 401);
  const video = get<{ id: string; user_id: string; path: string; status: string }>("SELECT * FROM videos WHERE id = ?", c.req.param("id"));
  if (!video) return c.json({ error: "That intro isn’t here." }, 404);
  const allowed = video.status === "approved" || video.user_id === user.id || user.role === "admin";
  if (!allowed) return c.json({ error: "That intro isn’t live yet." }, 403);
  const data = readMedia(video.path);
  if (!data) return c.json({ error: "That intro isn’t here." }, 404);
  return c.body(bytes(data), 200, { "content-type": mediaType(video.path), "cache-control": "private, max-age=3600" });
}

function bytes(data: Buffer): Uint8Array<ArrayBuffer> {
  const copy = new Uint8Array(new ArrayBuffer(data.byteLength));
  copy.set(data);
  return copy;
}

function probeDuration(stored: string): number | null {
  const result = spawnSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", join(dataDir, stored)], {
    encoding: "utf8",
  });
  if (result.status !== 0) return null;
  const seconds = Number(String(result.stdout).trim());
  return Number.isFinite(seconds) ? seconds : null;
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, Math.round(value)));
}
