import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

const dir = mkdtempSync(join(tmpdir(), "fireside-"));
process.env.DATA_DIR = dir;
process.env.SESSION_SECRET = "test-session-secret-value";
process.env.NODE_ENV = "test";
process.env.SEED_ADMIN_PASSWORD = "admin-pass-123";
process.env.SEED_USER_PASSWORD = "sample-pass-123";

const { app } = await import("./app.ts");

after(() => {
  rmSync(dir, { recursive: true, force: true });
});

const origin = "http://127.0.0.1";

async function call(path: string, options: { method?: string; body?: unknown; cookie?: string; raw?: BodyInit; headers?: Record<string, string> } = {}) {
  const headers = new Headers(options.headers);
  headers.set("origin", origin);
  headers.set("x-fireside", "1");
  if (options.cookie) headers.set("cookie", options.cookie);
  if (options.body !== undefined && !headers.has("content-type")) headers.set("content-type", "application/json");
  const response = await app.fetch(
    new Request(`http://127.0.0.1${path}`, {
      method: options.method ?? (options.body === undefined && !options.raw ? "GET" : "POST"),
      headers,
      body: options.raw ?? (options.body === undefined ? undefined : JSON.stringify(options.body)),
    }),
  );
  const cookie = response.headers.get("set-cookie")?.split(";")[0] ?? options.cookie ?? "";
  const text = await response.text();
  let data: Record<string, unknown> = {};
  try {
    data = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    data = { raw: text };
  }
  return { status: response.status, data, cookie };
}

const consents = { terms: true, privacy: true, age: true, guidelines: true };

async function signup(name: string, email: string, town: string, dob: string) {
  return call("/api/auth/signup", { body: { email, password: "password-123", name, dob, town, consents } });
}

test("refuses a child, a 29-year-old, and a request without the app header", async () => {
  const child = await signup("Ada", "ada@example.com", "Maidstone", "2012-06-01");
  assert.equal(child.status, 400);
  const young = await signup("Bea", "bea@example.com", "Maidstone", "1998-06-01");
  assert.equal(young.status, 400);
  const bare = await app.fetch(
    new Request("http://127.0.0.1/api/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json", origin },
      body: JSON.stringify({ email: "a@b.c", password: "password-123" }),
    }),
  );
  assert.equal(bare.status, 403);
});

