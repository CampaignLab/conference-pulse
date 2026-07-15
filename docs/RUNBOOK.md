# Conference Pulse runbook

## Ownership and setup

Campaign Lab should own the Vercel project, Neon database integration, Anthropic account, and the organiser passphrase entry in its password manager. Pin Vercel functions and the Neon database to London. Add every value from `.env.example` as a sensitive environment variable; do not paste secrets into source files or chat transcripts.

Before the first deployment, run `npm run db:migrate` against the intended database. Use a separate Neon branch and Vercel preview environment for rehearsal, then repeat the migration for production.

Use one stable production URL in the attendee QR code. Keep `/screen` and `/admin` off the printed QR.

## Before doors open

1. Visit `/api/health`; require `status: ok`.
2. Sign into `/admin` on the designated organiser phone.
3. Review every panel under **Panel content**. Drafts are hidden from attendees. Panel 4 starts as a draft because its briefing is incomplete.
4. Open `/screen` on the projector and put the browser in full-screen mode. Prevent the projector laptop from sleeping.
5. Open `/` on an iPhone and Android phone. Add a comment, open the ballot from the organiser phone, vote from both attendee phones, close it, and check the result.
6. Submit a test signup and feedback item. Export them, inspect the file, and purge the preview database.

For a production rehearsal, use **Private data → Clear all test activity** after checking the test flow. This preserves the panel programme while closing the live panel and deleting comments, votes, summaries, feedback, and signups.

## Running each panel

1. In `/admin` → **Live room**, choose the panel when it begins. Attendee home pages update within about four seconds.
2. Keep voting closed during the discussion. Comments remain open throughout.
3. Remove an unsuitable projected comment with **Remove**. Deletion is immediate and audited.
4. In the final minute, tap **Open voting**. Attendees can vote once per device; the projector shows the live split.
5. Tap **Close voting** when the chair calls time.
6. At the Close, open `/screen/day` for the all-day board.

If Anthropic is configured, the projector requests a summary when enough new comments exist. If it is unavailable, the previous takes remain visible and all other features continue working.

## Connectivity fallbacks

- Keep a phone hotspot ready for the organiser phone and projector laptop.
- If attendee Wi-Fi fails, chairs should collect a show of hands for the three verdict choices. Do not enter invented digital votes afterward.
- If the database is unavailable, do not tell attendees a comment, vote, signup, or feedback item was logged. The interface displays an honest retry message.
- If a bad deployment is detected, use Vercel’s deployment history to promote the last verified deployment.

## Signup and feedback handoff

1. In `/admin` → **Private data**, download CSV or JSON.
2. Import the file into Campaign Lab’s approved mailing/record system.
3. Verify record counts and spot-check several rows in the destination.
4. Type the confirmation phrase and delete the private data from Conference Pulse.
5. Record who verified the handoff outside this app.

CSV formula prefixes are neutralised on export. Export and deletion audit entries contain counts and action names, not the exported personal data. A secured daily cron also removes signup and feedback records older than 30 days.

## Post-event archive

After the handoff and purge, close the active panel and ballot. Comments, anonymous aggregate votes, and summaries can remain for the conference write-up. Remove the Anthropic key if no more summaries are needed.
