# Fireside design system

A private members’ club, not a nightclub. Midnight holds the room. Cream is the voice. Champagne is the only metal, and it is used sparingly. The ember appears once: when two people have both said yes.

## Colour

| Token | Value | Use |
| --- | --- | --- |
| `--charcoal` | `#0c0b0a` | The ground outside the phone, the navigation |
| `--paper` | `#12100e` | Pages |
| `--card` | `#1a1613` | Cards, a step above the page |
| `--cream` / `--ink` | `#f4efe6` | Type |
| `--ink-soft` | `#d4c4b0` | Secondary type. Light enough for AA on midnight |
| `--amber` | `#e4d2b4` | Buttons, links, the active tab. Charcoal text sits on it |
| `--gold` | `#c6a36a` | Eyebrows and hairlines. Not for small body text |
| `--line` | `rgba(228, 210, 180, 0.18)` | Hairline borders |
| `--moss` | `#c5ddcf` | A quiet confirmation |

Hot pink and bright amber are retired. Do not bring them back as fills.

Champagne `#e4d2b4` on `#12100e` is for large labels and controls. Body text stays cream. Gold `#c6a36a` is for short labels only.

## Type

- Fraunces, weight 500, for the wordmark and headings. Generous size, little letter-spacing.
- Outfit for everything else, including buttons. Weight 500, slight tracking on buttons.
- Fields stay at least 16px so phones do not zoom.
- British English. Understated. No “unlock”, “boost”, or “worth your time”.

## Space, line, motion

- Page padding 22px. Cards and buttons use a 2px radius. Borders are hairlines, not heavy strokes.
- A faint grain sits over the frame. It does not cover text.
- Pages fade in over about 0.7s. The match ember breathes over about 5.5s. `prefers-reduced-motion` holds both still.
- `navigator.vibrate` still runs on “say hello” and on a match, and only if reduced motion is off.

## Photography

Intros are large, with a soft vignette along the bottom so a name can sit on the picture without a loud scrim. Cards are editorial: the name in Fraunces, the reason in Outfit, plenty of air.

## Components

- **Buttons.** `btn-clay` is champagne with charcoal type. One main action in a band. `btn-line` is a hairline. `btn-ghost` is the quiet exit.
- **Navigation.** Midnight, cream labels, champagne for the current tab.
- **Forms.** Label above the field. Errors in a `note warn` with `role="alert"`.
- **Empty.** Honest and short, with one next step.
- **Loading.** The wordmark first. A slow list uses `.skeleton` in a dark shimmer.
- **Offline.** A midnight strip. If the live connection drops, it says it is reconnecting and offers Retry.

## Match moment

A charcoal sheet. Behind it, a slow ember in champagne and a little russet. No confetti, no gradient flood. The line is “Take your time. There is no timer.”
