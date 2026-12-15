import { Hono } from "hono";
import { logError } from "./audit.ts";
import { migrate } from "./migrate.ts";
import { noteRequest } from "./metrics.ts";
import { allow } from "./ratelimit.ts";
import { mount } from "./routes.ts";

migrate();

export const app = new Hono();

app.use("*", async (c, next) => {
  c.header("x-content-type-options", "nosniff");
  c.header("referrer-policy", "same-origin");
  c.header("x-frame-options", "DENY");
  c.header("permissions-policy", "camera=(self), microphone=(self), geolocation=()");
  await next();
});

app.use("/api/*", async (c, next) => {
  noteRequest();
  const method = c.req.method.toUpperCase();
  if (method !== "GET" && method !== "HEAD" && method !== "OPTIONS") {
    const origin = c.req.header("origin");
    const host = c.req.header("host");
    const allowed = new Set<string>();
    allowed.add(new URL(c.req.url).origin);
    if (host) {
      allowed.add(`http://${host}`);
      allowed.add(`https://${host}`);
    }
    if (process.env.APP_ORIGIN) allowed.add(process.env.APP_ORIGIN);
    if (origin && !allowed.has(origin)) return c.json({ error: "That request was refused." }, 403);
    if (c.req.header("x-fireside") !== "1") return c.json({ error: "Refresh Fireside and try that again." }, 403);
    const ip = c.req.header("x-fireside-ip") || "local";
    if (c.req.path === "/api/auth/login" && !allow(`login:${ip}`, 10, 10 * 60 * 1000)) {
      return c.json({ error: "Too many attempts. Wait a few minutes and try again." }, 429);
    }
    if (c.req.path === "/api/auth/signup" && !allow(`signup:${ip}`, 5, 10 * 60 * 1000)) {
      return c.json({ error: "Too many new accounts from this connection. Try again shortly." }, 429);
    }
  }
  await next();
});

app.onError((err, c) => {
  console.error(err);
  logError(c.req.path, err instanceof Error ? err.message : "error");
  return c.json({ error: "Something went wrong. Please try again." }, 500);
});

mount(app);
