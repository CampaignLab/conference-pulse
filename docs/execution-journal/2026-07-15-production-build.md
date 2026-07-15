## 2026-07-15T00:00:00Z - Simplified production build

### Goal

Replace the unsafe HTML artifact with a deployable conference application that campaigners can operate and coding agents can maintain.

### Changes

Built a single Next.js application with public attendee, panel, projector, all-day board, Join Us, and organiser routes. Added direct Postgres persistence, deterministic schema and seed data, atomic voting and comment throttling, optional bounded Anthropic summarisation, consent capture, protected exports, deletion, retention, audit events, documentation, and tests. The application is at the repository root so Vercel needs no Root Directory override; test, lint, and TypeScript discovery are explicitly scoped to project sources for deterministic agent workflows. A settings-cog entry now exposes the organiser dashboard, whose guarded reset action clears rehearsal activity while preserving panel content; tablet and desktop windows render at 150% scale while phone layouts retain their tested size.

### Decisions

The architecture was deliberately reduced to one application, one database, one organiser passphrase, explicit route handlers, and browser polling. Routine tasks live in one organiser dashboard. Panel 4 is seeded as an unpublished draft. Database configuration fails honestly rather than switching to incompatible in-memory behaviour. To make Vercel setup maintainable by the campaign team, the organiser passphrase is stored directly as the sensitive `ORGANIZER_PASSPHRASE` environment value and compared through fixed-length SHA-256 digests with `timingSafeEqual`.

### Tradeoffs

No WebSockets, ORM, queue, separate backend, or multi-role permission model were added. Login-specific edge rate limiting is left to Vercel WAF configuration rather than adding another persistence subsystem. The content editor accepts speaker data as documented JSON to keep the one-off admin UI small. Direct passphrase configuration trades protection against environment-variable disclosure for substantially simpler one-time setup; Vercel access must therefore remain restricted and the passphrase should not be reused elsewhere.

### Risks

The Neon and Vercel resources, sensitive environment variables, production migration, WAF rule, venue Wi-Fi rehearsal, and final Panel 4/Panel 3 content require owner action. The application cannot validate real database concurrency or Anthropic behaviour without those services. A user can clear local storage and receive a new device identity; this is proportionate for the friendly-room vote.

### Verification

Static validation, summary parsing, consent, password/session helpers, device hashing, and CSV injection protection have automated coverage. Eight unit tests pass, ESLint passes with no warnings, and the Next.js production build passes. A live Neon database, Anthropic call, concurrency load test, and browser/venue rehearsal were not available in this workspace. `npm audit --omit=dev` reports the two moderate PostCSS advisories inherited through Next.js; npm offers only a breaking forced downgrade, so no unsafe automated fix was applied.

### Demo Impact

The organiser can run the full lifecycle from a phone while the projector updates independently. AI failure retains previous takes and does not block core participation.

### Customer-Facing Context

Personal signup and feedback rows are server-only, exports and purges are audited without copying personal data into audit records, and a 30-day deletion cron provides a backstop after verified handoff.

### Next Recommended Step

Provision the Campaign Lab-owned Neon/Vercel resources, apply the migration in preview, configure secrets and WAF, and run the full venue rehearsal in the runbook.
