# Boarda

好きな場所に投稿できる、みんなの掲示板です。

Boarda は 4000 × 3000 px の一枚の共有掲示板へ、匿名ユーザーが紙を重ねて貼る Web アプリです。投稿は時系列リストではなく座標と重なりとして残り、最大 100 枚を超えると古い紙から入れ替わります。

## v1.0.0 の機能

- 4000 × 3000 px の掲示板をスクロール、ドラッグ、ピンチ、キーボード、ミニマップで移動・拡大縮小
- 内容に応じた小・中・大、ランダムな白・薄いグレーの紙を自由な位置へ投稿
- 最大 100 件、新しい投稿ほど前面に表示
- ニックネーム横の相対時刻、理由付き通報、端末単位の個人非表示
- 匿名 Cookie と HMAC ハッシュによる 5 分の投稿制限
- 30 秒 polling、タブ復帰同期、取得失敗時の表示維持と再試行
- 前回位置、ニックネーム、非表示 ID の 30 日間の端末内保存
- `/privacy`、`/terms`、`/releases`
- Cloudflare Workers、D1、OpenNext による配備

## セットアップ

Node.js 24.18.0、pnpm 11.12.0 を使用します。

```bash
pnpm install
cp .dev.vars.example .dev.vars
pnpm exec wrangler d1 migrations apply boarda --local
pnpm run dev
```

`.dev.vars` にはローカル専用の値を設定します。

```dotenv
ANONYMOUS_ID_HASH_SECRET=32-byte以上のランダムなローカル専用値
BOARDA_NG_WORDS=
```

本番 Secret はリポジトリへ保存せず、`pnpm exec wrangler secret put ANONYMOUS_ID_HASH_SECRET` で設定します。

## 検証

```bash
pnpm run check
pnpm run build:cloudflare
```

Cloudflare 相当の preview:

```bash
pnpm run build:cloudflare
pnpm run preview:cloudflare
```

## 主な構成

```text
app/
  api/board/route.ts                  # 投稿一覧・権限の取得
  api/posts/route.ts                  # 投稿作成
  api/posts/[postId]/reports/route.ts # 通報
  api/admin/session/route.ts          # 管理者ログイン・ログアウト
  api/admin/posts/[postId]/route.ts   # 管理者削除
  admin/page.tsx                      # 管理者モード
  privacy/page.tsx
  releases/page.tsx                    # バージョン別リリースノート
  terms/page.tsx
components/board/
  Board.tsx                           # 画面状態と同期
  BoardViewport.tsx                   # 移動・配置・描画範囲
  Paper.tsx                           # 紙と相対時刻・投稿操作
  Minimap.tsx                         # 密度と現在位置
  Dialogs.tsx                         # 投稿・情報・通報
lib/board/                             # 型、検証、D1 読み込み
lib/releases.ts                       # 現行バージョンとリリース情報
migrations/
  0001_create_boarda_schema.sql        # rollback 用 legacy schema
  0002_create_posts_and_moderation.sql # v1 schema と seed
  0003_harden_post_writes.sql           # Unicode と同時投稿のDB最終防御
docs/OPERATIONS.md                     # migration、削除、deploy、rollback
```

プロダクト要件は `PRODUCT_SPEC_TEMPLATE.md`、実装仕様は `DEVELOPMENT_SPEC.md`、運用手順は `docs/OPERATIONS.md` を参照してください。
