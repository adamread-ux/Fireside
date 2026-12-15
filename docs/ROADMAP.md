# Fireside roadmap

Priorities follow the [competitor register](research/competitor-register.md) (15 December 2026). IDs such as R01 point at that register. Impact on members and safety comes before breadth. Nothing here is a promise of a date.

## Now — in this branch

These are the highest-leverage gaps from the register that a small team can make real without a payments, identity or SMS provider.

| Register | What members feel | What this branch does |
| --- | --- | --- |
| R01, R03 | Fakes and AI profiles | Live video stays mandatory before browsing. ID and selfie are optional, explained, and labelled as not live. Nothing is stored for the selfie stub. |
| R01, R16 | Fake members in the pool | Samples stay on `sample.fireside.test`, are marked, and can be hidden. They do not like real people back unless a demo switch is turned on. |
| R02 | Scams and “let’s move off the app” | Messages that mention money, crypto, links or another app show a plain warning. Copy-paste across chats and duplicate name-plus-date-of-birth raise a flag for Adam. New accounts can start five conversations on the first day, and can still reply to people who wrote first. |
| R04 | Unwanted pictures and harassment | Photos and video in chat stay hidden until both people allow them. Voice notes do not need that. Block cuts the chat immediately. Closing a chat stops further messages. |
| R05 | The safety work women do before a date | Public Kent places, a note the member copies to a trusted person themselves, and a check-in that says it is not monitoring and not 999. |
| R06 | Reports that vanish | The reporter sees Received, Reviewed, or Action taken. A paused member can appeal. Moderator actions are audited. |
| R08, R09 | Ghosting and overflowing inboxes | The kind close uses short honest notes. The three-day nudge stays. If three chats are waiting on you, new introductions pause until you reply or close one. No punishment, no lost matches. |
| R10, R16 | Endless swiping and empty towns | Today’s Spark is a small explained set, plus a shorter “a few more” list. The screen shows how many real members are nearby, and does not count samples in that number. |
| R11, R12, R26 | Chats that never become dates, and unclear intentions | Intentions, pace, lifestyle and dealbreakers. Icebreakers fill the box and are never sent on their own. Shared questions open when both have answered. A date can be proposed and confirmed. |
| R13, R14, R15 | Paying to be seen, and traps | One price, the same visibility for everyone, free launch and founding switches, cancel in two taps, optional reason, no fee. Payments stay off. |
| R19 | Too much data, no way out | Export JSON, delete account, consent records, town and rounded distance only. |
| R20 | Judged on a photo | Prompts, a short story field, voice intro, video intro. No score and no attractiveness rank. |
| R21 | Parents hiding children | “I have children” is optional and hidden unless they choose to show it. No names, schools or routines. The server rejects text that looks like those. |
| R25, R24 | Wanting to meet in person, without a gimmick | Admin-created meet-ups with a capacity, a public venue, safety text and a way to report the event. |

Also in this branch: a charcoal and cream design with amber and a slow ember when you match (sunset stays on “say hello”), live chat with reconnect, voice notes, reactions, reply and edit, a voice intro and a story, the founder dashboard, autosave while joining, skeletons, and a slow-connection retry.

## Still open inside the product, before a provider

- Photo-taking in the profile editor is on the server. The screen for extra photos is not polished yet.
- “Did you meet?” is stored from the date screen’s API. The chat does not yet ask it in a gentle sentence (R11).
- Outing protection and a discreet mode still wait for LGBTQ+ testers (R22).

## Next — do this before a public launch

These need a provider, a lawyer, or real members. They are not pretending to be done.

1. **A real liveness and ID check** (R01, R03, R07). Yoti or Onfido. Keep it quick, explain what is stored and for how long, and do not block messaging on a stub. One verified human, one account, only after a privacy review of face matching. Block lists that survive a new email need that same review.
2. **Tell people the outcome in more detail, and answer them** (R06, R18). A human for safety and billing, a published response time, and a proper appeal that is not only a feedback note.
3. **Email before any renewal** (R14). The moment Stripe is live, send a reminder before money is taken. No early-exit fee. Cancellation stays in the app.
4. **Persistent data** (R17). A disk or Postgres so a deploy does not wipe Kent. Delivery retries are started (sent / read) and want a proper socket with reconnect under load.
5. **LGBTQ+ safety with the people it affects** (R22). Who-you-want-to-meet is optional and does not hide someone who has not said. Outing protection, a discreet mode, and stronger media controls should be designed with LGBTQ+ testers. The register itself says the UK evidence here is thin.
6. **“Did you meet?” used gently** (R11). The question is stored. It must not become a score or a punishment.
7. **Age assurance** for the Online Safety Act. Self-declared date of birth is not that.
8. **Push and email** for messages and date reminders. There is no provider yet. In-app preferences are stored and do not send anything.

## Later

- Split the JavaScript bundle and paginate admin lists.
- A second moderator role, still audited.
- Group dinners or walks only if Kent has the density. Thursday’s app closed when the gimmick outran the people (R24). Events stay a companion, not the product.
- Store apps, after the website is calm and trusted.

## How to read a trade-off

Hinge’s Your Turn Limits (R08, R09) showed that unanswered chats matter. Fireside pauses new introductions instead of punishing anyone or hiding them. Coffee Meets Bagel’s daily picks (R10) are the shape of Today’s Spark, without a coin to buy another like. Tinder’s Face Check (R01) is the direction for liveness, not a model for storing a face vector before a privacy review (R19).
