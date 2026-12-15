import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { extname, join, normalize, resolve, sep } from "node:path";
import { Hono, type Context } from "hono";
import { billingStatus, startCheckout } from "./billing.ts";
import { checkPassword, clearSession, currentUser, hashPassword, newId, requireAdmin, requireUser, sessionSecret, sessionToken, setSession } from "./auth.ts";
import { dataDir, videoDir } from "./config.ts";
import { all, get, run } from "./db.ts";
import { ageFromDob, approvedVideo, blockedEither, discoverFor, dobFromAge, latestVideo, loadProfile, matchBetween, mePayload, pair, toPublic, type ProfileRow } from "./people.ts";
import { seedIfEmpty } from "./seed.ts";
import { verificationInfo } from "./verification.ts";
import { townByName } from "../shared/towns.ts";

const CLOSE_NOTES = [
  "Lovely chatting, but I don't think we're a match. Best of luck!",
  "I've really enjoyed talking, but I don't think we're quite right. Wishing you the best.",
  "You're lovely — I'm just looking for something a bit different. Take care.",
  "Thank you for the chat. I'm going to step back, and I hope you find someone lovely.",
];
const STILL_KEEN = "Still here — sorry I went quiet.";
const SILENCE_MS = 3 * 24 * 60 * 60 * 1000;
const REASONS = new Set(["fake", "inappropriate", "harassment", "underage", "scam", "other"]);

seedIfEmpty();

const app = new Hono();

app.use("/api/*", async (c, next) => {
  if (c.req.method !== "GET" && c.req.method !== "HEAD") {
    const origin = c.req.header("origin");
    const host = c.req.header("host");
    const allowed = new Set<string>();
    if (host) {
      allowed.add(`http://${host}`);
      allowed.add(`https://${host}`);
    }
    if (process.env.APP_ORIGIN) allowed.add(process.env.APP_ORIGIN);
    if (origin && !allowed.has(origin)) return c.json({ error: "That request was refused." }, 403);
  }
  await next();
});

