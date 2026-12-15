# Fireside design system

A warm, grown-up phone UI. Charcoal holds the chrome. Cream holds the pages. Amber invites. Sunset is reserved for saying hello.

## Colour

| Token | Value | Use |
| --- | --- | --- |
| `--charcoal` / `--ink` | `#241c18` | Text, bottom nav |
| `--cream` / `--paper` | `#fbf6ef` | Page background |
| `--paper-2` | `#f3e6d4` | Chips, quiet fills |
| `--card` | `#fffaf4` | Cards |
| `--ink-soft` | `#5c4a42` | Secondary text |
| `--coral` | `#ff4d4d` | Sunset start |
| `--pink` | `#ff2e7e` | Sunset end, small accents |
| `--amber` | `#ffb020` | Active nav, highlights |
| `--plum` | `#2a0e3d` | Wordmark, text on sunset buttons |
| `--moss` | `#0f6b4c` | Success notes |

The phone sits on a charcoal ground with a warm amber glow. Inside, pages are cream. Primary buttons are charcoal with cream type. The landing invitation is amber with charcoal type. “Say hello” keeps the sunset, with plum type so the words stay readable. Do not put small white type on `#ff2e7e`.

The bottom nav is charcoal with cream labels. The active item is amber.

## Match moment

A mutual yes opens a charcoal sheet. Behind it, an ember grows and settles over about three seconds. There is no confetti. `prefers-reduced-motion` holds the ember still. The words are “You and … both said yes” and “There’s no timer.”

## Type

- Syne for the wordmark and headlines.
- Manrope for everything else.
- Body copy stays at least 16px in fields so iOS does not zoom.
- British English. Short sentences. No “unlock”, “boost”, or “super like”.

## Space, radius, motion

- Page padding 18px. Cards radius 18–24px. Buttons radius 18px, at least 52px tall. Nav items at least 52px, with the home-indicator inset.
- Pages ease in by a few pixels. A mutual match is the ember described above. `prefers-reduced-motion` turns both off.
- `navigator.vibrate` runs on “say hello” and on a match, and only if the person has not asked for reduced motion.

## Components

- **Buttons.** `btn-clay` is the one main action. `btn-line` is the alternative. `btn-ghost` is cancel or a quiet destructive step. One main button per band.
- **Cards.** White-cream, hairline border, for a person, a price, or a report.
- **Forms.** Label above the field. Errors in a `note warn` with `role="alert"`.
- **Nav.** Today, Matches, Chats, You. Chat threads hide the nav so the composer sits in the thumb zone.
- **Empty.** A sentence that says what is true (“No real members within your distance yet”) and one next step.
- **Loading.** The first paint is the wordmark. A slow list uses a shimmer block (`.skeleton`).
- **Empty.** Honest and short, with one next step.
- **Error.** A warm note with `role="alert"`, and the words the person can act on. Chat keeps the unsent text.
- **Offline.** A charcoal strip. If the live connection drops while you are still online, it says it is reconnecting and offers Retry.
