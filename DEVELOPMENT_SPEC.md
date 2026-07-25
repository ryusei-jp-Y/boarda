# Boarda v1.0.0 Development Spec

## Product model

Boarda is one finite 4000 × 3000 px shared board. Up to 100 papers are visible. A paper has text, a required nickname, one of two colors, one of three sizes, a coordinate, and a monotonically increasing sequence used as its stacking order. Published papers cannot be edited or deleted by their author.

`PRODUCT_SPEC_TEMPLATE.md` is the source of truth for product decisions. This document describes the implemented architecture.

## Frontend

- `Board.tsx` owns loading, polling, compose, placement, saving, reporting, deletion confirmation, and cooldown state.
- `/admin` verifies a signed HttpOnly administrator session before rendering the same board in administrator mode. Each paper then exposes a confirmed delete action; public `/` never shows it.
- `BoardViewport.tsx` uses a scaled canvas inside the two-axis viewport. Pointer Events provide mouse/pen/touch panning and 65%–155% two-pointer pinch zoom; ctrl-wheel trackpad pinch and `+` / `-` keyboard zoom use the same focal-point-preserving path. Board movement starts after an 8 px drag threshold; a short paper click or tap does not change the display.
- `Paper.tsx` renders the message, nickname, relative time, and available moderation action through React nodes. It never interprets HTML, Markdown, or URLs, and it has no click-to-expand state.
- Only posts in the current viewport plus one viewport of overscan are mounted in the DOM. All post positions still feed the 8 × 6 minimap density grid.
- `Minimap.tsx` maps click, touch-drag, pointer-drag, and arrow-key input to board coordinates; `BoardViewport.tsx` converts those coordinates through the current zoom and centers the main viewport with edge clamping.
- Fine-pointer placement follows the pointer and confirms on click. Coarse-pointer placement keeps the paper at the viewport center while the board is panned and confirms with a button. Placement and minimap values are normalized to board coordinates at the current zoom.
- Polling runs every 30 seconds, refreshes immediately when the tab becomes visible, times out after 10 seconds, and backs off to at most 120 seconds after failures.
- Versioned local storage retains the last viewport, nickname, and reported/hidden post IDs for 30 days. Message text is session-only; paper color is derived from the random idempotency key and paper size from message length and line count.

## Version and release notes

- `package.json` and `lib/releases.ts` define the current application version as `1.0.0`.
- `/releases` renders release notes newest first from `lib/releases.ts`.
- The information dialog shows the current version and links to `/releases` next to the terms link.
- `tests/releases.test.ts` prevents the package version, current version, and newest release note from drifting apart.

## API

### `GET /api/board`

Returns board dimensions, posts in ascending sequence, caller-specific `isOwn`, posting permission, block state, and server time. It never returns the anonymous ID or editor hash.

### `POST /api/posts`

Accepts message, nickname, x/y, and a UUID idempotency key. Legacy client color and size fields may be present but are ignored. The server:

1. validates same-origin and a maximum 8 KiB JSON body;
2. trims input and counts Unicode grapheme clusters;
3. normalizes only the moderation comparison string with NFKC;
4. derives a retry-stable random color from the idempotency key, derives size from content, and validates the entire paper plus a 24 px outer margin is inside the board;
5. checks posting blocks and the five-minute cooldown;
6. inserts the post, updates cooldown, and removes posts beyond 100 in one D1 batch;
7. returns the stored post only after D1 confirms it.

Reusing the same idempotency key returns the existing post to the same anonymous user and never creates a duplicate.

### `POST /api/posts/[postId]/reports`

Accepts one enumerated reason. Self-report is rejected. The `(post_id, reporter_key)` unique constraint makes duplicate reports idempotent. A successful report hides the post only in the reporting browser.

### Administrator API

- `GET`, `POST`, and `DELETE /api/admin/session` check, create, and clear an eight-hour administrator session.
- `DELETE /api/admin/posts/[postId]` requires an exact same-origin request and a valid administrator session. One D1 batch inserts a 30-day moderation event, creates or extends a 24-hour posting block after the third deletion in 30 days, removes reports, and removes the post.
- Administrator passwords and HMAC session keys exist only as Cloudflare Secrets. Neither value is returned to the client, logged, or stored in D1.

## Data

- `posts`: public post data, private editor hash, sequence, idempotency key
- `editor_cooldowns`: last successful post time per editor hash
- `post_reports`: reason per post and reporter hash
- `moderation_events`: minimal 30-day record after administrator deletion; never stores message or nickname
- `posting_blocks`: temporary posting stop by editor hash
- `boards`: legacy alpha table kept temporarily for Worker rollback

`0002_create_posts_and_moderation.sql` migrates a non-seed alpha message to the board center, adds three normal tutorial papers, and leaves the legacy table intact.

`0003_harden_post_writes.sql` removes SQLite code-point length constraints that conflict with grapheme validation and adds database triggers that atomically enforce posting blocks and the five-minute cooldown at insert time. API permission reads remain advisory so the UI can explain limits early; the trigger is the concurrency authority.

`pnpm run test` covers Unicode grapheme counting, trim behavior, required nickname and length limits, NG-word normalization, and size-aware board coordinate boundaries. Fresh-D1 migration and API flows are verified through the Cloudflare preview procedure in `docs/OPERATIONS.md`.

## Security and privacy

- Anonymous IDs are random UUIDs stored in HttpOnly, SameSite=Lax, Secure-in-production cookies for 30 days.
- D1 stores only HMAC-SHA-256 hashes generated with `ANONYMOUS_ID_HASH_SECRET`.
- All SQL uses prepared statements and bound values.
- Mutation endpoints validate Origin and body size.
- Administrator sessions are HMAC-signed, HttpOnly, Secure in production, SameSite=Strict cookies with an eight-hour expiry. Password comparison uses fixed-length SHA-256 digests and a constant-time byte comparison.
- CSP, frame denial, nosniff, referrer policy, and restricted browser permissions are configured globally.
- Logs include request metadata and error classification, never body text, nickname, Cookie value, IP, or Secret.

## Known next-stage work

- Durable Objects and WebSocket delivery for shared placement animation
- Cloudflare dashboard rate-limit rule for high-volume Cookie-reset abuse
- Handwriting input with R2 storage

These items are intentionally outside the initial v1 implementation in the product specification.
