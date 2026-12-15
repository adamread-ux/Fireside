# Fireside

A multi-user beta of a dating app for singles aged 30 to 45 in Kent. Members sign up with email and password. Intros are recorded live in the browser, stored on the server, and shown in Discover only after an admin approves them.

The interface uses a sunset palette: coral, hot pink and amber, with plum text and white cards.

## Architecture

- `src/` is the React phone UI, built with Vite.
- `server/` is the Node API. In production it also serves the built UI.
- SQLite and uploaded videos live under `DATA_DIR` (default `./data`). That folder is created on startup and is not committed.
- `shared/towns.ts` is the Kent town list and the distance check.
- `server/verification.ts` is the identity-check plug-in. It is a stub.
- `server/billing.ts` is the Stripe plug-in. Checkout is disabled and never charges.
- `render.yaml` and `Dockerfile` describe a single web service. Render uses the Node runtime, not the Docker image, unless you switch the service yourself.

```
browser -> Node (PORT) -> /api and the built UI -> SQLite + video files
```

Local development still uses Vite on port 5173 and proxies `/api` to the API.

## Run it

Node.js 22.

```bash
npm install
npm run dev
```

Open http://127.0.0.1:5173.

Production, including Render:

```bash
npm install && npm run build
npm start
```

`npm start` sets `NODE_ENV=production`, listens on `0.0.0.0` and `PORT` (default 8787), and serves `dist/` plus the API.

The first boot seeds fictional Kent members if the database is empty. Later boots keep the data. Sample profiles are marked and can be hidden with the `show_samples` setting. They do not automatically like real members back (`sample_auto_like` defaults off).

Joining asks for a date of birth. The product is for ages 30 to 45, and under-18 dates are refused. That declaration is not a formal age check.

## Accounts

The founder email is `adam@fireside.test`. Sample members use addresses such as `priya@sample.fireside.test`.

Passwords are not stored in this repository. Set `SEED_ADMIN_PASSWORD` and `SEED_USER_PASSWORD` before the first boot (each at least 8 characters). If either is missing, the server generates a random password and prints it once in the startup log. They are only used while the database is empty.

## Environment

| Name | Role |
| --- | --- |
| `PORT` | Port to bind. Render sets this. Default `8787`. |
| `DATA_DIR` | Folder for `fireside.db` and `videos/`. Default `./data`. Created if missing. |
| `SESSION_SECRET` | Required in production. Signs session cookies. |
| `SEED_ADMIN_PASSWORD` | Founder password on first boot only. |
| `SEED_USER_PASSWORD` | Shared password for sample members on first boot only. |
| `STRIPE_SECRET_KEY` | Unused until `server/billing.ts` is implemented. |
| `STRIPE_PRICE_ID` | Stripe price id for the single monthly plan. |
| `APP_ORIGIN` | Optional extra allowed browser origin. |

Do not commit `.env`, database files, or uploads.

## Render

`render.yaml` is a free Node web service in Frankfurt.

- Build command: `npm install && npm run build`
- Start command: `npm start`

Set `SESSION_SECRET`, `SEED_ADMIN_PASSWORD` and `SEED_USER_PASSWORD` in the Render dashboard (the blueprint can generate them). Do not set `NODE_ENV=production` as a dashboard variable during the build, or `npm install` will skip the TypeScript and Vite packages the build needs. `npm start` turns production mode on itself.

The free plan’s disk is ephemeral. A new deploy can wipe `DATA_DIR` unless you attach persistent storage and point `DATA_DIR` at the mount.

## Where integrations plug in

**Identity (Yoti or Onfido).** The ID step calls `POST /api/me/verification`, implemented in `server/verification.ts`. It does not collect or store a document or a selfie, and the screen says so. Replace that stub so `id_verified` is set only from the provider’s signed webhook, after an age check of 30 to 45. Messaging is allowed without it. Set `require_id_to_message` to `1` in admin settings only after a real provider is connected.

Product notes for Adam are in `docs/`: audit, roadmap (linked to the competitor register), changelog, design system, migrations and compliance questions. The competitor register is `docs/research/competitor-register.md`.

**Payments (Stripe).** `server/billing.ts` exports `billingStatus()` and `startCheckout()`. `startCheckout` always returns disabled. The membership screen records a placeholder flag and does not charge. To go live, create one Checkout Session for the £14.99 monthly price, handle the webhook, and set the member flag only from that webhook. There is one plan. Do not add tiers.

**Video approval.** New recordings are `pending` until an admin approves them. Auto-approve is a toggle in Moderation for testing. There is no file-upload control.

## Before a public launch

- Security review: session cookies, password hashing, authorization on every route, video access, and rate limits.
- A real identity provider, with age checked by that provider.
- Stripe live mode, with the webhook as the only thing that marks a member as paid.
- Online Safety Act duties: risk assessment, reporting, moderation records, and a way to escalate illegal content.
- Store apps if you want Apple and Google listings. This beta is an installable website (a PWA).
- Move SQLite to hosted Postgres if you need more than one instance. Queries are parameterized.
- Remove the sample members.
- Keep `SESSION_SECRET` and the seed passwords out of git and out of the image.
