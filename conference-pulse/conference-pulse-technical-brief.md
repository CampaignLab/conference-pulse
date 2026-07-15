# Conference Pulse — Technical Briefing for Claude Code

**Project:** Live conference companion app for Campaign Lab's AI & Campaigning Conference
**Event:** 16 July 2026, Newspeak House, London · ~200 attendees · single room, single track, nine panels
**Owner:** Hannah O'Rourke, Campaign Lab (campaignlab.uk)
**Status:** A working prototype exists as a Claude.ai HTML artifact. This brief covers everything needed to rebuild it as a properly deployed app. The prototype's UX and visual design are approved — replicate them, don't redesign.

---

## 1. What this app is

A mobile-first web app attendees open via QR code, plus a projected "Big Screen" view at the front of the room. It does five things:

1. **Schedule browser** — the day's nine panels; tap one to open its page.
2. **Per-panel comment cloud** — each panel has its own prompt (real content in §6). Attendees submit short anonymous comments any time; they stream onto the Big Screen live.
3. **AI-summarised "takes"** — an LLM periodically condenses the comment stream into 2–4 short takes, shown on both the panel page and Big Screen. Chairs read these out before the closing vote.
4. **Hype/Real vote** — each panel closes with a 30-second room vote, three options (exact labels in §5). Results render as a stacked bar on the Big Screen; the running all-day tally is read out at the Close (Panel 9).
5. **Join Us opt-in** — email + interests + org/role capture. **This is personal data and is the single biggest reason for the proper deploy — see §8 (GDPR) before building anything else.**

Plus a per-panel private feedback box (goes to organisers only, never displayed publicly).

### Why we're deploying instead of using the artifact
The artifact prototype stores everything in Claude's shared artifact key-value storage, which has no access control beyond possessing the link — any attendee could read the raw signup list from dev tools. No consent trail, no retention policy, no clean export. Fine for anonymous comments/votes; not acceptable for email capture by a GDPR-conscious org.

---

## 2. Architecture recommendation

Keep it boring and small. This runs hard for one day and then goes into read-only archive mode.

- **Frontend:** single-page app. React or plain HTML/JS both fine — the prototype is vanilla JS and ports easily. Static hosting (Vercel/Netlify/Cloudflare Pages).
- **Backend:** minimal API + Postgres (Supabase is the obvious fit: hosted Postgres, row-level security, EU region available — choose an EU/UK region for data residency). Alternatively a tiny Node/Hono API on the same host.
- **Realtime:** the prototype polls every 3.5s per client and that was acceptable. With ~200 clients, either keep polling (cheap, robust on flaky venue wifi) or use Supabase Realtime/websockets for the Big Screen only and let phones poll. Polling is the safer bet for conference wifi; do not build anything that breaks when a socket drops.
- **LLM summarisation:** server-side endpoint calling the Anthropic API (`claude-sonnet-4-6` or newer, the API key lives server-side, never in the client). Only the server calls it — in the prototype only the Big Screen device triggered summarisation, which kept call volume tiny. Keep that pattern: summarise on a server cron/interval (or trigger from the Big Screen client hitting a server endpoint), not from 200 phones.
- **Auth:** none for attendees. One shared admin secret (env var) gating: setting the live panel, the organiser feedback view, and the data export.

