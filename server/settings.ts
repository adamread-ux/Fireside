import { get, run } from "./db.ts";

export function setting(key: string, fallback = ""): string {
  return get<{ value: string }>("SELECT value FROM settings WHERE key = ?", key)?.value ?? fallback;
}

export function flag(key: string, fallback = false): boolean {
  const value = setting(key, fallback ? "1" : "0");
  return value === "1" || value === "true";
}

const EDITABLE = new Set([
  "show_samples",
  "free_launch",
  "founding_offer",
  "sample_auto_like",
  "require_id_to_message",
  "retention_days",
  "video_auto_approve",
  "interest_overlap",
]);

export function setSetting(key: string, value: string): boolean {
  if (!EDITABLE.has(key)) return false;
  if (key === "retention_days") {
    const days = Number(value);
    if (!Number.isInteger(days) || days < 30 || days > 3650) return false;
  } else if (key === "interest_overlap") {
    const overlap = Number(value);
    if (!Number.isInteger(overlap) || overlap < 0 || overlap > 15) return false;
  } else if (value !== "0" && value !== "1") {
    return false;
  }
  run("INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", key, value);
  return true;
}
