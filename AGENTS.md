# Conference Pulse agent guide

This is a one-event application maintained by campaigners with coding agents. Keep changes boring, explicit, and easy to reverse.

## Architecture

- One Next.js App Router application.
- One Neon Postgres database, accessed only by `src/lib/db.ts`.
- One organiser role, authenticated by a sensitive environment passphrase and signed HttpOnly cookie. Passphrase comparison uses fixed-length SHA-256 digests and `timingSafeEqual`.
- Explicit API route handlers in `src/app/api`; do not introduce a generic catch-all router.
- Browser polling, not WebSockets.
- Anthropic is optional and server-only. An AI failure must never interrupt comments or voting.

## Product invariants

- Never return signup rows or private feedback from a public API.
- Never place `DATABASE_URL`, password material, Anthropic keys, or device-hash secrets in client code.
- Votes are accepted only for the active panel while its ballot is open. The database uniqueness constraint is the authority on duplicate votes.
- Comments remain anonymous. Store the device hash only in `comment_rate_limits`, never in `comments`.
- Draft panels must not appear in public APIs.
- Signup consent text and `CONSENT_VERSION` change together.
- CSV exports must use `csvCell` to neutralise spreadsheet formulas.
- Export and purge actions remain audited without logging personal data.

## Routine commands

```bash
npm install
npm test
npm run lint
npm run build
npm run db:migrate
```

Run tests and a production build after functional changes. Schema changes require a numbered SQL migration; never make dashboard-only database changes.

## Safe modification map

- Event content seed: `migrations/001_initial.sql` (only affects a fresh database; use the organiser UI for the live database).
- Design and responsive behaviour: `src/app/globals.css`.
- Input rules: `src/lib/validation.ts` and its tests.
- Database behaviour and atomicity: `src/lib/db.ts` plus `migrations/`.
- Organiser workflow: `src/app/admin/admin-dashboard.tsx`.
- Deployment and event operations: `docs/RUNBOOK.md`.

Do not add an in-memory database fallback. Missing database configuration should fail honestly.
