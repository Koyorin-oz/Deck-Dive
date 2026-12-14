-- The Daily Dive: one solo room per diver per day, on questions shared by everyone.
-- The diver is a random id kept in the browser, never anything personal.
alter table rooms add column if not exists daily_day integer;
alter table rooms add column if not exists daily_diver text;

create unique index if not exists rooms_daily_diver_idx on rooms (daily_day, daily_diver) where daily_day is not null;
create index if not exists rooms_daily_day_idx on rooms (daily_day) where daily_day is not null;

-- The seven prompts of each day, written once (by the model, or from the bank) and served to everyone.
create table if not exists daily_sets (
  day integer primary key,
  source text not null,
  prompts jsonb not null,
  created_at timestamptz not null default now()
);