### Load expectations
~200 concurrent devices, one room. Peak write bursts when a chair says "get your votes in" — maybe 150 writes in 30 seconds. Trivial for Postgres. The venue wifi is the real constraint (Panel 5's brief already requires a load test for ~100 simultaneous sessions for a different tool — piggyback on that test).

---

## 3. Data model

```sql
-- Panels are static config, but keep in DB so Panel 4 / TBC speakers can be
-- fixed without a redeploy.
create table panels (
  id            text primary key,        -- 'panel-1' ... 'panel-9', 'fireside'
  sort_order    int not null,
  tag           text not null,           -- 'Panel 1', 'Fireside'
  time_label    text not null,           -- '10:05 – 10:50'
  title         text not null,
  chair         text not null,
  comment_prompt text not null,
  framing_question text not null,
  speakers      jsonb not null default '[]'  -- [{name, org}]
);

create table comments (
  id          bigint generated always as identity primary key,
  panel_id    text not null references panels(id),
  body        text not null check (char_length(body) <= 140),
  created_at  timestamptz not null default now()
);

create table votes (
  id          bigint generated always as identity primary key,
  panel_id    text not null references panels(id),
  choice      text not null check (choice in ('hype','work','real')),
  device_hash text,                      -- soft dedupe, see §7
  created_at  timestamptz not null default now()
);

create table feedback (
  id          bigint generated always as identity primary key,
  panel_id    text not null references panels(id),
  body        text not null,
  created_at  timestamptz not null default now()
);

create table summaries (
  panel_id    text primary key references panels(id),
  items       jsonb not null,            -- ["take one", "take two", ...]
  at_comment_count int not null,         -- comment count when generated (staleness check)
  updated_at  timestamptz not null default now()
);

create table signups (                    -- PERSONAL DATA — see §8
  id          bigint generated always as identity primary key,
  email       text not null,
  interests   jsonb not null default '[]',
  org_role    text,
  consent_text_version text not null,    -- which privacy wording they saw
  created_at  timestamptz not null default now()
);

create table app_state (
  key   text primary key,               -- 'active_panel_id'
  value text
);
```

Row-level security: public role can `insert` into comments/votes/feedback/signups and `select` from panels/comments/votes/summaries/app_state. **`signups` and `feedback` must NOT be publicly selectable** — read access only via the admin-authenticated path. This is the exact hole the artifact prototype had; closing it is the point of the deploy.

---

## 4. Views / routes

| Route | Who | Contents |
|---|---|---|
| `/` (Home) | Attendees | Header (event name, date, venue), "Live now" banner when a panel is active (tappable), full schedule list. |
| `/panel/:id` | Attendees | Time + tag, title, speaker chips, chair line, framing question callout, comment cloud card (prompt + input + AI takes), verdict card (3 vote buttons → results bars after voting), private feedback card. |
| `/screen` | Projector | Panel selector + "Set live panel" (admin-gated), giant panel title, two columns: comment stream (newest first, capped ~40 visible) and live takes, full-width stacked vote bar with legend + total, collapsed organiser feedback list (admin-gated). |
| `/join` | Attendees | Email field, interest chips (multi-select), org/role field, consent text + link to privacy notice, submit. Signup count display. |
| `/admin/export` | Organisers | Admin-gated. CSV/JSON export of signups and feedback; delete-all button for post-event cleanup. **New — didn't exist in prototype.** |

Navigation in the prototype is a three-pill top nav (Home / Big Screen / Join Us); keep it, but consider hiding the Big Screen pill on mobile or gating it — attendees don't need it and the admin controls live there.

### Big Screen behaviours
- Setting the live panel updates `app_state.active_panel_id`; all clients pick it up within one poll cycle and the Home view shows the "Live now" banner.
- Comment stream: newest first, pop-in animation on new items.
- Summariser status line under the takes ("Summarising…" / "Updated 14:32:07").
- Vote bar: three segments (colors in §5) with widths proportional to vote share; equal thirds when zero votes. Total count below.
- **Panel 9 addition (nice-to-have):** an "all-day board" view showing every panel's final vote split in one screen — Hannah reads the full day's board at the Close. The prototype doesn't have this; the data supports it trivially.

---

## 5. Vote mechanic

Three options, exact labels and emoji (approved copy):

| key | Label | Emoji | Color |
|---|---|---|---|
| `hype` | Just Hype | 😅 | `--rosette` (#C8353D) |
| `work` | Could be useful, with work | 🔧 | `--amber` (#E0A93E) |
| `real` | Already useful & real | ✅ | `--lime` (#A8C93A) |

Short forms used in the Big Screen legend: "Just Hype" / "Could Be, With Work" / "Real & Useful".

Rules:
- One vote per device per panel (see §7 for enforcement level).
- Attendee sees the live results bars only *after* voting on that panel.
- Big Screen always shows live results.
- Votes are per-panel and independent; nothing carries between panels except the end-of-day board.

---

## 6. Panel content (real, from speaker briefings — source of truth)

Seed the `panels` table with exactly this. Times are BST. **Panel 4 is a known gap** — its briefing doc wasn't in the shared folder; it's seeded as TBC and edited via DB, not redeploy.

```json
[
  {
    "id": "panel-1", "tag": "Panel 1", "time_label": "10:05 – 10:50",
    "title": "What happened when we ran an AI Persuasion Bot in a real election campaign?",
    "speakers": [
      {"name": "Gareth Dowling", "org": "Candidate"},
      {"name": "Jana Mills", "org": "Small Axe"},
      {"name": "Lennard Metson", "org": "Campaign Lab"}
    ],
    "chair": "Randi Lawrence (Campaign Lab)",
    "comment_prompt": "Should candidates make bots of themselves? Is this effective persuasion?",
    "framing_question": "Can an AI move a voter? Do people want to engage with bot versions? Would you trust it in your own campaign?"
  },
  {
    "id": "panel-2", "tag": "Panel 2", "time_label": "10:55 – 11:40",
    "title": "Can AI mimic voters? The role of synthetic personas in campaigns.",
    "speakers": [
      {"name": "Jethro Reeves", "org": "Campaign Lab volunteer"},
      {"name": "Ian Warren", "org": "Focus group expert"}
    ],
    "chair": "Will Stronge (Autonomy)",
    "comment_prompt": "One word for how synthetic focus groups make you feel",
    "framing_question": "Is it possible to create digital twins of a voter? How useful is this for generating messaging, or predicting positions, and is that right or useful?"
  },
  {
    "id": "panel-4", "tag": "Panel 4", "time_label": "11:40 – 12:00",
    "title": "TBC — briefing not finalised",
    "speakers": [],
    "chair": "TBC",
    "comment_prompt": "TBC",
    "framing_question": "TBC"
  },
  {
    "id": "panel-3", "tag": "Panel 3", "time_label": "12:00 – 12:45",
    "title": "AI content: when everyone has infinite content, what cuts through?",
    "speakers": [
      {"name": "Jonathan Tanner", "org": "Rootcause"},
      {"name": "Speaker TBC", "org": "TBC"}
    ],
    "chair": "Carys Afoko (comms strategist; Level Up co-founder)",
    "comment_prompt": "One word for AI content you've seen recently that you didn't trust",
    "framing_question": "What actually wins now? Does material audiences suspect is AI-made still earn trust? Where can AI genuinely help in the content pipeline?"
  },
  {
    "id": "panel-5", "tag": "Panel 5", "time_label": "13:30 – 14:15",
    "title": "The Canvass Coach Game & AI Power Mapping",
    "speakers": [
      {"name": "Bobbi & Peyman", "org": "Poteris / Campaign Lab"},
      {"name": "Amanda & Jack", "org": "C6"}
    ],
    "chair": "Amanda Walters",
    "comment_prompt": "Would you trust this to train a new canvasser unsupervised?",
    "framing_question": "How useful is the power mapping tool, and how much time can it save?"
  },
  {
    "id": "panel-6", "tag": "Panel 6", "time_label": "14:15 – 15:00",
    "title": "Social Listening: Can AI help us understand social media?",
    "speakers": [
      {"name": "John Bryden", "org": "Categorum / Campaign Lab"},
      {"name": "Ned Mendez", "org": "411"},
      {"name": "Randi Lawrence", "org": "Campaign Lab"}
    ],
    "chair": "Poppy Wood (Reset Tech)",
    "comment_prompt": "How would you actually use social listening in your own campaign?",
    "framing_question": "What should campaigners actually do with social listening output? How do we turn data into actionable insight, and where are the limits?"
  },
  {
    "id": "panel-7", "tag": "Panel 7", "time_label": "15:00 – 15:45",
    "title": "Can AI Predict Elections?",
    "speakers": [
      {"name": "Patrick English", "org": "YouGov"},
      {"name": "Christabel Cooper", "org": "Labour Thinks"},
      {"name": "Dylan Spielman", "org": "Red Compass Insights"}
    ],
    "chair": "Karin Christiansen (Campaign Lab)",
    "comment_prompt": "How might AI change polling?",
    "framing_question": "What's the gap between a model fit on past data and a prediction that survives contact with the next election?"
  },
  {
    "id": "fireside", "tag": "Fireside", "time_label": "16:00 – 16:30",
    "title": "International Fireside: UK vs US — Higher Ground Labs on US AI campaign tech",
    "speakers": [
      {"name": "Leah Beah", "org": "Higher Ground Labs"},
      {"name": "Randi Lawrence", "org": "Campaign Lab"}
    ],
    "chair": "Randi Lawrence",
    "comment_prompt": "What should the UK use from the US?",
    "framing_question": "What are they doing that we're not, and what are we doing that they should be?"
  },
  {
    "id": "panel-8", "tag": "Panel 8", "time_label": "16:35 – 17:15",
    "title": "Agents: Working tools or over-hyped?",
    "speakers": [
      {"name": "Hannah O'Rourke", "org": "Campaign Lab"},
      {"name": "Fatima Khalid", "org": "Newspeak House"},
      {"name": "Edward Saperia", "org": "Newspeak House"}
    ],
    "chair": "Edward Saperia",
    "comment_prompt": "One task you'd hand to an agent right now",
    "framing_question": "What's the smallest agentic workflow you'd actually trust in your org next month?"
  },
  {
    "id": "panel-9", "tag": "Panel 9", "time_label": "17:20 – 18:00",
    "title": "Anyone Can Build It Now: Superpower or trap?",
    "speakers": [
      {"name": "Noam Herberg", "org": "Campaign Lab"},
      {"name": "Chris Owen", "org": "Newspeak House / Campaign Lab"},
      {"name": "Joshua Carrington", "org": "Labour CTO"},
      {"name": "Peyman Owladi", "org": "Poteris"}
    ],
    "chair": "Hannah O'Rourke (Campaign Lab)",
    "comment_prompt": "What would you vibe code?",
    "framing_question": "When anyone can ship a campaign tool in a weekend, what separates a superpower from a liability, and who's responsible when it breaks two weeks before polling day?"
  }
]
```

Notes from the briefing docs that affect the app:
- The comment cloud is **ambient**: launched once at the Opening Plenary, runs quietly under every panel all day. Chairs surface highlights just before the Hype/Real vote — this is why the AI takes exist.
- The vote happens in the **final 60 seconds** of each panel; chairs prompt it. Expect the write burst then.
- Panel 5 runs its own separate Canvass Coach game with its own QR/leaderboard — **out of scope for this app**, but it means the wifi is already being load-tested for ~100 sessions.
- Panel 9 / the Close ends with Hannah reading the **full day's board** — build the all-day results view.
- The Fireside has no Hype/Real vote listed in its briefing (its "day works" section omits the vote board). Keep the vote available anyway for consistency unless Hannah says otherwise; harmless either way.

Join Us interest options (approved): `Volunteering with Campaign Lab`, `Funding & partnerships`, `Using our tools`, `Speaking next time`, `Just here for the AI`.

---

## 7. Vote/comment integrity

Proportionate, not bulletproof — this is a friendly room, not an election:
- **Votes:** set a random UUID in localStorage on first visit; send its hash as `device_hash` with votes. Reject duplicate (panel_id, device_hash) server-side. A determined person can clear storage and revote; accept this.
- **Comments:** 140-char limit, rate-limit per device (e.g. max 1 per 10s), server-side HTML escaping on render (the prototype escapes on render; keep that). No profanity filter needed, but the organiser can benefit from a hidden per-comment delete on the Big Screen (tap-and-hold or admin mode) in case something projected needs pulling. **New — didn't exist in prototype.**
- All inserts server-validated: choice ∈ {hype, work, real}, panel_id exists, body length caps.

---

## 8. GDPR / privacy — read before building

Campaign Lab is UK-based and GDPR-conscious; this section is not optional polish.

1. **Signups are personal data.** Store them in the access-controlled `signups` table only. Never render another attendee's signup data client-side. The public signup counter is fine (aggregate only).
2. **Consent at point of capture.** The Join Us form needs one short line of what they're signing up for (e.g. "We'll email you the round-up from today and occasional Campaign Lab news. Unsubscribe any time.") plus a link to Campaign Lab's privacy notice. Store `consent_text_version` per row so there's a record of what wording they agreed to.
3. **Data minimisation:** email is the only required field; interests and org/role optional.
4. **Retention:** plan is to export signups into Campaign Lab's proper mailing system shortly after the event and delete them from this app's DB. The `/admin/export` route with a delete-all action exists for exactly this. Comments/votes/feedback are anonymous and can be kept for the write-up.
5. **Comments are anonymous by design** — no user identifiers stored with them. Keep it that way; don't be tempted to log IPs against comment rows.
6. **Feedback** is free text and someone may put their name in it; treat the feedback table like signups (not publicly readable, exported + wiped post-event).
7. **Hosting region:** pick UK/EU region for the database.
8. **LLM summarisation:** comments are anonymous short strings; sending them to the Anthropic API for summarisation is low-risk, but note it in the privacy notice line if Campaign Lab's policy requires disclosing processor use.

---

## 9. AI summarisation

Server-side endpoint, roughly:

- **Trigger:** every ~30–60s while a panel is live (server interval keyed off `active_panel_id`), OR when the Big Screen client pings a `/api/summarise` endpoint. Skip if fewer than 3 comments, or fewer than 2 new comments since last summary (`at_comment_count` staleness check), or last call < 15s ago.
- **Model:** `claude-sonnet-4-6` (or current Sonnet). Max tokens 1000.
- **Prompt (working well in prototype, reuse):**

```
You are summarising live audience comments from a UK political campaigning conference panel.

Panel: {title}
Comment prompt shown to the audience: "{comment_prompt}"
Framing question for the panel discussion: "{framing_question}"

Raw audience comments (newest last), one per line:
{last 80 comments}

Return ONLY a JSON array of 2-4 short strings (each under 15 words), each
capturing a distinct recurring take, tension, or notable outlier in the
comments. No preamble, no markdown fences, just the JSON array.
```

- **Parsing:** strip ```json fences defensively, JSON.parse, validate it's an array of strings, write to `summaries`. On any failure, keep the previous summary (never blank the screen because one call failed).
- **Cost:** ~9 panels × ~40 calls each worst case = a few hundred small Sonnet calls. Negligible.

---

## 10. Design system (approved — replicate exactly)

The visual language is "election night results board": campaign-poster typography, rosette red, dark navy room. Do not soften it into a generic SaaS look.

### Design tokens

```css
:root {
  /* Palette */
  --ink:      #1B2340;  /* page background — deep navy */
  --ink-soft: #2B3358;  /* raised rows/chips on navy */
  --cream:    #F2EFE6;  /* primary text on navy; card-input backgrounds */
  --rosette:  #C8353D;  /* Labour-rosette red: live states, primary accents, 'Just Hype' */
  --amber:    #E0A93E;  /* 'Could be useful, with work'; takes accent border */
  --lime:     #A8C93A;  /* 'Already useful & real'; eyebrows, times, selected chips */
  --slate:    #8890A0;  /* muted/secondary text */
  --card:     #FFFFFF;  /* white content cards on the navy page */
}
```

### Typography (Google Fonts)

| Role | Face | Usage |
|---|---|---|
| Display | **Anton** (400 only) | Panel titles, big screen headline, prompts. Always `text-transform: uppercase` for titles (prompts sentence-case), `line-height` ~1.02–1.05, tight. |
| Body/UI | **Inter** (400–700) | Everything else. Buttons 600–700. |
| Data/labels | **JetBrains Mono** (500, 700) | Eyebrows, times, section labels, status lines, counts. Labels get `text-transform: uppercase; letter-spacing: .08–.15em; font-size: 10–12px`. |

```css
@import url('https://fonts.googleapis.com/css2?family=Anton&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@500;700&display=swap');
```

### Component patterns

- **Page:** navy (`--ink`) background throughout; content max-widths 460px (forms), 560–640px (lists/panel pages), 1000px (big screen columns). Generous 14px side padding on mobile.
- **Top nav:** centered pill buttons; 11.5px uppercase Inter 600, 1.5px border `rgba(242,239,230,0.22)`, transparent; active pill = solid `--rosette`.
- **Eyebrow labels:** JetBrains Mono, 11px, `letter-spacing:.15em`, uppercase, `--lime`.
- **Schedule rows:** `--ink-soft` background, 12px radius, mono lime time column (min-width 78px), bold 14px title, 11px slate tag line. Hover border `rgba(214,232,90,0.4)`; live panel gets a `--rosette` border and "· LIVE NOW" in the tag.
- **Live banner:** solid `--rosette` block, 12px radius, mono "● LIVE NOW" tag over an Anton title. Tappable → opens the live panel.
- **White cards:** `--card` background, `--ink` text, 16px radius, 20px padding, 18px vertical rhythm between cards. All attendee interaction (comment, vote, feedback, join form) happens inside white cards; page chrome stays navy.
- **Framing question callout:** on navy, `rgba(242,239,230,0.06)` background, 3px left border `--lime`, 13px/1.5 text.
- **Speaker chips:** `--ink-soft` pills, bold name + slate org.
- **Inputs:** cream background (`--cream`), `1.5px solid #ddd8ca` border, 10px radius, 12px padding; focus = 2px `--rosette` outline.
- **Primary button:** solid `--ink`, cream text, 700 weight, 10px radius. Ghost variant: transparent, 1.5px ink border.
- **Vote buttons:** full-width stacked, cream background, `2.5px solid --ink` border, 12px radius, emoji at 20px + 14.5px 700 label, left-aligned. Hover fills: hype→rosette (cream text), work→amber, real→lime. `:active { transform: scale(.98) }`.
- **Result bars:** 150px label column, rounded 14px-tall track in `#eee9db`, fill in the option color, mono % on the right, `width .5s ease` transition.
- **Big screen vote bar ("swingometer"):** single 28px full-width track, three flex segments in option colors, `1.5px` cream-alpha border, widths animate `.5s ease`; equal thirds at zero votes. Mono legend with 9px color dots; mono total count centered below.
- **Comment cards (big screen):** cream chips, 8px radius, 12.5px text, hard offset shadow `1.5px 2px 0 rgba(200,53,61,0.35)` — this shadow is part of the look, keep it. Pop-in animation:

```css
@keyframes cpPop { from { transform: scale(.85); opacity: 0; } to { transform: scale(1); opacity: 1; } }
```

- **AI takes:** cream background rows, 3px left border `--amber`, 13px/1.4, 7px gaps. Empty state: slate italic 12px.
- **Interest chips (Join):** transparent pills with cream-alpha border; selected = solid `--lime`, ink text, 700.
- **Status/count lines:** JetBrains Mono 10.5–11px slate.

### Quality floor
Responsive down to ~360px, visible keyboard focus everywhere, `prefers-reduced-motion` disables the pop/width animations, semantic buttons (no divs-as-buttons), Enter submits the comment input.

---

## 11. Copy (approved strings)

- App title: **AI & Campaigning** · eyebrow: `16 July 2026 · Newspeak House, London`
- Home subtitle: "Tap a panel to add your comment, see live takes, and vote."
- Comment hint: "Anonymous. Shows up on the big screen live."
- Comment placeholder: "Type your comment…"
- Vote card label "Verdict", prompt "How does this one land?"
- Post-vote: "Thanks — logged!" / repeat attempt: "You've already voted on this panel."
- Feedback card: label "Feedback for this panel", hint "Optional — goes to the organisers, not shown publicly.", success "Sent — thank you."
- Join Us: eyebrow "Stay in the loop", subtitle "Get the round-up from today and hear about what Campaign Lab does next.", success "You're in — thank you!", counter "{n} people have joined so far".
- Big screen eyebrow: "AI & Campaigning · Live Pulse"; idle title "Waiting for panel…"; takes label "Live takes"; summariser statuses "Summarising…" / "Updated {time}".
- Empty states: cloud "Waiting for the room to add comments…" / takes "Not enough comments yet." / panel-page takes "Live takes will appear here once comments come in."

Plus new copy needed (not in prototype): the Join Us consent line + privacy notice link (draft in §8.2, confirm wording with Hannah), and admin export page strings.

---

## 12. Build order suggestion

1. Schema + seed panels (§3, §6). RLS policies locking signups/feedback.
2. API: comments/votes/feedback/signups inserts with validation; reads; app_state; admin auth middleware.
3. Frontend Home + panel pages against the API (port prototype markup/CSS — it's clean vanilla and the tokens above are complete).
4. Big Screen view incl. set-live-panel and the vote bar.
5. Summarisation endpoint + interval.
6. Join Us + consent line.
7. `/admin/export` (CSV + JSON, delete-all with confirm).
8. All-day results board for the Close.
9. Comment-delete for organisers.
10. Load sanity check (~200 simulated pollers), then a live test with the team before 16 July.

## 13. Open items for Hannah

- Panel 4 content (title, speakers, chair, prompts) — seeded as TBC.
- Panel 3 second speaker — currently "Speaker TBC".
- Confirm the Join Us consent wording + privacy notice URL.
- Whether the Fireside gets a Hype/Real vote (briefing omits it).
- Final QR code target URL once deployed (generate one QR for attendees → Home; the /screen URL stays off the QR).
- Who holds the admin secret on the day (suggest: Hannah, Randi, Noam).
