-- Friends: a public code to be found by, presence, friendships and direct messages.
alter table users add column if not exists friend_code text;
alter table users add column if not exists avatar text not null default 'jelly';
alter table users add column if not exists last_seen_at timestamptz;

-- Eight characters with no 0/O or 1/I to mix up, the same alphabet as the app.
-- The subquery refers to the row so each user draws their own code.
update users set friend_code = (
  select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + floor(random() * 32)::int, 1), '')
    from generate_series(1, 8)
   where users.id is not null
) where friend_code is null;

create unique index if not exists users_friend_code_idx on users (friend_code);

-- One row per pair, the lower id first. A request is pending until the other
-- accepts; a block hides each from the other until its author lifts it.
create table if not exists friendships (
  user_low text not null references users (id) on delete cascade,
  user_high text not null references users (id) on delete cascade,
  status text not null check (status in ('pending', 'accepted', 'blocked')),
  requested_by text not null references users (id) on delete cascade,
  blocked_by text references users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_low, user_high),
  check (user_low < user_high)
);
create index if not exists friendships_high_idx on friendships (user_high);

-- Messages between two friends. An invite is a message that carries a room code.
create table if not exists direct_messages (
  id bigint generated always as identity primary key,
  sender_id text not null references users (id) on delete cascade,
  recipient_id text not null references users (id) on delete cascade,
  kind text not null default 'text' check (kind in ('text', 'invite')),
  body text not null default '',
  room_code text,
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index if not exists direct_messages_pair_idx
  on direct_messages (least(sender_id, recipient_id), greatest(sender_id, recipient_id), id);
create index if not exists direct_messages_unread_idx on direct_messages (recipient_id, sender_id) where read_at is null;
