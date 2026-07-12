# Boarda

ひとつだけの掲示板を、みんなで上書きしていくリアルタイムWebサービス。

## 概要

Boarda は、アプリ内にひとつだけ存在する掲示板へ、複数のユーザーが伝言の紙を貼っていくようにメッセージを書き換えられるサービスです。

一般的な掲示板のように投稿が時系列で並ぶのではなく、表示されるのは常にいちばん表にある最新の紙だけです。誰かが新しい紙を貼ると、閲覧中のユーザー全員の画面にもリアルタイムに反映されます。

## コンセプト

ギルドの依頼ボードのように、誰かの伝言が問答無用で上から貼られていく体験。

投稿履歴を追うサービスではなく、「今この掲示板に何が貼られているか」を見るための小さな場所を目指しています。

## 主な機能

- ひとつだけの共有掲示板
- 最新メッセージの表示
- ニックネームの表示
- 最終更新日時の表示
- メッセージとニックネームによる掲示板の更新
- 全ユーザーへのリアルタイム反映
- 匿名ユーザー単位の5分間編集制限
- 編集可能になるまでの残り時間表示
- 入力値バリデーション
- NGワード設定
- スマートフォン対応

## MVP仕様

- メッセージは必須
- メッセージ最大文字数は200文字
- メッセージの改行は許可
- ニックネームは任意
- ニックネーム最大文字数は20文字
- ニックネーム未入力時は `名無しの書き手` として表示
- 同一匿名ユーザーは更新後5分間再編集不可
- 更新制限の最終判定はブラウザではなくサーバーおよびDB側で行う
- 投稿履歴の一般公開はMVP対象外
- 検索エンジンには `noindex`

## 技術

- Next.js App Router
- React
- TypeScript
- Tailwind CSS
- Supabase PostgreSQL
- Supabase Realtime
- npm
- Volta

## 構造 / 設計

Boarda は、画面・API・匿名ユーザー識別・DB更新処理を分けて構成しています。

```text
app/
  page.tsx                 # 掲示板画面のエントリ
  api/board/route.ts       # 掲示板取得・更新API
components/
  board/Board.tsx          # 掲示板UI、編集フォーム、Realtime購読
  board/useCountdown.ts    # 編集制限の残り時間計算
lib/
  anonymous-user/          # 匿名ID Cookie とハッシュ処理
  board/                   # 型、定数、入力検証、データ変換
  supabase/                # Supabase client / server helper
supabase/
  migrations/              # テーブル、RLS、RPC定義
```

### データの考え方

掲示板の現在内容は `boards` テーブルの1レコードで管理します。

匿名ユーザーごとの最終編集時刻は `editor_cooldowns` に保存します。ブラウザには匿名IDを HttpOnly Cookie として保持し、DBにはその生値ではなくサーバー側でHMACハッシュ化した値を保存します。

### 更新の流れ

1. ユーザーがメッセージとニックネームを入力する
2. 画面側で基本的な入力チェックを行う
3. `/api/board` が Cookie から匿名IDを取得する
4. サーバー側で匿名IDをハッシュ化する
5. サーバー側で入力値とNGワードを検証する
6. Supabase RPC `update_board` を呼び出す
7. DB側で5分制限と入力制約を確認する
8. 更新成功時に `boards` と `editor_cooldowns` を更新する
9. Supabase Realtime により閲覧中の画面へ反映する

### セキュリティ方針

- Supabase Service Role Key はクライアントへ公開しない
- ユーザー入力をHTMLとして描画しない
- `dangerouslySetInnerHTML` は使用しない
- 編集制限をクライアント側だけで判定しない
- `boards` の直接更新は許可しない
- `editor_cooldowns` はクライアントから直接参照・更新させない
- RLS と RPC によって更新経路を制御する

## スクリーンショット

現在は未追加です。UI確認用のスクリーンショットは、Supabase 接続後の実データ表示状態で追加予定です。

## セットアップ

Node.js は Volta で `20.19.0` を想定しています。

```bash
npm install
cp .env.example .env.local
```

`.env.local` に以下を設定します。

```bash
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
ANONYMOUS_ID_HASH_SECRET=
NEXT_PUBLIC_APP_URL=http://localhost:3000
BOARDA_NG_WORDS=
```

Supabase プロジェクトに以下のSQLを適用します。

```text
supabase/migrations/20260712130000_create_boarda_schema.sql
```

開発サーバーを起動します。

```bash
npm run dev
```

ブラウザで `http://localhost:3000` を開きます。

## 確認コマンド

```bash
npm run lint
npm run typecheck
npm run build
npm audit --omit=dev --audit-level=moderate
```

## 仕様書

詳細な開発仕様は `DEVELOPMENT_SPEC.md` を参照してください。
