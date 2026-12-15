# Fireside design system

A warm, grown-up phone UI. Sunset stays on the main buttons. The frame is cream and charcoal so the app feels less like a sweet shop and more like a room you would sit in.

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

Primary buttons use the sunset gradient with plum text. Plum on that bright fill keeps the words readable. Do not put small white type on `#ff2e7e`.

The bottom nav is charcoal with cream labels. The active item is amber. Amber on charcoal is the one bright moment in the chrome.

## Type

- Syne for the wordmark and headlines.
- Manrope for everything else.
- Body copy stays at least 16px in fields so iOS does not zoom.
- British English. Short sentences. No “unlock”, “boost”, or “super like”.

## Space, radius, motion

- Page padding 18px. Cards radius 18–24px. Buttons radius 18px, at least 52px tall. Nav items at least 52px, with the home-indicator inset.
- Motion is short. A mutual match shows a soft flame glow plus a little confetti. `prefers-reduced-motion` turns that off.
- `navigator.vibrate` runs on “say hello” and on a match, and only if the person has not asked for reduced motion.

## Components

- **Buttons.** `btn-clay` is the one main action. `btn-line` is the alternative. `btn-ghost` is cancel or a quiet destructive step. One main button per band.
- **Cards.** White-cream, hairline border, for a person, a price, or a report.
- **Forms.** Label above the field. Errors in a `note warn` with `role="alert"`.
- **Nav.** Today, Matches, Chats, You. Chat threads hide the nav so the composer sits in the thumb zone.
- **Empty.** A sentence that says what is true (“No real members within your distance yet”) and one next step.
- **Loading.** The first paint is the wordmark. Lists can use a shimmer block (`.skeleton`) where a fetch is slow.
- **Offline.** A charcoal strip: “You’re offline. We’ll try again when you’re back.” Coming back online refreshes.

## Match moment

The dialog says “A mutual spark” and “There’s no timer.” The flame is decorative. It is not a score.
