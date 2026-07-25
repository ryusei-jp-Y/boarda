-- Rebuild posts without SQLite code-point length checks. The application validates
-- Unicode grapheme clusters; SQLite length() counts code points and would reject
-- valid composed emoji near the product limit.
create table posts_v2 (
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
  constraint posts_nickname_present check (length(trim(nickname)) > 0),
  constraint posts_position check (
    x >= 24 and y >= 24 and
    x <= case size when 'small' then 3796 when 'medium' then 3736 else 3656 end and
    y <= case size when 'small' then 2856 when 'medium' then 2816 else 2756 end
  )
);

insert into posts_v2 (
  sequence, id, message, nickname, color, size, x, y, editor_key,
  idempotency_key, created_at
)
select
  sequence, id, message, nickname, color, size, x, y, editor_key,
  idempotency_key, created_at
from posts;

create table post_reports_backup (
  id integer primary key,
  post_id text not null,
  reporter_key text not null,
  reason text not null,
  created_at text not null
);

insert into post_reports_backup (id, post_id, reporter_key, reason, created_at)
select id, post_id, reporter_key, reason, created_at from post_reports;

drop table post_reports;
drop table posts;
alter table posts_v2 rename to posts;

create index posts_created_at_idx on posts(created_at);
create index posts_editor_key_idx on posts(editor_key);

create table post_reports (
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

insert into post_reports (id, post_id, reporter_key, reason, created_at)
select id, post_id, reporter_key, reason, created_at from post_reports_backup;

drop table post_reports_backup;

create index post_reports_post_id_idx on post_reports(post_id);
create index post_reports_created_at_idx on post_reports(created_at);

-- These triggers run in the same SQLite transaction as the post insert. They are
-- the final authority for cooldown and block enforcement, including concurrent
-- Worker requests that passed an earlier advisory read at the same time.
create trigger posts_enforce_posting_permission
before insert on posts
when NEW.editor_key not like 'system:%'
begin
  select raise(abort, 'POSTING_BLOCKED') where exists (
    select 1
    from posting_blocks
    where editor_key = NEW.editor_key
      and blocked_until > strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
  );

  select raise(abort, 'EDIT_COOLDOWN_ACTIVE') where exists (
    select 1
    from editor_cooldowns
    where editor_key = NEW.editor_key
      and last_edited_at > strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-5 minutes')
  );
end;

create trigger posts_record_successful_post
after insert on posts
when NEW.editor_key not like 'system:%'
begin
  insert into editor_cooldowns (
    editor_key, last_edited_at, created_at, updated_at
  ) values (
    NEW.editor_key,
    strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
    strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
    strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
  )
  on conflict(editor_key) do update set
    last_edited_at = excluded.last_edited_at,
    updated_at = excluded.updated_at;
end;
