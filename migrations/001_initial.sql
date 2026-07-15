create table if not exists panels (
  id text primary key check (id ~ '^(panel-[1-9]|fireside)$'),
  sort_order integer not null unique,
  tag text not null,
  time_label text not null,
  title text not null,
  chair text not null,
  comment_prompt text not null,
  framing_question text not null,
  speakers jsonb not null default '[]',
  published boolean not null default false,
  updated_at timestamptz not null default now()
);

create table if not exists votes (
  id bigint generated always as identity primary key,
  panel_id text not null references panels(id) on delete cascade,
  choice text not null check (choice in ('hype','work','real')),
  device_hash text not null,
  created_at timestamptz not null default now(),
  unique(panel_id, device_hash)
);

create table if not exists comments (
  id bigint generated always as identity primary key,
  panel_id text not null references panels(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 140),
  created_at timestamptz not null default now()
);

create table if not exists comment_rate_limits (
  device_hash text primary key,
  last_comment_at timestamptz not null default now()
);

create table if not exists feedback (
  id bigint generated always as identity primary key,
  panel_id text not null references panels(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);

create table if not exists summaries (
  panel_id text primary key references panels(id) on delete cascade,
  items jsonb not null,
  at_comment_count integer not null,
  updated_at timestamptz not null default now()
);

create table if not exists summary_locks (
  panel_id text primary key references panels(id) on delete cascade,
  attempted_at timestamptz not null default now()
);

create table if not exists signups (
  id bigint generated always as identity primary key,
  email text not null,
  normalized_email text not null unique,
  interests jsonb not null default '[]',
  org_role text,
  consent_text_version text not null,
  consented_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists event_state (
  singleton boolean primary key default true check (singleton),
  active_panel_id text references panels(id),
  ballot_open boolean not null default false,
  updated_at timestamptz not null default now()
);

insert into event_state (singleton) values (true) on conflict do nothing;

create table if not exists admin_audit (
  id bigint generated always as identity primary key,
  action text not null,
  metadata jsonb not null default '{}',
  created_at timestamptz not null default now()
);

create index if not exists comments_panel_created on comments(panel_id, created_at desc);
create index if not exists votes_panel on votes(panel_id);
create index if not exists feedback_panel on feedback(panel_id, created_at desc);
create index if not exists signups_created on signups(created_at desc);
