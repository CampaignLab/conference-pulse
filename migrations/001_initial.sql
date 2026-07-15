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

-- Canonical conference programme. Draft entries remain hidden from attendees.
insert into panels (
  id, sort_order, tag, time_label, title, chair,
  comment_prompt, framing_question, speakers, published
) values
  (
    'panel-1', 1, 'Panel 1', '10:05 – 10:50',
    'What happened when we ran an AI Persuasion Bot in a real election campaign?',
    'Randi Lawrence (Campaign Lab)',
    'Should candidates make bots of themselves? Is this effective persuasion?',
    'Can an AI move a voter? Do people want to engage with bot versions? Would you trust it in your own campaign?',
    '[{"name":"Gareth Dowling","org":"Candidate"},{"name":"Jana Mills","org":"Small Axe"},{"name":"Lennard Metson","org":"Campaign Lab"}]'::jsonb,
    true
  ),
  (
    'panel-2', 2, 'Panel 2', '10:55 – 11:40',
    'Can AI mimic voters? The role of synthetic personas in campaigns.',
    'Will Stronge (Autonomy)',
    'One word for how synthetic focus groups make you feel',
    'Is it possible to create digital twins of a voter? How useful is this for generating messaging, or predicting positions, and is that right or useful?',
    '[{"name":"Jethro Reeves","org":"Campaign Lab volunteer"},{"name":"Ian Warren","org":"Focus group expert"}]'::jsonb,
    true
  ),
  (
    'panel-4', 3, 'Panel 4', '11:40 – 12:00',
    'TBC — briefing not finalised', 'TBC', 'TBC', 'TBC', '[]'::jsonb, false
  ),
  (
    'panel-3', 4, 'Panel 3', '12:00 – 12:45',
    'AI content: when everyone has infinite content, what cuts through?',
    'Carys Afoko (comms strategist; Level Up co-founder)',
    'One word for AI content you''ve seen recently that you didn''t trust',
    'What actually wins now? Does material audiences suspect is AI-made still earn trust? Where can AI genuinely help in the content pipeline?',
    '[{"name":"Jonathan Tanner","org":"Rootcause"},{"name":"Speaker TBC","org":"TBC"}]'::jsonb,
    true
  ),
  (
    'panel-5', 5, 'Panel 5', '13:30 – 14:15',
    'The Canvass Coach Game & AI Power Mapping', 'Amanda Walters',
    'Would you trust this to train a new canvasser unsupervised?',
    'How useful is the power mapping tool, and how much time can it save?',
    '[{"name":"Bobbi & Peyman","org":"Poteris / Campaign Lab"},{"name":"Amanda & Jack","org":"C6"}]'::jsonb,
    true
  ),
  (
    'panel-6', 6, 'Panel 6', '14:15 – 15:00',
    'Social Listening: Can AI help us understand social media?',
    'Poppy Wood (Reset Tech)',
    'How would you actually use social listening in your own campaign?',
    'What should campaigners actually do with social listening output? How do we turn data into actionable insight, and where are the limits?',
    '[{"name":"John Bryden","org":"Categorum / Campaign Lab"},{"name":"Ned Mendez","org":"411"},{"name":"Randi Lawrence","org":"Campaign Lab"}]'::jsonb,
    true
  ),
  (
    'panel-7', 7, 'Panel 7', '15:00 – 15:45',
    'Can AI Predict Elections?', 'Karin Christiansen (Campaign Lab)',
    'How might AI change polling?',
    'What''s the gap between a model fit on past data and a prediction that survives contact with the next election?',
    '[{"name":"Patrick English","org":"YouGov"},{"name":"Christabel Cooper","org":"Labour Thinks"},{"name":"Dylan Spielman","org":"Red Compass Insights"}]'::jsonb,
    true
  ),
  (
    'fireside', 8, 'Fireside', '16:00 – 16:30',
    'International Fireside: UK vs US — Higher Ground Labs on US AI campaign tech',
    'Randi Lawrence', 'What should the UK use from the US?',
    'What are they doing that we''re not, and what are we doing that they should be?',
    '[{"name":"Leah Beah","org":"Higher Ground Labs"},{"name":"Randi Lawrence","org":"Campaign Lab"}]'::jsonb,
    true
  ),
  (
    'panel-8', 9, 'Panel 8', '16:35 – 17:15',
    'Agents: Working tools or over-hyped?', 'Edward Saperia',
    'One task you''d hand to an agent right now',
    'What''s the smallest agentic workflow you''d actually trust in your org next month?',
    '[{"name":"Hannah O''Rourke","org":"Campaign Lab"},{"name":"Fatima Khalid","org":"Newspeak House"},{"name":"Edward Saperia","org":"Newspeak House"}]'::jsonb,
    true
  ),
  (
    'panel-9', 10, 'Panel 9', '17:20 – 18:00',
    'Anyone Can Build It Now: Superpower or trap?',
    'Hannah O''Rourke (Campaign Lab)', 'What would you vibe code?',
    'When anyone can ship a campaign tool in a weekend, what separates a superpower from a liability, and who''s responsible when it breaks two weeks before polling day?',
    '[{"name":"Noam Herberg","org":"Campaign Lab"},{"name":"Chris Owen","org":"Newspeak House / Campaign Lab"},{"name":"Joshua Carrington","org":"Labour CTO"},{"name":"Peyman Owladi","org":"Poteris"}]'::jsonb,
    true
  )
on conflict (id) do nothing;
