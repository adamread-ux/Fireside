import type { Context } from "hono";

const buckets = new Map<string, { n: number; reset: number }>();

export function allow(key: string, limit: number, windowMs: number): boolean {
  if (process.env.NODE_ENV === "test") return true;
  const now = Date.now();
  const bucket = buckets.get(key);
  if (!bucket || now > bucket.reset) {
    buckets.set(key, { n: 1, reset: now + windowMs });
    return true;
  }
  if (bucket.n >= limit) return false;
  bucket.n += 1;
  return true;
}

export function clientIp(c: Context): string {
  return c.req.header("x-fireside-ip") || "local";
}
