create table if not exists rooms (
  code text primary key,
  phase text not null default 'lobby',
  q_index integer not null default -1,
  phase_started_at timestamptz,
  question_count integer not null,
  seconds_per_question integer not null,
  decks jsonb not null,
  questions jsonb not null,
  pool jsonb not null,
  generator text not null,
  next_code text,
  created_at timestamptz not null default now(),
  finished_at timestamptz
);

create table if not exists players (
  id text primary key,
  room_code text not null references rooms (code) on delete cascade,
  token_hash text not null,
  name text not null,
  avatar text not null,
  is_host boolean not null default false,
  joined_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);

create index if not exists players_room_idx on players (room_code, joined_at);
create index if not exists players_token_idx on players (room_code, token_hash);

create table if not exists answers (
  room_code text not null references rooms (code) on delete cascade,
  player_id text not null references players (id) on delete cascade,
  q_index integer not null,
  choice integer not null,
  correct boolean not null,
  points integer not null,
  elapsed_ms integer not null,
  created_at timestamptz not null default now(),
  primary key (player_id, q_index)
);

create index if not exists answers_room_idx on answers (room_code, q_index);

create table if not exists rate_events (
  bucket text not null,
  at timestamptz not null default now()
);

create index if not exists rate_events_idx on rate_events (bucket, at);
