# Conference Pulse

Conference Pulse is the live audience companion for Campaign Lab’s **AI & Campaigning Conference**, held on **16 July 2026 at Newspeak House, London**. It is designed for a single-room event of roughly 200 attendees and is operated by campaigners through one organiser dashboard.

Attendees scan a QR code to browse the schedule, add anonymous comments, see short AI-assisted audience takes, vote on each session, send private feedback, and opt in to Campaign Lab updates. A separate projector view shows the room’s live pulse and the closing all-day verdict board.

## What it includes

- Mobile-first schedule and published panel pages.
- Anonymous 140-character comment cloud with ten-second device throttling.
- Manually opened three-choice verdict ballot with one vote per device and panel.
- Live projector view with comments, summaries, vote split, and total.
- All-day results board for the conference close.
- Optional server-side Anthropic summaries, bounded to 2–4 short takes.
- Private panel feedback visible only to the organiser.
- Consent-based Join Us form with aggregate public signup count.
- One passphrase-protected organiser dashboard for live state, moderation, panel publishing, exports, and deletion.
- Automatic 30-day removal of signup and feedback records.

## Routes

| Route | Purpose |
| --- | --- |
| `/` | Attendee schedule and live-panel banner |
| `/panel/[id]` | Comments, live takes, voting, and private feedback |
| `/join` | Campaign Lab consent and interest signup |
| `/screen` | Projector view for the current panel |
| `/screen/day` | Full-day verdict board |
| `/admin` | Unified organiser dashboard |
| `/api/health` | Application and database readiness |

The compatibility routes `/admin/live`, `/admin/content`, and `/admin/export` open the corresponding dashboard section.

## Architecture

The system is intentionally small and conventional:

- One Next.js App Router application on Vercel.
- One Neon Postgres database accessed only from server routes.
- Direct, parameterised SQL in `src/lib/db.ts`; no browser database credentials or ORM.
- Browser polling every 2–4 seconds; no WebSocket service.
- One sensitive organiser passphrase with constant-time verification and a signed, expiring HttpOnly session cookie.
- One optional server-only Anthropic integration. AI failure retains the previous summary and never blocks comments or voting.
- Committed SQL migration and deterministic panel seed data.

See [AGENTS.md](AGENTS.md) for architectural invariants and safe modification guidance.

## Privacy and integrity

Signup email and private feedback are never returned by public APIs. Join Us stores the exact consent-text version and timestamp. CSV exports neutralise spreadsheet formulas, while exports and purges are audited without copying personal data into the audit log.

Votes are accepted only while the selected live panel’s ballot is open. Postgres atomically enforces one vote per `(panel_id, device_hash)`. Comments remain anonymous: their rows contain no device identifier, and the separate rate-limit hash is an HMAC rather than the browser’s random device ID.

This is proportionate event integrity, not identity verification. Clearing browser storage produces a new device identity.

## Local setup

Requirements: Node.js 20+ and a Postgres database.

```bash
npm install
cp .env.example .env.local
npm run db:migrate
npm run dev
```

Put the chosen event passphrase directly in `ORGANIZER_PASSPHRASE`. Fill the other required values described in `.env.example`. Store all secrets as sensitive Vercel environment variables. `ANTHROPIC_API_KEY` is optional; without it, all non-AI features continue to work.

There is intentionally no in-memory database fallback. Development and production use the same persistence semantics, and missing database configuration fails honestly.

## Deploying with Vercel and Neon

1. Import this repository into the Campaign Lab Vercel account. The project root is the repository root; no Root Directory override is needed.
2. Add the Neon Marketplace integration and create a Postgres database in the London region.
3. Add all required values from `.env.example` as sensitive Vercel environment variables.
4. Run `npm run db:migrate` with the production `DATABASE_URL`, or paste `migrations/001_initial.sql` into Neon’s SQL Editor, to create the schema and seed panels.
5. Deploy a preview, complete the rehearsal in [docs/RUNBOOK.md](docs/RUNBOOK.md), then promote the verified deployment.

Vercel functions are pinned to `lhr1` in `vercel.json`. The same file configures the secured daily retention cron.

## Content status

Panel content comes from the conference speaker briefings. Panel 4 is deliberately seeded as an unpublished draft because its briefing was incomplete. Panel 3’s second speaker is also marked TBC. An organiser can update and publish these through `/admin` without redeploying.

The original approved visual prototype and full source briefing remain in [`conference-pulse.html`](conference-pulse.html) and [`conference-pulse-technical-brief.md`](conference-pulse-technical-brief.md).

## Verification

```bash
npm test
npm run lint
npm run build
```

The repository includes unit coverage for validation, consent versioning, summary parsing, password/session helpers, device hashing, and CSV injection protection. Database concurrency, real AI calls, mobile browsers, projector resolution, and venue Wi-Fi should be verified against the deployed preview before the event.

For event-day operation, fallbacks, export, verified handoff, and deletion, follow [docs/RUNBOOK.md](docs/RUNBOOK.md).