function nameOk(name: string): boolean {
  const trimmed = name.trim();
  return trimmed.length >= 2 && trimmed.length <= 24 && /^[\p{L}][\p{L} '\u2019-]{0,23}$/u.test(trimmed);
}

app.post("/api/auth/signup", async (c) => {
  const body = await c.req.json().catch(() => null);
  const email = String(body?.email ?? "").trim().toLowerCase();
  const password = String(body?.password ?? "");
  const name = String(body?.name ?? "").trim();
  const age = Number(body?.age);
  const town = String(body?.town ?? "");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return c.json({ error: "Enter a real email address." }, 400);
  if (password.length < 8) return c.json({ error: "Use a password of at least 8 characters." }, 400);
  if (!nameOk(name)) return c.json({ error: "Use a first name, letters only." }, 400);
  if (!Number.isInteger(age) || age < 30 || age > 45) return c.json({ error: "Fireside is for ages 30 to 45." }, 400);
  if (!townByName(town)) return c.json({ error: "Choose a town in Kent." }, 400);
  if (get("SELECT 1 AS ok FROM users WHERE email = ?", email)) return c.json({ error: "That email already has an account. Log in instead." }, 409);
  const id = newId();
  run(
    "INSERT INTO users (id, email, password_hash, role, created_at) VALUES (?, ?, ?, 'member', ?)",
    id,
    email,
    hashPassword(password),
    Date.now(),
  );
  run(
    `INSERT INTO profiles (user_id, name, date_of_birth, town, visual)
     VALUES (?, ?, ?, ?, ?)`,
    id,
    name,
    dobFromAge(age),
    townByName(town)!.name,
    JSON.stringify({ from: "#f6e6d4", to: "#b5522a", motif: "arch" }),
  );
  setSession(c, id);
  return c.json({ me: mePayload(loadProfile(id)!) });
});

app.post("/api/auth/login", async (c) => {
  const body = await c.req.json().catch(() => null);
  const email = String(body?.email ?? "").trim().toLowerCase();
  const password = String(body?.password ?? "");
  const user = get<{ id: string; password_hash: string; suspended_at: number | null }>(
    "SELECT id, password_hash, suspended_at FROM users WHERE email = ?",
    email,
  );
  if (!user || !checkPassword(password, user.password_hash)) return c.json({ error: "Email or password is wrong." }, 401);
  if (user.suspended_at) return c.json({ error: "This account is suspended." }, 403);
  setSession(c, user.id);
  return c.json({ me: mePayload(loadProfile(user.id)!) });
});

app.post("/api/auth/logout", (c) => {
  clearSession(c, sessionToken(c));
  return c.json({ ok: true });
});

app.get("/api/me", (c) => {
  const user = requireUser(c);
  if (user instanceof Response) return user;
  const profile = loadProfile(user.id);
  if (!profile) return c.json({ error: "Profile missing." }, 404);
  return c.json({ me: mePayload(profile), billing: billingStatus(), verification: verificationInfo() });
});

app.patch("/api/me/profile", async (c) => {
  const user = requireUser(c);
  if (user instanceof Response) return user;
  const body = await c.req.json().catch(() => null);
  const prompts = Array.isArray(body?.prompts) ? body.prompts : null;
  const interests = Array.isArray(body?.interests) ? body.interests.map(String).slice(0, 8) : null;
  if (prompts) {
    const clean = prompts
      .filter((item: { question?: string; answer?: string }) => item && typeof item.question === "string" && typeof item.answer === "string")
      .map((item: { question: string; answer: string }) => ({ question: item.question.slice(0, 80), answer: item.answer.trim().slice(0, 180) }))
      .filter((item: { answer: string }) => item.answer.length >= 10);
    if (clean.length < 2) return c.json({ error: "Answer at least two prompts." }, 400);
    run("UPDATE profiles SET prompts = ? WHERE user_id = ?", JSON.stringify(clean), user.id);
  }
  if (interests) {
    if (interests.length < 3) return c.json({ error: "Pick at least three interests." }, 400);
    run("UPDATE profiles SET interests = ? WHERE user_id = ?", JSON.stringify(interests), user.id);
  }
  if (body?.ageMin != null || body?.ageMax != null || body?.distanceMiles != null) {
    const profile = loadProfile(user.id)!;
    const ageMin = clamp(Number(body?.ageMin ?? profile.age_min), 30, 45);
    const ageMax = clamp(Number(body?.ageMax ?? profile.age_max), ageMin, 45);
    const distanceMiles = clamp(Number(body?.distanceMiles ?? profile.distance_miles), 5, 80);
    run("UPDATE profiles SET age_min = ?, age_max = ?, distance_miles = ? WHERE user_id = ?", ageMin, ageMax, distanceMiles, user.id);
  }
  return c.json({ me: mePayload(loadProfile(user.id)!) });
});

app.post("/api/me/video", async (c) => {
  const user = requireUser(c);
  if (user instanceof Response) return user;
  const type = c.req.header("content-type") || "";
  if (!type.startsWith("video/")) return c.json({ error: "Record a video in the app. Uploading a file isn’t allowed." }, 400);
  const bytes = Buffer.from(await c.req.arrayBuffer());
  if (bytes.length < 1000 || bytes.length > 20_000_000) return c.json({ error: "That recording didn’t come through. Try again." }, 400);
  const claimed = Number(c.req.header("x-video-seconds"));
  if (!Number.isFinite(claimed) || claimed < 10 || claimed > 15) return c.json({ error: "Intros are 10 to 15 seconds." }, 400);
  const id = newId();
  const ext = type.includes("mp4") ? "mp4" : "webm";
  const stored = `videos/${id}.${ext}`;
  const file = join(videoDir, `${id}.${ext}`);
  writeFileSync(file, bytes);
  const probed = probeDuration(file);
  if (probed != null && (probed < 9 || probed > 17)) {
    return c.json({ error: "Intros are 10 to 15 seconds." }, 400);
  }
  const auto = get<{ value: string }>("SELECT value FROM settings WHERE key = 'video_auto_approve'")?.value === "1";
  const status = auto ? "approved" : "pending";
  const now = Date.now();
  run(
    "INSERT INTO videos (id, user_id, path, seconds, status, created_at, reviewed_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
    id,
    user.id,
    stored,
    Math.round(claimed),
    status,
    now,
    auto ? now : null,
  );
  return c.json({ me: mePayload(loadProfile(user.id)!), video: { id, status } });
});

app.post("/api/me/verification", (c) => {
  const user = requireUser(c);
  if (user instanceof Response) return user;
  const info = verificationInfo();
  if (!info.stub) return c.json({ error: "The identity provider has to confirm this." }, 400);
  run("UPDATE profiles SET id_verified = 1, id_skipped = 0 WHERE user_id = ?", user.id);
  return c.json({ me: mePayload(loadProfile(user.id)!), verification: info });
});

app.post("/api/me/verification/skip", (c) => {
  const user = requireUser(c);
  if (user instanceof Response) return user;
  run("UPDATE profiles SET id_skipped = 1 WHERE user_id = ?", user.id);
  return c.json({ me: mePayload(loadProfile(user.id)!) });
});

app.post("/api/me/finish", (c) => {
  const user = requireUser(c);
  if (user instanceof Response) return user;
  if (!latestVideo(user.id)) return c.json({ error: "Record your intro first." }, 400);
  run("UPDATE profiles SET finished_intro = 1 WHERE user_id = ?", user.id);
  return c.json({ me: mePayload(loadProfile(user.id)!) });
});

app.post("/api/me/membership", async (c) => {
  const user = requireUser(c);
  if (user instanceof Response) return user;
  const checkout = await startCheckout(user.id);
  run("UPDATE profiles SET member = 1 WHERE user_id = ?", user.id);
  return c.json({ me: mePayload(loadProfile(user.id)!), checkout, billing: billingStatus() });
});

app.get("/api/billing", (c) => c.json(billingStatus()));

app.get("/api/discover", (c) => {
  const user = requireUser(c);
  if (user instanceof Response) return user;
  const profile = loadProfile(user.id);
  if (!profile?.finished_intro) return c.json({ error: "Finish joining first." }, 403);
  return c.json({ people: discoverFor(profile).map((row) => toPublic(row, user.id)) });
});

app.post("/api/discover/:id/like", (c) => {
  const user = requireUser(c);
  if (user instanceof Response) return user;
  const targetId = c.req.param("id");
  const target = loadProfile(targetId);
  if (!target || target.suspended_at || !target.finished_intro) return c.json({ error: "That person isn’t available." }, 404);
  if (targetId === user.id || blockedEither(user.id, targetId)) return c.json({ error: "That person isn’t available." }, 403);
  if (!approvedVideo(targetId)) return c.json({ error: "Their intro isn’t live yet." }, 403);
  const now = Date.now();
  run("INSERT OR IGNORE INTO likes (from_id, to_id, created_at) VALUES (?, ?, ?)", user.id, targetId, now);
  run("DELETE FROM passes WHERE from_id = ? AND to_id = ?", user.id, targetId);
  let matched = Boolean(get("SELECT 1 AS ok FROM likes WHERE from_id = ? AND to_id = ?", targetId, user.id));
  if (!matched && target.sample_likes_back === 1) {
    run("INSERT OR IGNORE INTO likes (from_id, to_id, created_at) VALUES (?, ?, ?)", targetId, user.id, now);
    matched = true;
  }
  let matchId: string | null = null;
  if (matched) matchId = ensureMatch(user.id, targetId, target.opener, targetId);
  return c.json({ matched, matchId, person: toPublic(target, user.id) });
});

app.post("/api/discover/:id/pass", (c) => {
  const user = requireUser(c);
  if (user instanceof Response) return user;
  const targetId = c.req.param("id");
  run("INSERT OR IGNORE INTO passes (from_id, to_id, created_at) VALUES (?, ?, ?)", user.id, targetId, Date.now());
  return c.json({ ok: true });
});

app.delete("/api/discover/:id/pass", (c) => {
  const user = requireUser(c);
  if (user instanceof Response) return user;
  run("DELETE FROM passes WHERE from_id = ? AND to_id = ?", user.id, c.req.param("id"));
  return c.json({ ok: true });
});

app.delete("/api/passes", (c) => {
  const user = requireUser(c);
  if (user instanceof Response) return user;
  run("DELETE FROM passes WHERE from_id = ?", user.id);
  return c.json({ ok: true });
});

app.get("/api/chats", (c) => {
  const user = requireUser(c);
  if (user instanceof Response) return user;
  return c.json({ chats: chatsFor(user.id) });
});

app.get("/api/chats/:id", (c) => {
  const user = requireUser(c);
  if (user instanceof Response) return user;
  const chat = chatFor(user.id, c.req.param("id"));
  if (!chat) return c.json({ error: "That chat isn’t here." }, 404);
  return c.json({ chat });
});

app.post("/api/chats/:id/read", (c) => {
  const user = requireUser(c);
  if (user instanceof Response) return user;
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

app.post("/api/chats/:id/messages", async (c) => {
  const user = requireUser(c);
  if (user instanceof Response) return user;
  const profile = loadProfile(user.id)!;
  if (!profile.id_verified) return c.json({ error: "Verify your ID before you can send a message." }, 403);
  const match = loadMatch(user.id, c.req.param("id"));
  if (!match) return c.json({ error: "That chat isn’t here." }, 404);
  if (get("SELECT 1 AS ok FROM chat_closures WHERE match_id = ?", match.id)) return c.json({ error: "This chat is closed." }, 403);
  const other = match.user_a === user.id ? match.user_b : match.user_a;
  if (blockedEither(user.id, other)) return c.json({ error: "This chat isn’t available." }, 403);
  const body = await c.req.json().catch(() => null);
  const text = String(body?.text ?? "").trim().slice(0, 500);
  if (!text) return c.json({ error: "Write a message first." }, 400);
  run("INSERT INTO messages (id, match_id, sender_id, body, created_at) VALUES (?, ?, ?, ?, ?)", newId(), match.id, user.id, text, Date.now());
  return c.json({ chat: chatFor(user.id, match.id) });
});

app.post("/api/chats/:id/close", async (c) => {
  const user = requireUser(c);
  if (user instanceof Response) return user;
  const match = loadMatch(user.id, c.req.param("id"));
  if (!match) return c.json({ error: "That chat isn’t here." }, 404);
  if (get("SELECT 1 AS ok FROM chat_closures WHERE match_id = ?", match.id)) return c.json({ error: "This chat is already closed." }, 409);
  const body = await c.req.json().catch(() => null);
  const text = String(body?.text ?? "");
  if (!CLOSE_NOTES.includes(text)) return c.json({ error: "Choose one of the notes." }, 400);
  run("INSERT INTO chat_closures (match_id, closed_by, note, created_at) VALUES (?, ?, ?, ?)", match.id, user.id, text, Date.now());
  return c.json({ chat: chatFor(user.id, match.id) });
});

app.post("/api/chats/:id/keen", (c) => {
  const user = requireUser(c);
  if (user instanceof Response) return user;
  const profile = loadProfile(user.id)!;
  if (!profile.id_verified) return c.json({ error: "Verify your ID before you can send a message." }, 403);
  const match = loadMatch(user.id, c.req.param("id"));
  if (!match) return c.json({ error: "That chat isn’t here." }, 404);
  const chat = chatFor(user.id, match.id);
  if (!chat?.nudge) return c.json({ chat });
  run("INSERT INTO messages (id, match_id, sender_id, body, created_at) VALUES (?, ?, ?, ?, ?)", newId(), match.id, user.id, STILL_KEEN, Date.now());
  return c.json({ chat: chatFor(user.id, match.id) });
});

app.post("/api/users/:id/report", async (c) => {
  const user = requireUser(c);
  if (user instanceof Response) return user;
  const target = loadProfile(c.req.param("id"));
  if (!target || target.user_id === user.id) return c.json({ error: "That person isn’t available." }, 404);
  const body = await c.req.json().catch(() => null);
  const reason = String(body?.reason ?? "");
  if (!REASONS.has(reason)) return c.json({ error: "Choose a reason." }, 400);
  const note = String(body?.note ?? "").trim().slice(0, 280);
  run(
    "INSERT INTO reports (id, reporter_id, target_id, reason, note, status, created_at) VALUES (?, ?, ?, ?, ?, 'open', ?)",
    newId(),
    user.id,
    target.user_id,
    reason,
    note,
    Date.now(),
  );
  return c.json({ ok: true, message: `${target.name} won’t know it was you. The team will review it.` });
});

app.post("/api/users/:id/block", (c) => {
  const user = requireUser(c);
  if (user instanceof Response) return user;
  const target = loadProfile(c.req.param("id"));
  if (!target || target.user_id === user.id) return c.json({ error: "That person isn’t available." }, 404);
  run("INSERT OR IGNORE INTO blocks (blocker_id, blocked_id, created_at) VALUES (?, ?, ?)", user.id, target.user_id, Date.now());
  return c.json({ ok: true });
});

app.delete("/api/users/:id/block", (c) => {
  const user = requireUser(c);
  if (user instanceof Response) return user;
  run("DELETE FROM blocks WHERE blocker_id = ? AND blocked_id = ?", user.id, c.req.param("id"));
  return c.json({ ok: true });
});

app.get("/api/blocks", (c) => {
  const user = requireUser(c);
  if (user instanceof Response) return user;
  const rows = all<ProfileRow>(
    `SELECT p.*, u.email, u.role, u.suspended_at FROM blocks b
     JOIN profiles p ON p.user_id = b.blocked_id JOIN users u ON u.id = p.user_id
     WHERE b.blocker_id = ? ORDER BY b.created_at DESC`,
    user.id,
  );
  return c.json({ people: rows.map((row) => toPublic(row, user.id)) });
});

app.get("/api/videos/:id", (c) => {
  const user = currentUser(c);
  if (!user) return c.json({ error: "Please log in." }, 401);
  const video = get<{ id: string; user_id: string; path: string; status: string }>("SELECT * FROM videos WHERE id = ?", c.req.param("id"));
  const videoPath = video && resolveVideoPath(video.path);
  if (!video || !videoPath || !existsSync(videoPath)) return c.json({ error: "That intro isn’t here." }, 404);
  const allowed = video.status === "approved" || video.user_id === user.id || user.role === "admin";
  if (!allowed) return c.json({ error: "That intro isn’t live yet." }, 403);
  const data = readFileSync(videoPath);
  const type = videoPath.endsWith(".mp4") ? "video/mp4" : "video/webm";
  return c.body(data, 200, { "content-type": type, "cache-control": "private, max-age=3600" });
});

app.get("/api/me/video", (c) => {
  const user = requireUser(c);
  if (user instanceof Response) return user;
  const video = latestVideo(user.id);
  if (!video) return c.json({ error: "No intro yet." }, 404);
  return c.redirect(`/api/videos/${video.id}`);
});

app.get("/api/admin/stats", (c) => {
  const admin = requireAdmin(c);
  if (admin instanceof Response) return admin;
  return c.json({
    members: count("SELECT COUNT(*) AS n FROM users"),
    liveProfiles: count("SELECT COUNT(*) AS n FROM videos WHERE status = 'approved'"),
    pendingVideos: count("SELECT COUNT(*) AS n FROM videos WHERE status = 'pending'"),
    matches: count("SELECT COUNT(*) AS n FROM matches"),
    messages: count("SELECT COUNT(*) AS n FROM messages"),
    openReports: count("SELECT COUNT(*) AS n FROM reports WHERE status = 'open'"),
    autoApprove: get<{ value: string }>("SELECT value FROM settings WHERE key = 'video_auto_approve'")?.value === "1",
  });
});

app.get("/api/admin/reports", (c) => {
  const admin = requireAdmin(c);
  if (admin instanceof Response) return admin;
  const rows = all<{ id: string; target_id: string; reason: string; note: string; status: string; created_at: number; name: string; town: string; date_of_birth: string }>(
    `SELECT r.*, p.name, p.town, p.date_of_birth FROM reports r JOIN profiles p ON p.user_id = r.target_id ORDER BY r.created_at DESC`,
  );
  return c.json({
    reports: rows.map((row) => ({
      id: row.id,
      profileId: row.target_id,
      name: row.name,
      town: row.town,
      age: ageFromDob(row.date_of_birth),
      reason: row.reason,
      note: row.note,
      status: row.status,
      at: row.created_at,
    })),
  });
});

app.post("/api/admin/reports/:id/dismiss", (c) => {
  const admin = requireAdmin(c);
  if (admin instanceof Response) return admin;
  run("UPDATE reports SET status = 'dismissed' WHERE id = ? AND status = 'open'", c.req.param("id"));
  return c.json({ ok: true });
});

app.post("/api/admin/reports/:id/suspend", (c) => {
  const admin = requireAdmin(c);
  if (admin instanceof Response) return admin;
  const report = get<{ target_id: string }>("SELECT target_id FROM reports WHERE id = ? AND status = 'open'", c.req.param("id"));
  if (!report) return c.json({ error: "That report is already handled." }, 404);
  const now = Date.now();
  run("UPDATE reports SET status = 'suspended' WHERE id = ?", c.req.param("id"));
  run("UPDATE users SET suspended_at = ? WHERE id = ? AND role != 'admin'", now, report.target_id);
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
    videos: rows.map((row) => ({
      id: row.id,
      userId: row.user_id,
      name: row.name,
      town: row.town,
      seconds: row.seconds,
      status: row.status,
      at: row.created_at,
      url: `/api/videos/${row.id}`,
    })),
  });
});

app.post("/api/admin/videos/:id/approve", (c) => reviewVideo(c, "approved"));
app.post("/api/admin/videos/:id/reject", (c) => reviewVideo(c, "rejected"));

app.post("/api/admin/settings/auto-approve", async (c) => {
  const admin = requireAdmin(c);
  if (admin instanceof Response) return admin;
  const body = await c.req.json().catch(() => null);
  run("UPDATE settings SET value = ? WHERE key = 'video_auto_approve'", body?.enabled ? "1" : "0");
  return c.json({ autoApprove: Boolean(body?.enabled) });
});

function reviewVideo(c: Context, status: "approved" | "rejected") {
  const admin = requireAdmin(c);
  if (admin instanceof Response) return admin;
  const video = get<{ id: string }>("SELECT id FROM videos WHERE id = ? AND status = 'pending'", c.req.param("id"));
  if (!video) return c.json({ error: "That intro isn’t waiting." }, 404);
  run("UPDATE videos SET status = ?, reviewed_at = ? WHERE id = ?", status, Date.now(), video.id);
  return c.json({ ok: true });
}

function ensureMatch(a: string, b: string, opener: string, openerFrom: string): string {
  const existing = matchBetween(a, b);
  if (existing) return existing.id;
  const [userA, userB] = pair(a, b);
  const id = newId();
  const now = Date.now();
  run("INSERT INTO matches (id, user_a, user_b, created_at) VALUES (?, ?, ?, ?)", id, userA, userB, now);
  if (opener.trim()) {
    run("INSERT INTO messages (id, match_id, sender_id, body, created_at) VALUES (?, ?, ?, ?, ?)", newId(), id, openerFrom, opener.trim(), now);
  }
  return id;
}

function loadMatch(userId: string, matchId: string) {
  const match = get<{ id: string; user_a: string; user_b: string }>("SELECT * FROM matches WHERE id = ?", matchId);
  if (!match || (match.user_a !== userId && match.user_b !== userId)) return undefined;
  return match;
}

function chatsFor(userId: string) {
  const matches = all<{ id: string }>(
    "SELECT id FROM matches WHERE user_a = ? OR user_b = ? ORDER BY created_at DESC",
    userId,
    userId,
  );
  return matches.map((match) => chatFor(userId, match.id)).filter((chat) => chat != null);
}

function chatFor(userId: string, matchId: string) {
  const match = loadMatch(userId, matchId);
  if (!match) return null;
  const otherId = match.user_a === userId ? match.user_b : match.user_a;
  const other = loadProfile(otherId);
  if (!other) return null;
  if (blockedEither(userId, otherId) || other.suspended_at) return null;
  const messages = all<{ id: string; sender_id: string; body: string; created_at: number }>(
    "SELECT id, sender_id, body, created_at FROM messages WHERE match_id = ? ORDER BY created_at ASC",
    match.id,
  );
  const closed = get<{ closed_by: string; note: string; created_at: number }>("SELECT * FROM chat_closures WHERE match_id = ?", match.id);
  const read = get<{ read_at: number }>("SELECT read_at FROM reads WHERE user_id = ? AND match_id = ?", userId, match.id);
  const last = messages[messages.length - 1];
  const nudge = Boolean(last && !closed && last.sender_id !== userId && Date.now() - last.created_at >= SILENCE_MS);
  const unread = Boolean(last && last.sender_id !== userId && (!read || read.read_at < last.created_at));
  return {
    id: match.id,
    profile: toPublic(other, userId),
    messages: messages.map((message) => ({
      id: message.id,
      from: message.sender_id === userId ? "me" : "them",
      text: message.body,
      at: message.created_at,
    })),
    closed: closed
      ? { by: closed.closed_by === userId ? "me" : "them", text: closed.note, at: closed.created_at }
      : null,
    unread,
    nudge,
    quietDays: last ? Math.floor((Date.now() - last.created_at) / (24 * 60 * 60 * 1000)) : 0,
  };
}

function count(sql: string): number {
  return Number(get<{ n: number }>(sql)?.n ?? 0);
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, Math.round(value)));
}

