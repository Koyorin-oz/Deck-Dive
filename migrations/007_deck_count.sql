-- PowerPoint files uploaded to open a room, counted against the Free plan's
-- daily uploads. Starter dives, rematches and Daily Dives upload none.
alter table rooms add column if not exists deck_count integer not null default 0;

-- Rooms opened before this column: decks a signed-in host uploaded count,
-- a rematch (the room another one points to) does not.
update rooms r set deck_count = jsonb_array_length(r.decks)
 where r.user_id is not null
   and r.daily_day is null
   and r.generator <> 'sample'
   and not exists (select 1 from rooms p where p.next_code = r.code);
