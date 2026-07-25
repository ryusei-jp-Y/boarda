create table if not exists posts (
  sequence integer primary key autoincrement,
  id text not null unique,
  message text not null,
  nickname text not null,
  color text not null check (color in ('white', 'gray')),
  size text not null check (size in ('small', 'medium', 'large')),
  x integer not null,
  y integer not null,
  editor_key text not null,
  idempotency_key text not null unique,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  constraint posts_message_present check (length(trim(message)) > 0),
  constraint posts_message_length check (length(message) <= 200),
  constraint posts_nickname_present check (length(trim(nickname)) > 0),
  constraint posts_nickname_length check (length(nickname) <= 12),
  constraint posts_position check (
    x >= 24 and y >= 24 and
    x <= case size when 'small' then 3796 when 'medium' then 3736 else 3656 end and
    y <= case size when 'small' then 2856 when 'medium' then 2816 else 2756 end
  )
);

create index if not exists posts_created_at_idx on posts(created_at);
create index if not exists posts_editor_key_idx on posts(editor_key);

create table if not exists post_reports (
  id integer primary key autoincrement,
  post_id text not null,
  reporter_key text not null,
  reason text not null check (
    reason in ('abusive', 'personal_information', 'spam', 'other')
  ),
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  unique(post_id, reporter_key),
  foreign key(post_id) references posts(id) on delete cascade
);

create index if not exists post_reports_post_id_idx on post_reports(post_id);
create index if not exists post_reports_created_at_idx on post_reports(created_at);

create table if not exists moderation_events (
  id integer primary key autoincrement,
  original_post_id text not null,
  editor_key text not null,
  reason_summary text not null,
  deleted_at text not null,
  expires_at text not null
);

create index if not exists moderation_events_editor_key_idx
  on moderation_events(editor_key, deleted_at);
create index if not exists moderation_events_expires_at_idx
  on moderation_events(expires_at);

create table if not exists posting_blocks (
  editor_key text primary key,
  blocked_until text not null,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

create index if not exists posting_blocks_until_idx on posting_blocks(blocked_until);

-- Preserve a real alpha-board message, but do not duplicate the initial seed text.
insert into posts (
  id, message, nickname, color, size, x, y, editor_key,
  idempotency_key, created_at
)
select
  '00000000-0000-4000-8000-000000000010',
  message,
  substr(coalesce(nullif(trim(nickname), ''), '名無し'), 1, 12),
  'white',
  'medium',
  1880,
  1370,
  coalesce(updated_by, 'system:legacy'),
  '00000000-0000-4000-8000-000000000010',
  updated_at
from boards
where id = '00000000-0000-4000-8000-000000000001'
  and message <> '最初の紙が貼られました。自由に貼り替えてください。'
on conflict(id) do nothing;

insert into posts (
  id, message, nickname, color, size, x, y, editor_key,
  idempotency_key, created_at
) values
  (
    '00000000-0000-4000-8000-000000000101',
    'ここは、みんなで使う一枚の掲示板です。',
    'Boarda', 'white', 'medium', 1640, 1260, 'system:tutorial',
    '00000000-0000-4000-8000-000000000101',
    strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-3 minutes')
  ),
  (
    '00000000-0000-4000-8000-000000000102',
    '右下の「投稿」から、紙を書いてみてください。',
    'Boarda', 'gray', 'medium', 1940, 1430, 'system:tutorial',
    '00000000-0000-4000-8000-000000000102',
    strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-2 minutes')
  ),
  (
    '00000000-0000-4000-8000-000000000103',
    '好きな場所へ。ほかの紙の上でも大丈夫です。',
    'Boarda', 'white', 'large', 1780, 1600, 'system:tutorial',
    '00000000-0000-4000-8000-000000000103',
    strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-1 minute')
  )
on conflict(id) do nothing;
