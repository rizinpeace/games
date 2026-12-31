-- Shared questions and words for Oliveros Game Night.
-- 1. Replace CHANGE-ME below with your own passcode (8 characters or more).
-- 2. Press Run. Running it again is safe: it keeps your content and sets the new passcode.
do $$
declare passcode text := 'CHANGE-ME';
begin
  if passcode = 'CHANGE' || '-ME' or length(passcode) < 8 then
    raise exception 'Put your own passcode (8 characters or more) in place of CHANGE-ME, then run this again.';
  end if;
  create schema if not exists extensions;
  create extension if not exists pgcrypto with schema extensions;
  create schema if not exists game_private;
  revoke all on schema game_private from public;
  create table if not exists game_private.settings (id int primary key check (id = 1), passcode_hash text not null);
  insert into game_private.settings values (1, extensions.crypt(passcode, extensions.gen_salt('bf', 10)))
    on conflict (id) do update set passcode_hash = excluded.passcode_hash;
end $$;

create table if not exists public.game_content (
  key text primary key check (key in ('quiz', 'phrase', 'henyo', 'doodle', 'act', 'bomb')),
  value jsonb not null,
  updated_at timestamptz not null default clock_timestamp()
);

-- Everyone who opens the site may read. Nobody may write to the table directly.
alter table public.game_content enable row level security;
revoke all on public.game_content from public, anon, authenticated;
grant select on public.game_content to anon, authenticated;
drop policy if exists "Everyone can read game content" on public.game_content;
create policy "Everyone can read game content" on public.game_content for select to anon, authenticated using (true);

-- The only way to change content. It checks the passcode first.
-- p_seen is the version the editor started from, so two people cannot overwrite each other by accident.
create or replace function public.save_game_content(p_passcode text, p_key text, p_value jsonb, p_seen timestamptz default null, p_force boolean default false)
returns timestamptz language plpgsql security definer set search_path = '' as $$
declare stored text; current_version timestamptz; saved timestamptz;
begin
  select passcode_hash into stored from game_private.settings where id = 1;
  if stored is null or p_passcode is null or extensions.crypt(p_passcode, stored) <> stored then
    perform pg_catalog.pg_sleep(1);
    raise exception 'wrong_passcode';
  end if;
  if pg_catalog.length(p_value::text) > 600000 then raise exception 'too_large'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('game_content:' || p_key));
  select updated_at into current_version from public.game_content where key = p_key;
  if not p_force and current_version is distinct from p_seen then raise exception 'conflict'; end if;
  if p_value is null or p_value = 'null'::jsonb then
    delete from public.game_content where key = p_key;
    return null;
  end if;
  insert into public.game_content (key, value) values (p_key, p_value)
    on conflict (key) do update set value = excluded.value, updated_at = pg_catalog.clock_timestamp()
    returning updated_at into saved;
  return saved;
end $$;
revoke all on function public.save_game_content(text, text, jsonb, timestamptz, boolean) from public;
grant execute on function public.save_game_content(text, text, jsonb, timestamptz, boolean) to anon, authenticated;

notify pgrst, 'reload schema';
