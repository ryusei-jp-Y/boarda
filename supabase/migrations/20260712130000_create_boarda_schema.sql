create extension if not exists pgcrypto;

create table if not exists public.boards (
  id uuid primary key,
  message text not null check (char_length(btrim(message)) > 0),
  nickname text check (nickname is null or char_length(nickname) <= 20),
  updated_at timestamptz not null default now(),
  version bigint not null default 1,
  updated_by text,
  created_at timestamptz not null default now(),
  constraint boards_message_length check (char_length(message) <= 200)
);

create table if not exists public.editor_cooldowns (
  editor_key text primary key,
  last_edited_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

insert into public.boards (id, message, nickname, updated_at, version)
values (
  '00000000-0000-4000-8000-000000000001',
  '最初の紙が貼られました。自由に貼り替えてください。',
  'Boarda',
  now(),
  1
)
on conflict (id) do nothing;

alter table public.boards enable row level security;
alter table public.editor_cooldowns enable row level security;

drop policy if exists "boards are publicly readable" on public.boards;
create policy "boards are publicly readable"
on public.boards
for select
to anon, authenticated
using (true);

drop policy if exists "editor cooldowns are private" on public.editor_cooldowns;

revoke all on public.boards from anon, authenticated;
grant select on public.boards to anon, authenticated;
revoke all on public.editor_cooldowns from anon, authenticated;

create or replace function public.update_board(
  p_board_id uuid,
  p_message text,
  p_nickname text,
  p_editor_key text
)
returns table (
  id uuid,
  message text,
  nickname text,
  updated_at timestamptz,
  version bigint,
  next_editable_at timestamptz
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_now timestamptz := now();
  v_message text := btrim(coalesce(p_message, ''));
  v_nickname text := nullif(btrim(coalesce(p_nickname, '')), '');
  v_last_edited_at timestamptz;
  v_board public.boards%rowtype;
begin
  if p_editor_key is null or char_length(p_editor_key) < 32 then
    raise exception 'UNKNOWN_ERROR' using errcode = 'P0001';
  end if;

  if v_message = '' then
    raise exception 'MESSAGE_REQUIRED' using errcode = 'P0001';
  end if;

  if char_length(v_message) > 200 then
    raise exception 'MESSAGE_TOO_LONG' using errcode = 'P0001';
  end if;

  if v_nickname is not null and char_length(v_nickname) > 20 then
    raise exception 'NICKNAME_TOO_LONG' using errcode = 'P0001';
  end if;

  perform 1
  from public.boards
  where boards.id = p_board_id
  for update;

  if not found then
    raise exception 'BOARD_NOT_FOUND' using errcode = 'P0001';
  end if;

  select editor_cooldowns.last_edited_at
    into v_last_edited_at
  from public.editor_cooldowns
  where editor_cooldowns.editor_key = p_editor_key
  for update;

  if v_last_edited_at is not null and v_last_edited_at + interval '5 minutes' > v_now then
    raise exception 'EDIT_COOLDOWN_ACTIVE' using errcode = 'P0001';
  end if;

  update public.boards
  set
    message = v_message,
    nickname = v_nickname,
    updated_at = v_now,
    updated_by = p_editor_key,
    version = public.boards.version + 1
  where public.boards.id = p_board_id
  returning public.boards.* into v_board;

  insert into public.editor_cooldowns (
    editor_key,
    last_edited_at,
    created_at,
    updated_at
  )
  values (p_editor_key, v_now, v_now, v_now)
  on conflict (editor_key) do update
  set
    last_edited_at = excluded.last_edited_at,
    updated_at = excluded.updated_at;

  return query
  select
    v_board.id,
    v_board.message,
    v_board.nickname,
    v_board.updated_at,
    v_board.version,
    v_now + interval '5 minutes';
end;
$$;

revoke all on function public.update_board(uuid, text, text, text) from public;
grant execute on function public.update_board(uuid, text, text, text) to service_role;

do $$
begin
  alter publication supabase_realtime add table public.boards;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;
