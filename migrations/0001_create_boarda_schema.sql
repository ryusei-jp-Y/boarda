create table if not exists boards (
  id text primary key,
  message text not null check (length(trim(message)) > 0),
  nickname text check (nickname is null or length(nickname) <= 20),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  version integer not null default 1,
  updated_by text,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  constraint boards_message_length check (length(message) <= 200)
);

create table if not exists editor_cooldowns (
  editor_key text primary key,
  last_edited_at text not null,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

insert into boards (id, message, nickname, updated_at, version)
values (
  '00000000-0000-4000-8000-000000000001',
  '最初の紙が貼られました。自由に貼り替えてください。',
  'Boarda',
  strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
  1
)
on conflict(id) do nothing;