test("two members can match, talk, plan a date, report, cancel and delete", async () => {
  const ada = await signup("Ada", "ada.kent@example.com", "Maidstone", "1990-06-01");
  const ben = await signup("Ben", "ben.kent@example.com", "Canterbury", "1988-04-02");
  assert.equal(ada.status, 200, JSON.stringify(ada.data));
  assert.equal(ben.status, 200, JSON.stringify(ben.data));

  const details = {
    intention: "long-term",
    intentionMode: "flexible",
    pace: "message_first",
    hasChildren: "yes",
    hasChildrenVisibility: "hidden",
    smoking: "no",
    smokingMode: "dealbreaker",
  };
  assert.equal((await call("/api/me/profile", { method: "PATCH", cookie: ada.cookie, body: { details } })).status, 200);
  assert.equal(
    (await call("/api/me/profile", { method: "PATCH", cookie: ben.cookie, body: { details: { ...details, hasChildren: "no", hasChildrenVisibility: "profile" } } })).status,
    200,
  );

  for (const session of [ada, ben]) {
    const video = await call("/api/me/video", {
      method: "POST",
      cookie: session.cookie,
      raw: Buffer.alloc(2000),
      headers: { "content-type": "video/webm", "x-video-seconds": "12" },
    });
    assert.equal(video.status, 200, JSON.stringify(video.data));
    const videoId = (video.data.video as { id: string }).id;
    const { run, get } = await import("./db.ts");
    const { hashPassword } = await import("./auth.ts");
    if (!get("SELECT 1 AS ok FROM users WHERE id = 'user-admin'")) {
      run("INSERT INTO users (id, email, password_hash, role, created_at) VALUES ('user-admin', 'adam@fireside.test', ?, 'admin', ?)", hashPassword("admin-pass-123"), Date.now());
      run("INSERT INTO profiles (user_id, name, date_of_birth, town, visual, finished_intro, id_verified) VALUES ('user-admin', 'Adam', '1986-01-01', 'Maidstone', ?, 1, 1)", JSON.stringify({ from: "#fff", to: "#000", motif: "arch" }));
    }
    const admin = await call("/api/auth/login", { body: { email: "adam@fireside.test", password: "admin-pass-123" } });
    assert.equal((await call(`/api/admin/videos/${videoId}/approve`, { method: "POST", cookie: admin.cookie })).status, 200);
    assert.equal((await call("/api/me/finish", { method: "POST", cookie: session.cookie })).status, 200);
  }

  const adaId = (ada.data.me as { id: string }).id;
  const benId = (ben.data.me as { id: string }).id;
  const liked = await call(`/api/discover/${benId}/like`, { method: "POST", cookie: ada.cookie });
  assert.equal(liked.data.matched, false);
  const back = await call(`/api/discover/${adaId}/like`, { method: "POST", cookie: ben.cookie });
  assert.equal(back.data.matched, true);
  const matchId = String(back.data.matchId);

  const message = await call(`/api/chats/${matchId}/messages`, { cookie: ada.cookie, body: { text: "Hello from Maidstone." } });
  assert.equal(message.status, 200, JSON.stringify(message.data));
  const scam = await call(`/api/chats/${matchId}/messages`, { cookie: ben.cookie, body: { text: "Send me bitcoin on telegram" } });
  assert.equal(scam.status, 200);
  assert.match(String(scam.data.cautionNote), /Take care/);
  const sent = message.data.chat as { messages: { id: string }[] };
  const messageId = sent.messages[sent.messages.length - 1].id;
  assert.equal((await call(`/api/chats/${matchId}/messages/${messageId}/react`, { cookie: ben.cookie, body: { emoji: "❤️" } })).status, 200);
  assert.equal((await call(`/api/chats/${matchId}/messages/${messageId}`, { method: "PATCH", cookie: ada.cookie, body: { text: "Hello from Maidstone, properly." } })).status, 200);
  const found = await call(`/api/search?q=properly`, { method: "GET", cookie: ada.cookie });
  assert.ok((found.data.hits as unknown[]).length >= 1);
  const voice = await call(`/api/chats/${matchId}/voice`, { method: "POST", cookie: ada.cookie, raw: Buffer.alloc(800), headers: { "content-type": "audio/webm" } });
  assert.equal(voice.status, 200, JSON.stringify(voice.data));
  const founder = await call("/api/auth/login", { body: { email: "adam@fireside.test", password: "admin-pass-123" } });
  const dash = await call("/api/admin/stats", { method: "GET", cookie: founder.cookie });
  assert.equal(dash.status, 200);
  assert.equal((dash.data.revenue as { collected: string }).collected, "£0.00");
  assert.equal(typeof (dash.data as { confirmedDates: number }).confirmedDates, "number");

  const ice = await call(`/api/chats/${matchId}/icebreakers`, { cookie: ada.cookie, method: "GET" });
  assert.equal(ice.data.autoSend, false);
  assert.ok(Array.isArray(ice.data.suggestions));

  const asked = await call(`/api/chats/${matchId}/questions`, { cookie: ada.cookie, body: { prompt: "What does a good week look like for you just now?" } });
  const cardId = (asked.data.cards as { id: string }[])[0].id;
  await call(`/api/chats/${matchId}/questions/${cardId}/answer`, { cookie: ada.cookie, body: { text: "Quiet evenings and a long walk." } });
  const hidden = await call(`/api/chats/${matchId}/questions`, { cookie: ben.cookie, method: "GET" });
  assert.equal((hidden.data.cards as { revealed: boolean }[])[0].revealed, false);
  const shown = await call(`/api/chats/${matchId}/questions/${cardId}/answer`, { cookie: ben.cookie, body: { text: "Cooking and the river." } });
  assert.equal((shown.data.cards as { revealed: boolean }[])[0].revealed, true);

  const venues = await call("/api/venues", { method: "GET" });
  const venueId = (venues.data.venues as { id: string }[])[0].id;
  const plan = await call(`/api/chats/${matchId}/dates`, { cookie: ada.cookie, body: { venueId, budget: "coffee", day: "2026-12-20", part: "afternoon" } });
  const dateId = (plan.data.dates as { id: string }[])[0].id;
  const confirmed = await call(`/api/dates/${dateId}/respond`, { cookie: ben.cookie, body: { accept: true } });
  assert.equal((confirmed.data.dates as { status: string }[])[0].status, "confirmed");

  const child = await call("/api/me/profile", { method: "PATCH", cookie: ada.cookie, body: { details: { familyExpectations: "My daughter goes to nursery" } } });
  assert.equal(child.status, 400);

  const spark = await call("/api/spark", { cookie: ada.cookie, method: "GET" });
  assert.equal(spark.status, 200);
  assert.ok(!("score" in spark.data));
  const people = spark.data.people as { reasons: string[]; profile: { distanceLabel?: string } }[];
  for (const person of people) assert.ok(person.reasons.every((reason) => !reason.match(/\d+\.\d/)));

  const reported = await call(`/api/users/${benId}/report`, { cookie: ada.cookie, body: { reason: "impersonation", note: "Not who they say." } });
  assert.equal(reported.status, 200);
  const mine = await call("/api/reports/mine", { cookie: ada.cookie, method: "GET" });
  assert.match(String((mine.data.reports as { outcome: string }[])[0].outcome), /Received/);

  await call(`/api/users/${benId}/block`, { method: "POST", cookie: ada.cookie });
  const gone = await call(`/api/chats/${matchId}`, { cookie: ada.cookie, method: "GET" });
  assert.equal(gone.status, 404);

  const cancelled = await call("/api/me/cancel", { cookie: ben.cookie, body: { reason: "I'm taking a break" } });
  assert.equal((cancelled.data.me as { membershipStatus: string }).membershipStatus, "cancelled");
  assert.equal((cancelled.data.me as { discoveryPaused: boolean }).discoveryPaused, true);

  const exported = await call("/api/me/export", { cookie: ada.cookie, method: "GET" });
  assert.equal(exported.status, 200);
  assert.equal((exported.data.profile as { email: string }).email, "ada.kent@example.com");
  assert.ok(!JSON.stringify(exported.data).includes("password"));

  const removed = await call("/api/me", { method: "DELETE", cookie: ada.cookie, body: { password: "password-123" } });
  assert.equal(removed.status, 200);
  const again = await call("/api/auth/login", { body: { email: "ada.kent@example.com", password: "password-123" } });
  assert.equal(again.status, 401);
});
