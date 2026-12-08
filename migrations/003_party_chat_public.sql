-- Lantern Party: a room is either a classic dive or an elimination party.
-- The party's moving parts (lives, who holds the lantern, the hidden fuse)
-- live in one JSON document, swapped together with the phase.
alter table rooms add column if not exists mode text not null default 'classic';
alter table rooms add column if not exists is_public boolean not null default false;
alter table rooms add column if not exists party jsonb;

create index if not exists rooms_public_idx on rooms (created_at) where is_public;

-- The chat of a room, and the lines the room writes itself ("Lina joined").
create table if not exists messages (
  id bigserial primary key,
  room_code text not null references rooms (code) on delete cascade,
  player_id text references players (id) on delete cascade,
  kind text not null default 'chat',
  name text not null default '',
  text text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists messages_room_idx on messages (room_code, id);
