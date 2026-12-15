# Fireside audit

Audited 15 December 2026 from the beta that was already on `main` (live video intros, accounts, discovery, matching, chat, a kind close, safety tools and a founder moderation screen). This is a product and engineering review, not a legal opinion.

## What already worked

- Sign-up, login and logout, with bcrypt passwords and an httpOnly session cookie.
- A live 10–15 second video intro, stored privately and shown only after approval. That is the right anti-catfish foundation.
- Town-level location. Precise coordinates are not shown.
- Likes, passes, matches and a chat that polls every few seconds.
- “Not feeling it” with preset notes, and a “Still keen, or not feeling it?” nudge after three quiet days.
- Report and block. A block hides the person from discovery, matches and chat.
- One £14.99 price, with Stripe left switched off.
- An ID screen that does not store a document. It was labelled as a preview in places, and as verified in others.
- Sample members on `sample.fireside.test`, visually marked on some screens.
- A phone-sized layout, focus outlines, and dialogs that can be closed with Escape.

## Landing and joining

- The landing page is clear and warm. It did not yet explain a finite daily set, or that cancellation is easy.
- Age was a stepper from 30 to 45. The date of birth was stored as 1 January of that birth year, so it was not a real date and there was no separate 18+ declaration.
- There was no record of consent to terms, privacy or community guidelines.
- Profile prompts and interests were required. Intentions, pace, children, lifestyle and dealbreakers were not asked.
- Leaving the form lost everything except what the server had already saved. There was no draft.

## Discovery and matching

- Discover was one card at a time, with no reason for the introduction and no cap. That is the endless-stack pattern people are tired of (see roadmap, R09 and R10).
- Filters were only age and distance. No intentions, children, smoking, drinking, religion, pace or who someone wants to meet.
- Every card said “Sample profile”, including real members. That was a bug.
- Sample profiles could like a real member back automatically (`sample_likes_back`). That is artificial engagement.
- Inactive people were not treated differently, and there was no honest count of who is actually nearby.
- Passing someone could be undone for a few seconds, or cleared entirely. It did not respect a block as a special case in the copy, though blocks themselves worked.

## Chat, ghosting and dates

- The kind close was real and kind. The notes were not yet the shorter lines people can say without a speech.
- There was no reply, edit, reaction, voice note, search, delivery state or typing indicator.
- Read state existed on the server but was not a choice. There was no “only show this if I opt in”.
- Photos in chat did not exist, so unsolicited images were not a problem yet. There was also no consent control ready for when they do.
- Scam language (money, crypto, links, “let’s move to WhatsApp”) was not flagged.
- There was no date planning, trusted-contact note, or “did you meet?”.
- Icebreakers did not exist, so the chat opened on a blank box.
- New accounts could message as many people as they liked on day one.

## Trust and safety

- The video intro is the strongest trust feature and should stay mandatory.
- The ID stub set `id_verified` and then blocked messaging until that fake check was done. That presents a placeholder as a working gate, and it is the kind of mandatory check that makes people leave when it is unexplained (R01, R03).
- No selfie flow, even as an honest stub.
- Reports had no impersonation reason, and the reporter was not told the outcome (R06).
- A suspended member could not log in to appeal (R06).
- No duplicate-account signal, no copy-paste flag, no new-account sending cap (R02, R07).
- Safety copy was three static tips. No trusted-contact share, and no plain statement that Fireside is not an emergency service.

## Membership

- Joining set a member flag and did not charge. Good.
- There was no free-launch or founding-member switch, no cancellation, and no record of why someone left (R13, R14).
- Discover did not check the member flag, so the flag was a label rather than a lock. That is the right shape while payments are off. It was not explained.

## Privacy, security and data

- Passwords are hashed. Sessions expire after 30 days. Good foundations.
- State-changing requests checked the Origin header. They did not require a custom header, so a same-site form post was a weaker point. There was no rate limit.
- No security headers (nosniff, frame denial, referrer policy).
- No account deletion, no data export, no consent log, no audit log of moderator actions (R19).
- No upper bound on password length before bcrypt, which can stall the server.
- Videos are read fully into memory. Fine at beta size, not fine if the pool grows.
- SQLite lives on Render’s ephemeral disk unless a persistent disk is attached. A deploy can wipe members.
- The database was created with `CREATE TABLE IF NOT EXISTS` only. There was no migration record.

## Admin

- The founder can see counts, approve intros, and dismiss or suspend reports. Actions were not written to an audit log.
- Missing: real versus sample members, area, daily and monthly actives, verification honesty, completion, conversation rate, confirmed dates, cancellation reasons, flags, feedback themes, and a clear “£0 because payments are off”.
- One admin role. That is enough for Adam. It is not a moderation team.

## Mobile, accessibility, performance

- The frame is a phone column with a bottom nav and safe-area padding. Touch targets on primary buttons are 56px.
- Plum text on the sunset buttons is the right direction for contrast. White on the hot-pink brand colour would fail ordinary text.
- Reduced motion was only partly respected (the video drift). There were no haptics, skeletons, or an offline message.
- Chat polling every 3 seconds works and is simple. It is not a reconnecting live channel.
- The JavaScript bundle is one file. It is acceptable for the beta and will want splitting later.
- Keyboard focus is visible. Some icon-only controls rely on nearby text. Date of birth was not a real date field, which is harder for some people than a stepper, and clearer for others. The new date field has a visible label.

## Infra

- Node 22, `npm install && npm run build`, `npm start`, `DATA_DIR`, `SESSION_SECRET`, and seed passwords match the Render service.
- `npm start` sets production mode itself. The dashboard must not set `NODE_ENV=production` during install, or dev dependencies are skipped. That warning in the README is still right.
- The service auto-deploys `main`. This audit’s follow-up work stays on a branch.
