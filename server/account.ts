import { all, run } from "./db.ts";
import { removeMedia } from "./files.ts";
import { loadProfile } from "./people.ts";

export function deleteAccount(userId: string) {
  const profile = loadProfile(userId);
  const videos = all<{ path: string }>("SELECT path FROM videos WHERE user_id = ?", userId);
  const photos = all<{ path: string }>("SELECT path FROM photos WHERE user_id = ?", userId);
  const media = all<{ media_path: string | null }>("SELECT media_path FROM messages WHERE sender_id = ? AND media_path IS NOT NULL", userId);
  for (const row of videos) removeMedia(row.path);
  for (const row of photos) removeMedia(row.path);
  for (const row of media) removeMedia(row.media_path);
  if (profile?.voice_path) removeMedia(profile.voice_path);

  run("UPDATE messages SET body = ?, media_path = NULL, kind = 'text', held = 0 WHERE sender_id = ?", "This member deleted their account.", userId);
  run("DELETE FROM reactions WHERE user_id = ?", userId);
  run("DELETE FROM sessions WHERE user_id = ?", userId);
  run("DELETE FROM consents WHERE user_id = ?", userId);
  run("DELETE FROM photos WHERE user_id = ?", userId);
  run("DELETE FROM videos WHERE user_id = ?", userId);
  run("DELETE FROM sparks WHERE user_id = ? OR target_id = ?", userId, userId);
  run("DELETE FROM likes WHERE from_id = ? OR to_id = ?", userId, userId);
  run("DELETE FROM passes WHERE from_id = ? OR to_id = ?", userId, userId);
  run("DELETE FROM blocks WHERE blocker_id = ? OR blocked_id = ?", userId, userId);
  run("DELETE FROM rsvps WHERE user_id = ?", userId);
  run("DELETE FROM media_optins WHERE user_id = ?", userId);
  run("DELETE FROM reads WHERE user_id = ?", userId);
  run("DELETE FROM flags WHERE user_id = ?", userId);
  run("UPDATE feedback SET user_id = NULL WHERE user_id = ?", userId);
  run("UPDATE reports SET reporter_id = 'deleted' WHERE reporter_id = ?", userId);
  run(
    "UPDATE date_plans SET status = 'cancelled', note = '', checkin = NULL WHERE proposed_by = ? OR match_id IN (SELECT id FROM matches WHERE user_a = ? OR user_b = ?)",
    userId,
    userId,
    userId,
  );
  run("DELETE FROM question_cards WHERE match_id IN (SELECT id FROM matches WHERE user_a = ? OR user_b = ?)", userId, userId);
  run("DELETE FROM profiles WHERE user_id = ?", userId);
  run("DELETE FROM users WHERE id = ?", userId);
}
