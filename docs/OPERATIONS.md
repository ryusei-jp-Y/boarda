# Boarda operations

## Local migration and verification

```bash
pnpm exec wrangler d1 migrations apply boarda --local
pnpm exec wrangler d1 execute boarda --local --command "select sequence, id, nickname, color, size, x, y from posts order by sequence;"
pnpm exec wrangler d1 execute boarda --local --command "select name from sqlite_master where type = 'table' order by name;"
```

A new database starts with the three tutorial posts. If `0001` already contains a board message other than the original seed, `0002` also migrates it once to the center area. `0003` preserves those posts and reports while hardening concurrent writes. `boards` remains present for rollback.

## Deploy

Set the administrator credentials once per Cloudflare environment. Use two independent, high-entropy values and never commit them:

```bash
pnpm exec wrangler secret put BOARDA_ADMIN_PASSWORD
pnpm exec wrangler secret put BOARDA_ADMIN_SESSION_SECRET
```

Use additive migration before switching traffic to the new Worker.

```bash
pnpm run check
pnpm exec wrangler d1 migrations apply boarda --local
pnpm run build:cloudflare
pnpm run preview:cloudflare
pnpm exec wrangler d1 migrations apply boarda --remote
pnpm run deploy:cloudflare
```

Wrangler 4.111 may return `incomplete input` when the remote migration query
path reaches the compound triggers in `0003`. The failed migration is rolled
back. Export a recovery snapshot, apply the same migration through D1's
transactional file-import path, and then record it in Wrangler's migration
table:

```bash
pnpm exec wrangler d1 export boarda --remote --output /tmp/boarda-pre-0003.sql
pnpm exec wrangler d1 execute boarda --remote --file migrations/0003_harden_post_writes.sql
pnpm exec wrangler d1 execute boarda --remote --command "insert into d1_migrations (name) select '0003_harden_post_writes.sql' where not exists (select 1 from d1_migrations where name = '0003_harden_post_writes.sql');"
pnpm exec wrangler d1 migrations list boarda --remote
```

Only use this fallback when `0003` is still listed as pending. If the file
import succeeds but recording the history fails, verify both permission
triggers exist and run only the guarded history command again.

After deploy, verify:

```text
GET https://boarda.yamanari.dev/
GET https://boarda.yamanari.dev/api/board
GET https://boarda.yamanari.dev/privacy
GET https://boarda.yamanari.dev/terms
GET https://boarda.yamanari.dev/admin
```

Then create one paper, confirm the five-minute limit, report it from a different browser profile, and confirm the original browser still sees it.

## Review reports

Run read-only queries first and keep the selected post ID and editor hash together.

```sql
select
  p.id,
  p.editor_key,
  p.created_at,
  count(r.id) as report_count,
  group_concat(r.reason) as reasons
from posts p
join post_reports r on r.post_id = p.id
group by p.id, p.editor_key, p.created_at
order by report_count desc, p.created_at asc;
```

Do not export message text, nickname, IP data, or Cookie values into operational notes.

## Administrator deletion

The normal operation path is `https://boarda.yamanari.dev/admin`. Sign in, select the exact paper, choose `削除`, review its content, and confirm. The API records the moderation event and applies the repeat-offender block in the same D1 batch as deletion. Use the SQL procedure below only as an emergency fallback when the administrator UI is unavailable.

Before changing data, query the exact post and its reports. In the Cloudflare D1 console, execute the following as one reviewed operation, replacing the two placeholders with values from the read-only query:

```sql
insert into moderation_events (
  original_post_id, editor_key, reason_summary, deleted_at, expires_at
) values (
  '<POST_ID>',
  '<EDITOR_KEY>',
  'administrator deletion after report review',
  strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
  strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '+30 days')
);

delete from post_reports where post_id = '<POST_ID>';
delete from posts where id = '<POST_ID>';
```

Count administrator deletions from the last 30 days. At the third event, create or extend a 24-hour block:

```sql
insert into posting_blocks (editor_key, blocked_until, created_at, updated_at)
values (
  '<EDITOR_KEY>',
  strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '+24 hours'),
  strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
  strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
)
on conflict(editor_key) do update set
  blocked_until = excluded.blocked_until,
  updated_at = excluded.updated_at;
```

## Daily retention cleanup

The daily maintenance operation is idempotent:

```sql
delete from moderation_events where expires_at <= strftime('%Y-%m-%dT%H:%M:%fZ', 'now');
delete from posting_blocks where blocked_until <= strftime('%Y-%m-%dT%H:%M:%fZ', 'now');
```

The configured `17 3 * * *` Cron Trigger invokes `custom-worker.ts`, which executes both statements as a D1 batch. A failure is logged without user content and is retried by the next daily run.

## Rollback

The v1 migration is additive and keeps `boards`. If the Worker must be rolled back, deploy the last known alpha Worker without reverting `0002`. Do not drop v1 tables during the incident. Restore the v1 Worker after remediation; decide legacy table removal only in a later migration after stable operation.
