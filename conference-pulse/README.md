# Conference Pulse

Live companion for Campaign Lab’s AI & Campaigning Conference on 16 July 2026.

The application has attendee schedule/panel pages, anonymous comments, manually opened ballots, private feedback, Join Us consent capture, a projector view, all-day results, optional bounded AI summaries, and one organiser dashboard.

## Local setup

1. Create a local or Neon Postgres database.
2. Copy `.env.example` to `.env.local` and fill every required value.
3. Generate the organiser hash with `npm run auth:hash -- "a long passphrase"`.
4. Run `npm run db:migrate`.
5. Run `npm run dev`.

There is intentionally no fake local persistence: local and deployed environments use the same database semantics.

See [docs/RUNBOOK.md](docs/RUNBOOK.md) for the event-day and data-handoff procedures.
