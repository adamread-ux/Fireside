# Changelog

## Unreleased

### Interests in common

- 169 interests, grouped for life in Kent: outdoors, food, music, home, faith, nights in and out, and local things such as coast walks, cricket and hop farms.
- The picker has categories, search, popular picks, and a limit of 5 to 15. Chosen interests are champagne with a tick, and the count reads like “6 of 15 chosen”.
- On Today’s Spark, a person’s name, age and town appear once, under the photo, with the distance.
- Today’s Spark only suggests someone when you share at least 3 interests. That number can be changed for everyone in the founder dashboard, and each member can loosen or tighten their own. Dealbreakers still come first. If nobody qualifies, the screen says so and offers one tap to loosen it. Cards name the interests you share.
- Joining asks for two answers first, with the others optional.

### A quieter room

- The interface is now midnight and cream, with champagne in place of bright amber. Headings are Fraunces. Body type is Outfit. Borders are hairlines, motion is slower, and photographs sit in a soft vignette.
- The match moment keeps a single restrained ember. Hot pink and confetti are gone.
- Landing, Today’s Spark and membership copy is more understated. Nothing about how the app works has changed.

### Batch 2

- The frame is charcoal and cream, with amber for the main invitation and sunset kept for “say hello” and the match. The mutual-match moment is a slow ember, not a burst of confetti.
- Chat follows a live stream and reconnects if it drops. Polling those screens has stopped. Voice notes, reactions, reply, edit for 15 minutes, typing (with the privacy switch), read receipts, search and delivery states are on the conversation. Short video waits until both people allow it.
- Your profile can hold a voice intro and a short story that saves itself. Shared questions and Second Spark were already in the first batch and stay.
- The founder dashboard shows members, activity, areas, verification (labelled as preview), completion, match and conversation rates, confirmed dates, cancellations, reports, suspicious accounts, errors, feedback themes and £0 revenue.
- Joining saves intentions as you go, and the draft survives leaving the screen. A slow connection shows a banner with Retry.

## First batch

Built on the beta, without deploying to production.

### Today’s Spark and matching

- Discover is a small daily set with plain-English reasons. No compatibility percentage and no attractiveness ranking.
- A shorter “a few more” list. Second Spark can revisit someone you passed, and will not undo a block.
- If three chats are waiting on you, new introductions wait too. Reply or close one kindly.
- The screen states how many real members are nearby. Samples are counted separately and can be hidden.
- Intentions, pace, children (hidden unless shown), lifestyle, smoking, drinking, religion, communication and availability. Each of the sensitive ones can be flexible or a dealbreaker.
- Who you’d like to meet is optional. Someone who has not said is not filtered out.
- Inactive people are described as active this week, recently quiet, or taking a break. No exact time.

### Trust and safety

- ID and selfie flows say they are not live and do not store a document or a selfie. Messaging is not blocked on the stub unless an admin turns that setting on.
- Scam language warns the reader. Money and crypto also flag the account. The same text sent into several chats is flagged.
- New accounts can start five conversations in the first day.
- Photos and video in a chat stay hidden until both people allow them.
- Impersonation is a report reason. Reporters see a coarse outcome. Paused members can appeal.
- Block still cuts contact immediately.
- Kind close notes now include the shorter lines, and the three-day nudge remains.
- Duplicate name and date of birth raises a flag. It does not tell the member, so it cannot be used to confirm someone else exists.

### Dates, questions, events

- A fixed list of public Kent places, a budget and a time of day. Both people confirm. Fireside does not book anything.
- After a confirmed plan, a check-in says it is a reminder, not monitoring, and not 999.
- Optional “did you meet?”.
- Shared question cards reveal when both have answered.
- Icebreakers are suggestions only.
- Admins can create meet-ups with a capacity, a public venue and safety text. Members can RSVP or report.

### Membership

- One plan at £14.99. Free launch and founding-member switches. Cancel in two taps with an optional reason. No charge, no fee, no boost.

### Privacy and security

- Consent records, JSON export, account deletion, audit log, rate limits, a custom request header on changes, security headers, and a password length cap before hashing.
- Voice intros and up to three extra photos taken in the app, not from the gallery.

### Admin

- Counts for members, samples, rough daily and monthly actives, areas, completion, matches, conversations, confirmed dates, cancellation reasons, flags, feedback themes, errors, and revenue at £0 because payments are off.

### Not live, on purpose

- Stripe. Needs a Checkout Session and webhooks.
- Yoti or Onfido for ID, and a liveness vendor for selfies.
- Email and push. Notification preferences are stored and send nothing.
- SMS for trusted contacts. The member copies the text and sends it.
- Automatic data retention. The number of days is only a setting.
- Age assurance beyond a declared date of birth.
