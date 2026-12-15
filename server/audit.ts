import { randomUUID } from "node:crypto";
import { get, run } from "./db.ts";

export function audit(actorId: string | null, action: string, target = "", meta: Record<string, unknown> = {}) {
  const safe = JSON.stringify(meta).slice(0, 500);
  run(
    "INSERT INTO audit_log (id, actor_id, action, target, meta, created_at) VALUES (?, ?, ?, ?, ?, ?)",
    randomUUID(),
    actorId,
    action,
    target,
    safe,
    Date.now(),
  );
}

export function raiseFlag(userId: string, kind: string, detail: string) {
  const recent = get(
    "SELECT 1 AS ok FROM flags WHERE user_id = ? AND kind = ? AND status = 'open' AND created_at > ?",
    userId,
    kind,
    Date.now() - 86_400_000,
  );
  if (recent) return;
  run(
    "INSERT INTO flags (id, user_id, kind, detail, status, created_at) VALUES (?, ?, ?, ?, 'open', ?)",
    randomUUID(),
    userId,
    kind,
    detail.slice(0, 240),
    Date.now(),
  );
  audit(null, "flag", userId, { kind });
}

export function logError(path: string, message: string) {
  run(
    "INSERT INTO errors (id, message, path, created_at) VALUES (?, ?, ?, ?)",
    randomUUID(),
    message.slice(0, 240),
    path.slice(0, 120),
    Date.now(),
  );
}