function probeDuration(file: string): number | null {
  const result = spawnSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file], {
    encoding: "utf8",
  });
  if (result.status !== 0) return null;
  const seconds = Number(String(result.stdout).trim());
  return Number.isFinite(seconds) ? seconds : null;
}

const port = Number(process.env.PORT || 8787);
const server = createServer(async (req, res) => {
  try {
    if (req.url?.startsWith("/api/")) {
      const response = await app.fetch(await toRequest(req));
      res.statusCode = response.status;
      response.headers.forEach((value, key) => {
        if (key.toLowerCase() === "set-cookie") res.setHeader(key, value);
        else res.setHeader(key, value);
      });
      res.end(Buffer.from(await response.arrayBuffer()));
      return;
    }
    serveStatic(req, res);
  } catch (error) {
    console.error(error);
    res.statusCode = 500;
    res.setHeader("content-type", "application/json");
    res.end(JSON.stringify({ error: "Something went wrong." }));
  }
});

async function toRequest(req: IncomingMessage): Promise<Request> {
  const host = req.headers.host || `127.0.0.1:${port}`;
  const headers = new Headers();
  for (const [key, value] of Object.entries(req.headers)) {
    if (typeof value === "string") headers.set(key, value);
    else if (Array.isArray(value)) headers.set(key, value.join(", "));
  }
  const method = req.method || "GET";
  const body = method === "GET" || method === "HEAD" ? undefined : Buffer.from(await readBody(req));
  return new Request(`http://${host}${req.url}`, { method, headers, body });
}

