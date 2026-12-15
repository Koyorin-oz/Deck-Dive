-- The owner's dashboard: where each account last connected from. Replaced on
-- every visit and deleted with the account.
alter table users add column if not exists last_ip text;
alter table users add column if not exists last_country text;
alter table users add column if not exists last_city text;
alter table users add column if not exists last_ip_at timestamptz;

create index if not exists users_last_seen_idx on users (last_seen_at desc nulls last);
