import { existsSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { join, resolve, sep } from "node:path";
import { dataDir, videoDir } from "./config.ts";

export function saveMedia(id: string, ext: string, bytes: Buffer): string {
  const stored = `videos/${id}.${ext}`;
  writeFileSync(join(videoDir, `${id}.${ext}`), bytes);
  return stored;
}

export function readMedia(stored: string): Buffer | null {
  const root = resolve(dataDir);
  const full = resolve(root, stored);
  if (full !== root && !full.startsWith(root + sep)) return null;
  if (!existsSync(full)) return null;
  return readFileSync(full);
}

export function removeMedia(stored: string | null | undefined) {
  if (!stored) return;
  const root = resolve(dataDir);
  const full = resolve(root, stored);
  if (full !== root && !full.startsWith(root + sep)) return;
  try {
    unlinkSync(full);
  } catch {
    // Already gone.
  }
}

export function mediaType(stored: string): string {
  if (stored.endsWith(".mp4")) return "video/mp4";
  if (stored.endsWith(".webm")) return "video/webm";
  if (stored.endsWith(".jpg") || stored.endsWith(".jpeg")) return "image/jpeg";
  if (stored.endsWith(".png")) return "image/png";
  if (stored.endsWith(".webp")) return "image/webp";
  if (stored.endsWith(".ogg")) return "audio/ogg";
  if (stored.endsWith(".mp3")) return "audio/mpeg";
  return "application/octet-stream";
}
