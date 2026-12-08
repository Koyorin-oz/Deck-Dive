-- Open questions are answered by typing, in up to a few tries: a row is the
-- player's latest try, and only counts once it is final.
alter table answers alter column choice drop not null;
alter table answers add column if not exists text text;
alter table answers add column if not exists attempts integer not null default 1;
alter table answers add column if not exists final boolean not null default true;
