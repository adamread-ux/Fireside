import { createHmac, randomBytes, randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import type { Context } from "hono";
import { get, run } from "./db.ts";

const COOKIE = "fireside_session";
const MONTH = 60 * 60 * 24 * 30;

export type SessionUser = {
  id: string;
  email: string;
  role: "member" | "admin";
  suspended_at: number | null;
};

export function hashPassword(password: string): string {
  return bcrypt.hashSync(password, 12);
}

export function checkPassword(password: string, hash: string): boolean {
  return bcrypt.compareSync(password, hash);
}

export function passwordLengthOk(password: string): boolean {
  return password.length >= 8 && password.length <= 200;
}

const activitySeen = new Map<string, number>();

export function touchActivity(userId: string) {
  const now = Date.now();
  const previous = activitySeen.get(userId) ?? 0;
  if (now - previous < 10 * 60 * 1000) return;
  activitySeen.set(userId, now);
  run("UPDATE profiles SET last_active_at = ? WHERE user_id = ?", now, userId);
}

let ephemeralSecret: string | null = null;

export function sessionSecret(): string {
  const configured = process.env.SESSION_SECRET?.trim();
  if (configured) return configured;
  if (process.env.NODE_ENV === "production") {
    console.error("SESSION_SECRET is required when NODE_ENV is production.");
    process.exit(1);
  }
  if (!ephemeralSecret) {
    ephemeralSecret = randomBytes(32).toString("base64url");
    console.warn("SESSION_SECRET is not set. Sessions will reset when the server restarts.");
  }
  return ephemeralSecret;
}

function hashToken(token: string): string {
  return createHmac("sha256", sessionSecret()).update(token).digest("hex");
}

function cookieFlags(): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `HttpOnly; SameSite=Lax; Path=/; Max-Age=${MONTH}${secure}`;
}

export function readCookie(header: string | undefined, name: string): string | null {
  if (!header) return null;
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return decodeURIComponent(rest.join("="));
  }
  return null;
}

export function setSession(c: Context, userId: string) {
  const token = randomBytes(32).toString("base64url");
  const now = Date.now();
  run(
    "INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)",
    hashToken(token),
    userId,
    now + MONTH * 1000,
    now,
  );
  c.header(
    "set-cookie",
    `${COOKIE}=${token}; ${cookieFlags()}`,
  );
}

export function clearSession(c: Context, token: string | null) {
  if (token) run("DELETE FROM sessions WHERE token_hash = ?", hashToken(token));
  c.header("set-cookie", `${COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${process.env.NODE_ENV === "production" ? "; Secure" : ""}`);
}

export function currentUser(c: Context): SessionUser | null {
  const token = readCookie(c.req.header("cookie"), COOKIE);
  if (!token) return null;
  const row = get<{ id: string; email: string; role: "member" | "admin"; suspended_at: number | null }>(
    `SELECT u.id, u.email, u.role, u.suspended_at
     FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ? AND s.expires_at > ?`,
    hashToken(token),
    Date.now(),
  );
  return row ?? null;
}

export function requireUser(c: Context): SessionUser | Response {
  const user = currentUser(c);
  if (!user) return c.json({ error: "Please log in." }, 401);
  if (user.suspended_at) return c.json({ error: "This account is suspended." }, 403);
  touchActivity(user.id);
  return user;
}

export function requireAdmin(c: Context): SessionUser | Response {
  const user = requireUser(c);
  if (user instanceof Response) return user;
  if (user.role !== "admin") return c.json({ error: "Founder access only." }, 403);
  return user;
}

export function newId(): string {
  return randomUUID();
}

export function sessionToken(c: Context): string | null {
  return readCookie(c.req.header("cookie"), COOKIE);
}
