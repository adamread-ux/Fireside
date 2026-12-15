import { randomBytes } from "node:crypto";
import { spawnSync } from "node:child_process";
import { copyFileSync } from "node:fs";
import { join } from "node:path";
import { PROFILES } from "../src/data/profiles.ts";
import { hashPassword } from "./auth.ts";
import { videoDir } from "./config.ts";
import { get, run } from "./db.ts";
import { dobFromAge } from "./people.ts";

function passwordFromEnv(name: string): { value: string; generated: boolean } {
  const configured = process.env[name]?.trim();
  if (configured && configured.length >= 8) return { value: configured, generated: false };
  return { value: randomBytes(18).toString("base64url"), generated: true };
}

function sampleClip(color: string, file: string) {
  const hex = color.replace("#", "0x");
  const result = spawnSync(
    "ffmpeg",
    [
      "-y",
      "-f",
      "lavfi",
      "-i",
      `color=c=${hex}:s=480x640:d=2`,
      "-c:v",
      "libx264",
      "-pix_fmt",
      "yuv420p",
      "-an",
      file,
    ],
    { stdio: "ignore" },
  );
  if (result.status !== 0) copyFileSync(new URL("./assets/sample.mp4", import.meta.url), file);
}

export function seedIfEmpty() {
  const existing = get<{ n: number }>("SELECT COUNT(*) AS n FROM users");
  if (existing && Number(existing.n) > 0) return;
  const adminPassword = passwordFromEnv("SEED_ADMIN_PASSWORD");
  const samplePassword = passwordFromEnv("SEED_USER_PASSWORD");
  const now = Date.now();

  const adminId = "user-admin";
  run(
    "INSERT INTO users (id, email, password_hash, role, created_at) VALUES (?, ?, ?, 'admin', ?)",
    adminId,
    "adam@fireside.test",
    hashPassword(adminPassword.value),
    now,
  );
  run(
    `INSERT INTO profiles (
      user_id, name, date_of_birth, town, interests, prompts, id_verified, member,
      is_sample, visual, finished_intro
    ) VALUES (?, 'Adam', ?, 'Maidstone', '[]', '[]', 1, 1, 0, ?, 1)`,
    adminId,
    dobFromAge(40),
    JSON.stringify({ from: "#f6e6d4", to: "#b5522a", motif: "arch" }),
  );

  for (const profile of PROFILES) {
    const userId = `sample-${profile.id}`;
    const videoId = `video-${profile.id}`;
    const stored = `videos/${videoId}.mp4`;
    const file = join(videoDir, `${videoId}.mp4`);
    sampleClip(profile.visual.to, file);
    run(
      "INSERT INTO users (id, email, password_hash, role, created_at) VALUES (?, ?, ?, 'member', ?)",
      userId,
      `${profile.id}@sample.fireside.test`,
      hashPassword(samplePassword.value),
      now,
    );
    run(
      `INSERT INTO profiles (
        user_id, name, date_of_birth, town, interests, prompts, id_verified, member,
        is_sample, sample_likes_back, opener, visual, intro, finished_intro
      ) VALUES (?, ?, ?, ?, ?, ?, 1, 1, 1, ?, ?, ?, ?, 1)`,
      userId,
      profile.name,
      dobFromAge(profile.age),
      profile.town,
      JSON.stringify(profile.interests),
      JSON.stringify(profile.prompts),
      profile.likesYou ? 1 : 0,
      profile.opener,
      JSON.stringify(profile.visual),
      JSON.stringify(profile.intro),
    );
    run(
      "INSERT INTO videos (id, user_id, path, seconds, status, created_at, reviewed_at) VALUES (?, ?, ?, 12, 'approved', ?, ?)",
      videoId,
      userId,
      stored,
      now,
      now,
    );
  }

  run(
    `INSERT INTO reports (id, reporter_id, target_id, reason, note, status, created_at)
     VALUES ('seed-report-tom', ?, 'sample-tom', 'scam', ?, 'open', ?)`,
    adminId,
    "Asked for train fare in the second message. Sample report, so the queue isn’t empty.",
    now - 2 * 24 * 60 * 60 * 1000,
  );

  console.log("Seeded Fireside. Admin email: adam@fireside.test");
  console.log("Sample member emails look like priya@sample.fireside.test");
  if (adminPassword.generated) {
    console.log("SEED_ADMIN_PASSWORD was not set. Generated admin password:", adminPassword.value);
  }
  if (samplePassword.generated) {
    console.log("SEED_USER_PASSWORD was not set. Generated sample member password:", samplePassword.value);
  }
}
