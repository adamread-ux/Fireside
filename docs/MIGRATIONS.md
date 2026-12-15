# Data migrations

SQLite lives in `DATA_DIR` (default `./data/fireside.db`). `server/migrate.ts` runs on startup. It only adds tables and columns. It does not delete members.

## 001 — original beta

Created by `server/db.ts` if missing: users, profiles, videos, likes, passes, matches, messages, chat closures, reads, blocks, reports, sessions, settings.

## 002 — product foundations

Applied by `migrate()`:

- Profile columns: `details` (JSON), discovery pause, last active, read receipts, typing, media opt-in, selfie status, membership status, cancellation, voice path, notification prefs.
- Message columns: reply, edit time, kind, media path, held, caution.
- Reports: `target_kind` (`user` or `event`).
- Users: `suspension_note`.
- Date plans: `met`.
- New tables: reactions, consents, audit log, feedback, events, RSVPs, date plans, question cards, flags, sparks, photos, media opt-ins, errors.

Settings inserted if missing:

| Key | Default | Meaning |
| --- | --- | --- |
| `show_samples` | `1` | Sample profiles are visible and marked. Set `0` to hide them. |
| `free_launch` | `1` | Joining is the free launch. No charge. |
| `founding_offer` | `1` | Used when the free launch is off. Still no charge. |
| `sample_auto_like` | `0` | Demo only. Sample profiles like a real member back. Leave this off. |
| `require_id_to_message` | `0` | When `1`, messaging needs the ID flag. Leave off until a real provider sets that flag. |
| `retention_days` | `365` | Recorded for a future cleanup job. Nothing is auto-deleted yet. |
| `video_auto_approve` | `0` | Already existed. Intros wait for a person unless this is on. |

Existing rows with `member = 1` and no membership status become `launch_free`. `last_active_at` is filled from the account’s creation time when it was zero, so early profiles are not all treated as “taking a break”.

Sample profiles with empty `details` get a small set of intentions and pace so Today’s Spark has plain-English reasons in the demo. Real members are not overwritten.

## 003 — interests catalogue

`interest_overlap` is added to settings, default `3`. That is how many interests two people must share before Today’s Spark suggests them.

`profiles.interest_min` is added and left empty. Empty means “use the usual number”. A member can set their own number from 0 to 15. Nothing already saved is deleted.

On startup, each profile’s interest list is tidied: blanks and duplicates go, and the list is capped at 15. The original sixteen interests (Walking, Cooking, Cricket, and so on) are still in the catalogue, so they stay as they were. Sample profiles also gain a few extra interests so the preview can demonstrate a shared three. Real members are not given interests they did not choose.

## Rolling forward

Deploying this branch runs the migration on boot. It is safe to run twice. Taking a copy of `fireside.db` before the first boot on a server that already has members is the cautious move, because the Render disk can also be wiped by a redeploy for unrelated reasons.
