-- Every wrong try at a typed question, oldest first, so the revision sheet can
-- say why each one was wrong. A wrong pick stays in `choice`.
alter table answers add column if not exists misses text[] not null default '{}';

-- "Why was I wrong?": one explanation per question, wrong answer and language,
-- shared by every diver who gives that answer. Only model-written ones are kept;
-- the fallback text costs nothing to write again.
create table if not exists explanations (
  key text primary key,
  lang text not null,
  prompt text not null,
  attempt text not null,
  text text not null,
  -- The model thinks the answer may be right after all: for the owner to check.
  might_be_right boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists explanations_flagged_idx on explanations (created_at) where might_be_right;
