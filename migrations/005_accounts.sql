-- Accounts: an email address, a Google login, or both, plus the plan.
create table if not exists users (
  id text primary key,
  email text not null unique,
  name text not null default '',
  plan text not null default 'free',
  -- Pro stays active until this moment; Stripe moves it forward on every paid month.
  pro_until timestamptz,
  stripe_customer text unique,
  stripe_subscription text,
  created_at timestamptz not null default now()
);

create table if not exists oauth_accounts (
  provider text not null,
  subject text not null,
  user_id text not null references users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (provider, subject)
);

-- Only hashes are stored: a leaked table gives no one a way in.
create table if not exists sessions (
  token_hash text primary key,
  user_id text not null references users (id) on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index if not exists sessions_user_idx on sessions (user_id);

create table if not exists login_tokens (
  token_hash text primary key,
  email text not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

-- Who opened a room, to count the dives of the day against the plan.
alter table rooms add column if not exists user_id text references users (id) on delete set null;
create index if not exists rooms_user_idx on rooms (user_id, created_at) where user_id is not null;
-- A signed-in diver gets one Daily Dive a day, whatever the device.
create unique index if not exists rooms_daily_user_idx on rooms (daily_day, user_id)
  where daily_day is not null and user_id is not null;