function readBody(req: IncomingMessage): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on("data", (chunk) => chunks.push(Buffer.from(chunk)));
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

function resolveVideoPath(stored: string): string | null {
  const root = resolve(dataDir);
  const full = resolve(root, stored);
  if (full !== root && !full.startsWith(root + sep)) return null;
  return full;
}

function serveStatic(req: IncomingMessage, res: ServerResponse) {
  if (process.env.NODE_ENV !== "production") {
    res.statusCode = 404;
    res.end("API only. Use the Vite dev server.");
    return;
  }
  const root = resolve("dist");
  const url = new URL(req.url || "/", "http://localhost");
  const relative = normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, "");
  const candidate = relative === "/" || relative === sep ? join(root, "index.html") : resolve(root, relative.replace(/^\//, ""));
  const inside = candidate === root || candidate.startsWith(root + sep);
  const file = inside && existsSync(candidate) && !candidate.endsWith(`${sep}index.html`) ? candidate : join(root, "index.html");
  if (!existsSync(file)) {
    res.statusCode = 404;
    res.end("Build the app first.");
    return;
  }
  const types: Record<string, string> = {
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".webmanifest": "application/manifest+json",
    ".woff2": "font/woff2",
  };
  res.setHeader("content-type", types[extname(file)] || "application/octet-stream");
  res.end(readFileSync(file));
}

sessionSecret();

server.listen(port, "0.0.0.0", () => {
  console.log(`Fireside listening on 0.0.0.0:${port}`);
});
