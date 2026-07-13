# Boarda 開発仕様書

> このドキュメントは、AIコーディングエージェント（Codex等）へ開発内容を正確に伝えるための仕様書です。  
> 実装前に本書を読み、未確定事項を推測だけで実装せず、必要に応じて確認してください。

---

## 1. プロジェクト概要

### 1.1 プロジェクト名

**Boarda**

### 1.2 概要

Boardaは、アプリ内に1つだけ存在する掲示板の中に複数のユーザーがまるで伝言の紙を貼っていくように上書きしていくことができるwebサービスです

一般的な掲示板のように投稿がリスト化されて閲覧する形ではなく、ファンタジーのアニメや漫画に出てくる「ギルドの依頼ボード」のように内容が書かれて紙が問答無用で上に貼られていくような雰囲気を目指しています

### 1.3 コンセプト

- 掲示板はアプリ内に1つだけ
- 表示される投稿は掲示板内の表層に出ている部分だけ
- 紙を退かすことはできない
- 誰かが追加すると、全ユーザーの画面へリアルタイムに反映される
- 各ユーザーは、前回の編集から5分経過するまで再編集できない
- 入力項目は「メッセージ」と「ニックネーム」のみ
- 迷わず使えるミニマムなUIを目指す

### 1.4 対象ユーザー

- URLを知っている一般ユーザー
- ログインせず、気軽に掲示板を書き換えたいユーザー
- PCまたはスマートフォンのブラウザから利用するユーザー

---

## 2. 開発方針

### 2.1 使用技術

| 項目 | 技術 |
|---|---|
| フレームワーク | Next.js |
| UIライブラリ | React |
| 言語 | TypeScript |
| バックエンド | Supabase |
| データベース | Supabase PostgreSQL |
| リアルタイム更新 | Supabase Realtime |
| ホスティング | 未定（候補: Vercel） |
| スタイリング | 未定 |
| フォーム管理 | 原則としてReact標準機能を使用 |
| バリデーション | 未定（候補: Zod） |
| パッケージマネージャー | pnpm |
| Node.js管理 | Voltaを想定 |

※暫定 / 特にDB周りは再考の余地あり

### 2.2 実装方針

- TypeScriptの型安全性を優先する
- 不要な外部ライブラリは追加しない
- コンポーネントを過度に細分化しない
- UI、データ取得、更新処理の責務を分ける
- クライアント側だけで編集制限を判定しない
- セキュリティ上重要な判定は、必ずサーバーまたはデータベース側でも行う
- Supabaseのシークレットキーをクライアントへ公開しない
- 実装変更時は関連ドキュメントも更新する
- `pnpm run lint`、`pnpm run typecheck`、`pnpm run build`が通る状態を維持する

### 2.3 Codexへの基本指示

Codexは以下のルールに従ってください。

1. 作業開始前に、本仕様書と既存コードを確認する
2. 既存の設計・命名規則を優先する
3. 一度に大規模な変更を行わない
4. 変更単位を小さく保つ
5. 要件が曖昧な場合、独断で重要仕様を決定しない
6. セキュリティに関係する処理をクライアント側だけで完結させない
7. 実装後にLint、型チェック、ビルド、必要なテストを実行する
8. 変更内容、確認内容、未解決事項を作業完了時に報告する
9. スコープ外のリファクタリングを勝手に行わない
10. 新しい依存パッケージを追加する場合は、追加理由を明記する

---

## 3. MVPのスコープ

### 3.1 MVPで実装する機能

- ユーザー登録
- ログイン
- 現在の掲示板内容の表示
- メッセージの表示
- ニックネームの表示
- 最終更新日時の表示
- 掲示板編集フォーム
- メッセージ入力
- ニックネーム入力
- 掲示板内容の更新
- 更新内容のリアルタイム反映
- ユーザー単位の5分間編集制限
- 編集可能になるまでの残り時間表示
- 入力値バリデーション
- 更新成功・失敗のフィードバック
- ローディング表示
- スマートフォン対応
- 基本的なアクセシビリティ対応
- NGワード対応

### 3.2 MVPでは実装しない機能

以下は初期リリースの対象外とします。

- 複数掲示板
- 投稿履歴の一般公開
- コメント
- 返信
- 画像投稿
- いいね
- フォロー
- 管理画面
- 通知
- 検索
- SNS共有
- 多言語対応
- ネイティブアプリ
- オフライン対応

### 3.3 将来的な追加候補

- 過去の更新履歴
- 管理者による内容リセット
- 通報機能
- URL共有用OGP
- ダークモード
- 投稿内容の自動削除
- アクセス解析
- レート制限強化
- CAPTCHA
- 匿名ユーザー識別方式の強化

---

## 4. 機能要件

## 4.1 掲示板表示

### 概要

アプリへアクセスしたユーザーに、現在の掲示板内容を表示します。

### 表示項目

- メッセージ
- ニックネーム
- 最終更新日時
- 編集可能状態
- 編集可能になるまでの残り時間

### 表示ルール

- メッセージと名前は必ず表示する
- 最終更新日時はユーザーのローカルタイムで表示する
- 初期データが存在しない場合は、空状態用のメッセージを表示する
- データ取得中はローディング状態を表示する
- データ取得に失敗した場合は、再読み込みを促すエラー表示を出す

### 受け入れ条件

- ページを開くと最新の掲示板内容が表示される
- 別ユーザーが内容を更新すると、ページ再読み込みなしで表示が切り替わる
- ニックネームが未設定でもレイアウトが崩れない
- 長いメッセージでも表示領域から不自然にはみ出さない

---

## 4.2 掲示板編集

### 概要

編集可能なユーザーは、現在の掲示板内容を書き換えられます。

### 入力項目

#### メッセージ

- 必須
- 文字列
- 前後の空白は送信前に除去する
- 空白文字のみは禁止する
- 最大文字数: 200文字
- 改行: 許可
- HTMLタグは文字列として扱い、実行させない

#### ニックネーム

- 任意
- 文字列
- 前後の空白は送信前に除去する
- 最大文字数: 20文字
- 空文字の場合はNULLとして保存する
- HTMLタグは文字列として扱い、実行させない

### 編集フォームの仕様

- 編集不可期間中は送信できない
- 送信中はボタンを無効化する
- 多重送信を防止する
- 入力エラーは各入力欄の近くへ表示する
- 更新成功時は成功メッセージを表示する
- 更新成功後はフォームを閉じる、または入力値を最新値へ同期する
- 更新失敗時は入力内容を保持する
- 通信エラー時は再送できる
- 更新前に確認ダイアログを出すかどうかは未定

### 受け入れ条件

- メッセージが空の場合は送信できない
- 有効な内容を送信すると掲示板が更新される
- 更新結果が他のブラウザにもリアルタイムで反映される
- 連続クリックしても複数回更新されない
- 編集不可期間中にAPIを直接呼び出しても更新できない

---

## 4.3 5分間の編集制限

### 概要

同一ユーザーは、掲示板を編集した時点から5分間、再編集できません。

### 基本ルール

- 編集制限時間は5分
- 判定基準時刻はサーバーまたはデータベースの時刻を使用する
- クライアントの端末時刻だけを信用しない
- 残り時間は画面上でリアルタイムに減少する
- 残り時間が0になったら編集可能状態へ切り替える
- ページ再読み込み後も制限状態を維持する
- 別タブで開いた場合も同一ユーザーとして制限される
- 編集制限をCookie削除だけで簡単に回避できる仕様にするかどうかは、MVPのリスク許容度に応じて決定する

### ユーザー識別方式

ログイン機能を実装しないため、匿名ユーザーを識別する方法が必要です。

第一候補:

- 初回アクセス時に匿名ユーザーIDを発行する
- UUIDをブラウザのCookieへ保存する
- Cookieは可能であればHttpOnly、Secure、SameSite属性を設定する
- サーバー処理から匿名ユーザーIDを参照する
- データベースには匿名ユーザーIDそのものではなく、必要に応じてハッシュ化した値を保存する

補足:

- localStorageのみでの管理は改ざんされやすいため、編集制限の最終判定には使用しない
- IPアドレスのみの判定は、共有回線のユーザーを巻き込むため避ける
- 完全に不正を防止するには認証やCAPTCHA等が必要だが、MVPでは過剰実装を避ける
- 匿名ユーザーIDをどのレイヤーで発行するかは、Next.jsの構成に合わせて決定する

### 残り時間表示

表示例:

- `編集できます`
- `あと 4:32 で編集できます`

### 競合時の処理

複数リクエストがほぼ同時に送信された場合でも、編集制限をすり抜けないようにします。

推奨方式:

- SupabaseのPostgreSQL関数（RPC）で更新処理を行う
- 更新可否判定と掲示板更新を1トランザクション相当の処理にまとめる
- クライアントからテーブルを直接更新させない
- 条件を満たさない場合は明示的なエラーを返す

### 受け入れ条件

- 更新直後から5分間は再更新できない
- ページを再読み込みしても残り時間が復元される
- 同じブラウザの別タブでも再更新できない
- クライアント側のボタン無効化を解除しても、データベース側で拒否される
- 5分経過後は再度更新できる
- ほぼ同時に複数リクエストを送っても、許可される更新は1回のみ

---

## 4.4 リアルタイム更新

### 概要

掲示板内容が更新された際、閲覧中の全ユーザーへ最新内容を反映します。

### 使用技術

- Supabase Realtime
- 対象テーブルのUPDATEイベントを購読する

### 動作仕様

- ページ表示時に現在のデータを取得する
- 取得後、Realtime購読を開始する
- 更新イベント受信時に画面の表示内容を差し替える
- 自分が更新した内容もRealtimeイベントとの二重反映を避ける
- コンポーネント破棄時に購読を解除する
- 接続が一時的に切断された場合でも、再接続後に最新データを取得できる構成を検討する
- Realtimeだけを唯一のデータ取得手段にしない

### 受け入れ条件

- 2つのブラウザでアプリを開く
- 一方のブラウザから内容を更新する
- もう一方のブラウザへページ再読み込みなしで反映される
- 更新内容が重複表示されない
- ページ遷移や再マウントを繰り返しても購読が多重化しない

---

## 5. 画面要件

## 5.1 画面一覧

| 画面ID | 画面名 | URL | 説明 |
|---|---|---|---|
| SCR-001 | 掲示板画面 | `/` | 掲示板の表示と編集を行う唯一の画面 |
| SCR-002 | Not Found | Next.js標準または独自 | 存在しないURL向け |
| SCR-003 | エラー画面 | Next.js標準または独自 | 致命的エラー向け |

## 5.2 掲示板画面

### 主な構成

1. アプリ名またはロゴ
2. アプリ説明
3. 現在の掲示板内容
4. ニックネーム
5. 最終更新日時
6. 編集可能状態
7. 残り時間
8. 編集フォーム
9. フッター

### 状態一覧

- 初期表示
- 読み込み中
- データあり
- データなし
- 編集可能
- 編集不可
- 編集中
- 送信中
- 更新成功
- バリデーションエラー
- 通信エラー
- Realtime接続エラー

### レスポンシブ対応

- モバイルファーストを基本とする
- 最小対応幅: 375px
- PC表示でもコンテンツ幅を広げすぎない
- 入力欄とボタンはタッチ操作しやすいサイズにする
- 長文や長い英単語でレイアウトが崩れないようにする

---

## 6. UI・デザイン要件

### 6.1 デザイン方針

- シンプル
- 余白を広めに取る
- 掲示板の現在内容を主役にする
- 装飾を増やしすぎない
- 編集可能かどうかが直感的に分かる
- 状態変化を色だけに依存しない
- アニメーションは控えめにする

### 6.2 必要なUIパーツ

- Header
- Board
- BoardMessage
- BoardMeta
- EditStatus
- Countdown
- EditForm
- Textarea
- TextInput
- SubmitButton
- ErrorMessage
- SuccessMessage
- LoadingState
- EmptyState
- Footer

### 6.3 アクセシビリティ

- 適切なHTML要素を使用する
- 見出しレベルを飛ばさない
- 入力欄とlabelを関連付ける
- エラーメッセージを入力欄と関連付ける
- キーボードのみで操作できる
- フォーカス状態を視認できる
- 送信中・成功・失敗状態を支援技術へ伝える
- カウントダウン更新を毎秒読み上げさせない
- 色のコントラストを確保する
- `prefers-reduced-motion`を考慮する

---

## 7. データ設計

## 7.1 テーブル構成案

Boardaでは現在の掲示板内容が1件のみ必要ですが、編集制限や将来の履歴対応を考慮してテーブルを分けます。

### `boards`

掲示板の現在内容を保持します。

| カラム名 | 型 | NULL | 説明 |
|---|---|---|---|
| `id` | uuid | NO | 掲示板ID |
| `message` | text | NO | 現在のメッセージ |
| `nickname` | text | YES | 現在のニックネーム |
| `updated_at` | timestamptz | NO | 最終更新日時 |
| `version` | bigint | NO | 楽観的ロックまたは更新順序管理用 |
| `updated_by` | text | YES | 匿名ユーザー識別子のハッシュ |
| `created_at` | timestamptz | NO | 作成日時 |

制約:

- MVPではレコードを1件だけ使用する
- 固定IDを使用するか、`is_active`等で1件を管理するかは実装前に決定する
- `updated_at`はデータベース側で設定する
- `version`は更新ごとにインクリメントする

### `editor_cooldowns`

匿名ユーザーごとの最終編集時刻を保持します。

| カラム名 | 型 | NULL | 説明 |
|---|---|---|---|
| `editor_key` | text | NO | 匿名ユーザー識別子のハッシュ |
| `last_edited_at` | timestamptz | NO | 最終編集日時 |
| `created_at` | timestamptz | NO | 作成日時 |
| `updated_at` | timestamptz | NO | 更新日時 |

制約:

- `editor_key`を主キーまたはUNIQUEにする
- 生の匿名ユーザーIDは保存しない方針を検討する
- 古いレコードの定期削除はMVP後でもよい

### `board_histories`（任意）

MVP時点で履歴を保持する場合のみ作成します。

| カラム名 | 型 | NULL | 説明 |
|---|---|---|---|
| `id` | uuid | NO | 履歴ID |
| `board_id` | uuid | NO | 掲示板ID |
| `message` | text | NO | 更新時のメッセージ |
| `nickname` | text | YES | 更新時のニックネーム |
| `editor_key` | text | YES | 匿名ユーザー識別子のハッシュ |
| `created_at` | timestamptz | NO | 更新日時 |

履歴をMVPで保存するか: `TODO`

---

## 7.2 PostgreSQL関数案

掲示板更新用のRPCを作成します。

関数名案:

```sql
update_board(
  p_board_id uuid,
  p_message text,
  p_nickname text,
  p_editor_key text
)
```

関数内で行うこと:

1. 入力値検証
2. 対象掲示板の存在確認
3. 匿名ユーザーの最終編集時刻を確認
4. 5分未満なら更新を拒否
5. 掲示板内容を更新
6. `updated_at`をDB時刻で設定
7. `version`をインクリメント
8. 編集者の最終編集時刻を更新
9. 必要であれば履歴を保存
10. 更新後の掲示板情報と次回編集可能時刻を返す

### 返却値案

```ts
type UpdateBoardResult = {
  board: Board;
  nextEditableAt: string;
};
```

### エラーコード案

| コード | 意味 |
|---|---|
| `BOARD_NOT_FOUND` | 掲示板が存在しない |
| `MESSAGE_REQUIRED` | メッセージが空 |
| `MESSAGE_TOO_LONG` | メッセージが上限超過 |
| `NICKNAME_TOO_LONG` | ニックネームが上限超過 |
| `EDIT_COOLDOWN_ACTIVE` | 編集制限中 |
| `UPDATE_CONFLICT` | 更新競合 |
| `UNKNOWN_ERROR` | その他のエラー |

---

## 7.3 RLS方針

### 基本方針

- `boards`のSELECTは匿名ユーザーにも許可する
- `boards`の直接INSERT・UPDATE・DELETEは禁止する
- 更新は許可されたRPC経由のみにする
- `editor_cooldowns`はクライアントから直接参照・更新させない
- `board_histories`を作成する場合、MVPではクライアントから直接参照させない
- SupabaseのService Role Keyはサーバー側のみで使用する

### 注意事項

PostgreSQL関数を`SECURITY DEFINER`で作成する場合は、以下を必ず確認します。

- `search_path`を固定する
- 実行権限を必要最小限にする
- SQLインジェクションを防止する
- 想定外テーブルへアクセスできないようにする
- クライアント入力を信用しない

---

## 8. API・サーバー処理

## 8.1 データ取得

方式候補:

- Server Componentで初期データを取得
- Route Handler経由で取得
- Supabaseクライアントから直接SELECT

推奨:

- 初期データはServer Componentで取得
- Realtime購読部分のみClient Componentへ切り出す
- 編集可否情報は匿名ユーザーIDに依存するため、サーバー側で取得または計算する

### 取得するデータ

```ts
type Board = {
  id: string;
  message: string;
  nickname: string | null;
  updatedAt: string;
  version: number;
};

type EditPermission = {
  canEdit: boolean;
  nextEditableAt: string | null;
  remainingSeconds: number;
};
```

## 8.2 更新処理

方式候補:

- Server Action
- Route Handler
- Supabase RPCの直接呼び出し

推奨:

- UIからServer ActionまたはRoute Handlerを呼ぶ
- サーバー側でCookieから匿名ユーザーIDを取得する
- 匿名ユーザーIDをハッシュ化する
- Supabase RPCを呼び出す
- 結果をクライアントへ返す

### 更新リクエスト案

```ts
type UpdateBoardInput = {
  message: string;
  nickname?: string;
};
```

### 更新レスポンス案

```ts
type UpdateBoardResponse =
  | {
      success: true;
      board: Board;
      nextEditableAt: string;
    }
  | {
      success: false;
      code:
        | "VALIDATION_ERROR"
        | "EDIT_COOLDOWN_ACTIVE"
        | "BOARD_NOT_FOUND"
        | "UNKNOWN_ERROR";
      message: string;
      fieldErrors?: {
        message?: string[];
        nickname?: string[];
      };
      nextEditableAt?: string;
    };
```

---

## 9. ディレクトリ構成案

Next.js App Routerを前提とします。

```text
boarda/
├── app/
│   ├── api/
│   │   └── board/
│   │       └── route.ts
│   ├── error.tsx
│   ├── globals.css
│   ├── layout.tsx
│   ├── loading.tsx
│   ├── not-found.tsx
│   └── page.tsx
├── components/
│   ├── board/
│   │   ├── Board.tsx
│   │   ├── BoardMessage.tsx
│   │   ├── BoardMeta.tsx
│   │   ├── Countdown.tsx
│   │   ├── EditForm.tsx
│   │   └── EditStatus.tsx
│   └── ui/
│       ├── Button.tsx
│       ├── FormError.tsx
│       ├── Input.tsx
│       └── Textarea.tsx
├── features/
│   └── board/
│       ├── actions/
│       │   └── updateBoard.ts
│       ├── hooks/
│       │   ├── useBoardRealtime.ts
│       │   └── useCountdown.ts
│       ├── schemas/
│       │   └── boardSchema.ts
│       └── types/
│           └── board.ts
├── lib/
│   ├── anonymous-user/
│   │   ├── createAnonymousId.ts
│   │   ├── getAnonymousId.ts
│   │   └── hashAnonymousId.ts
│   └── supabase/
│       ├── client.ts
│       ├── middleware.ts
│       └── server.ts
├── supabase/
│   ├── migrations/
│   └── seed.sql
├── tests/
│   ├── e2e/
│   ├── integration/
│   └── unit/
├── .env.example
├── README.md
├── DEVELOPMENT_SPEC.md
├── package.json
└── tsconfig.json
```

注意:

- 実際のディレクトリ構成は、プロジェクト規模に合わせて簡略化してよい
- 1ファイルしか存在しない概念のために深い階層を作りすぎない
- `features/board`と`components/board`の責務が重複する場合は統合する
- Codexは既存構成がある場合、既存構成を優先する

---

## 10. コンポーネント設計案

## 10.1 Server Component

### `app/page.tsx`

責務:

- 初期掲示板データ取得
- 編集可否情報取得
- Client Componentへ初期値を渡す
- ページメタデータ設定

## 10.2 Client Component

### `Board`

責務:

- 掲示板表示全体の状態管理
- Realtime更新の反映
- 編集成功後の表示同期

### `EditForm`

責務:

- 入力値管理
- クライアントバリデーション
- 更新リクエスト
- 送信中状態
- エラー表示

### `Countdown`

責務:

- `nextEditableAt`をもとに残り時間を表示
- 0秒到達時に編集可能状態へ切り替える
- タブがバックグラウンドから復帰した際に時刻を再計算する

### `useBoardRealtime`

責務:

- Supabase Realtime購読
- 更新イベントの受信
- 購読解除
- 多重購読防止
- 接続状態の管理

---

## 11. 状態管理

### 方針

- MVPではRedux等のグローバル状態管理ライブラリを導入しない
- ページ内のReact stateで管理する
- サーバーデータ管理ライブラリも、必要性が明確になるまでは導入しない
- Realtimeイベント受信後は、表示中のBoard stateを更新する
- サーバー側の値を正として扱う

### 主な状態

```ts
type BoardPageState = {
  board: Board | null;
  editPermission: EditPermission;
  isSubmitting: boolean;
  realtimeStatus: "connecting" | "connected" | "disconnected" | "error";
  successMessage: string | null;
  errorMessage: string | null;
};
```

---

## 12. バリデーション

### クライアント側

目的:

- 操作性向上
- 即時フィードバック

### サーバー側

目的:

- 不正リクエスト防止
- クライアント改ざん対策

### データベース側

目的:

- 最終防衛線
- データ整合性の保証

### バリデーションルール案

```ts
const BOARD_LIMITS = {
  messageMaxLength: 280, // TODO: 確定
  nicknameMaxLength: 20, // TODO: 確定
  cooldownSeconds: 300,
} as const;
```

同じ値を複数ファイルへ直接記述せず、可能な範囲で定数を一元管理します。ただし、データベース側の制約は別途SQLにも定義します。

---

## 13. エラーハンドリング

### 想定エラー

- 初期データ取得失敗
- Realtime接続失敗
- 更新通信失敗
- 入力値不正
- 編集制限中
- 更新競合
- Supabase設定不足
- 環境変数不足
- 予期しないサーバーエラー

### 表示方針

- ユーザーが対応できるエラーは、具体的な行動を示す
- 内部エラーの詳細やスタックトレースを画面へ表示しない
- 編集制限中の場合は、次に編集できる時刻または残り時間を表示する
- 通信エラーの場合は再試行できるようにする
- 致命的エラーではエラーバウンダリを使用する

### ログ方針

- 開発環境では原因追跡に必要な情報を出力する
- 本番環境では個人情報やシークレットをログに含めない
- 匿名ユーザーIDの生値をログへ出力しない
- 将来的にSentry等を導入可能な構造にする

---

## 14. セキュリティ要件

- SupabaseのService Role Keyをクライアントへ渡さない
- 環境変数をGitへコミットしない
- `.env.example`にはキー名だけを記載する
- ユーザー入力をHTMLとして描画しない
- `dangerouslySetInnerHTML`を使用しない
- 更新制限をクライアント側だけで実装しない
- DBの直接UPDATEを許可しない
- RLSを有効化する
- RPCの権限を必要最小限にする
- 匿名ユーザー識別子を安全に扱う
- Cookieには適切な属性を設定する
- CSRF対策が必要な構成か確認する
- リクエストサイズを制限する
- 将来的な荒らし対策を考慮する
- 依存パッケージの追加を最小限にする

---

## 15. パフォーマンス要件

- 初期表示時に不要なJavaScriptを増やさない
- Server Componentを活用する
- Realtime購読は必要なチャンネルだけに限定する
- 不要な再レンダリングを避ける
- カウントダウンのためにページ全体を毎秒再レンダリングしない
- Supabaseクライアントをコンポーネント再描画ごとに生成しない
- Realtime購読を多重登録しない
- Lighthouseで重大な問題がないことを確認する

---

## 16. SEO・メタデータ

### 必須項目

- `title`
- `description`
- OGPタイトル
- OGP説明
- OGP画像
- favicon
- robots設定
- canonical URL

### 検討事項

- 掲示板内容を検索エンジンへインデックスさせるか
- ユーザー投稿内容をOGPへ含めるか
- 荒らし投稿が検索結果へ残るリスク
- MVPでは`noindex`とするか

初期方針: `TODO`

---

## 17. 環境変数

`.env.example`例:

```bash
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
ANONYMOUS_ID_HASH_SECRET=
NEXT_PUBLIC_APP_URL=
```

### ルール

- `NEXT_PUBLIC_`付きの値は公開される前提で扱う
- Service Role Keyには`NEXT_PUBLIC_`を付けない
- ハッシュ用シークレットをクライアントへ公開しない
- 環境変数が不足している場合、分かりやすいエラーを出す
- 本番・プレビュー・ローカル環境で値を分ける

---

## 18. テスト方針

## 18.1 単体テスト

対象候補:

- 入力値バリデーション
- 残り時間計算
- 日時フォーマット
- エラー変換
- 匿名ユーザーIDのハッシュ処理
- 編集可能判定

## 18.2 結合テスト

対象候補:

- 掲示板取得処理
- 更新API
- 編集制限
- RPC
- RLS
- DB制約

## 18.3 E2Eテスト

最低限のシナリオ:

1. ページを開く
2. 現在の掲示板が表示される
3. メッセージとニックネームを入力する
4. 更新する
5. 更新内容が表示される
6. 更新直後は再編集できない
7. 別ブラウザ相当のセッションへリアルタイム反映される
8. 5分経過後に再編集できる

### 時刻依存テスト

- 実際に5分待つテストは避ける
- テスト環境ではクールダウン時間を設定可能にするか、時刻をモックする
- 本番コードへテスト専用の脆弱な迂回処理を残さない

---

## 19. 完了条件

各タスクは以下を満たした場合に完了とします。

- 仕様を満たしている
- TypeScriptエラーがない
- Lintエラーがない
- ビルドが成功する
- 関連テストが通る
- エラー状態が考慮されている
- スマートフォン表示を確認している
- キーボード操作を確認している
- セキュリティ上の重大な問題がない
- 不要なデバッグコードが残っていない
- 変更内容がドキュメントへ反映されている

### 推奨確認コマンド

```bash
pnpm run lint
pnpm run typecheck
pnpm run test
pnpm run build
```

存在しないスクリプトは、プロジェクト方針に応じて追加または省略します。

---

## 20. 開発ロードマップ

## Phase 0: 要件確定

- [ ] メッセージ最大文字数を決める
- [ ] ニックネーム最大文字数を決める
- [ ] 改行可否を決める
- [ ] 匿名表示方法を決める
- [ ] 履歴保存の有無を決める
- [ ] スタイリング手法を決める
- [ ] デプロイ先を決める
- [ ] `noindex`方針を決める
- [ ] 匿名ユーザー識別方式を決める

## Phase 1: プロジェクト初期設定

- [ ] Next.jsプロジェクトを作成する
- [ ] TypeScript設定を確認する
- [ ] ESLintを設定する
- [ ] フォーマッターを設定する
- [ ] `.env.example`を作成する
- [ ] Supabaseプロジェクトを作成する
- [ ] Supabaseクライアントを設定する
- [ ] READMEを更新する

## Phase 2: データベース

- [ ] `boards`テーブルを作成する
- [ ] 初期掲示板レコードを作成する
- [ ] `editor_cooldowns`テーブルを作成する
- [ ] 必要に応じて`board_histories`を作成する
- [ ] 制約とインデックスを作成する
- [ ] RLSを設定する
- [ ] 更新用RPCを作成する
- [ ] SQLマイグレーションを保存する

## Phase 3: 閲覧機能

- [ ] 掲示板取得処理を実装する
- [ ] 掲示板表示UIを作成する
- [ ] ローディング状態を作成する
- [ ] 空状態を作成する
- [ ] エラー状態を作成する
- [ ] 日時表示を実装する

## Phase 4: 匿名ユーザー識別

- [ ] 匿名ユーザーID発行処理を実装する
- [ ] Cookie保存を実装する
- [ ] サーバー側取得を実装する
- [ ] ハッシュ処理を実装する
- [ ] ページ再読み込み後の識別を確認する
- [ ] 別タブでの識別を確認する

## Phase 5: 編集機能

- [ ] 編集フォームを作成する
- [ ] クライアントバリデーションを実装する
- [ ] サーバーバリデーションを実装する
- [ ] 更新処理を実装する
- [ ] 多重送信を防止する
- [ ] 成功・失敗表示を実装する

## Phase 6: 編集制限

- [ ] DB側の5分制限を実装する
- [ ] 編集可否取得を実装する
- [ ] カウントダウンを実装する
- [ ] 0秒時の状態切替を実装する
- [ ] 更新競合をテストする
- [ ] API直接呼び出しでも制限されることを確認する

## Phase 7: リアルタイム更新

- [ ] Supabase Realtimeを有効化する
- [ ] 更新イベントを購読する
- [ ] 表示へ反映する
- [ ] 購読解除を実装する
- [ ] 多重購読を防止する
- [ ] 再接続時の同期方法を確認する

## Phase 8: 品質改善

- [ ] レスポンシブ対応
- [ ] アクセシビリティ確認
- [ ] エラーハンドリング改善
- [ ] セキュリティ確認
- [ ] テスト追加
- [ ] パフォーマンス確認
- [ ] メタデータ設定
- [ ] OGP・favicon設定

## Phase 9: デプロイ

- [ ] 本番環境変数を設定する
- [ ] Supabase本番設定を確認する
- [ ] デプロイする
- [ ] 本番でRealtimeを確認する
- [ ] 本番で編集制限を確認する
- [ ] エラーログを確認する
- [ ] READMEへ本番URLを追加する

---

## 21. Codexへ依頼する際のタスク記述テンプレート

以下をコピーし、タスクごとに内容を書き換えて使用します。

```md
# タスク

## 目的

<!-- この作業で何を実現したいか -->

## 対象

<!-- 対象画面、機能、ファイル、ディレクトリ -->

## 実装要件

- 
- 
- 

## 実装しないこと

- 
- 
- 

## 参照する仕様

- `DEVELOPMENT_SPEC.md` の「」セクション
- 

## 受け入れ条件

- [ ] 
- [ ] 
- [ ] 

## 制約

- 既存の命名規則を維持する
- 不要なライブラリを追加しない
- スコープ外のリファクタリングを行わない
- セキュリティ上重要な判定をクライアント側だけで行わない

## 実行する確認

- [ ] `pnpm run lint`
- [ ] `pnpm run typecheck`
- [ ] `pnpm run test`
- [ ] `pnpm run build`

## 作業完了時の報告内容

1. 変更した内容
2. 変更したファイル
3. 実行した確認コマンドと結果
4. 未解決事項
5. 次に行うべき作業
```

---

## 22. Codex向け初回実装プロンプト例

```md
このリポジトリのBoardaを開発してください。

最初に以下を行ってください。

1. リポジトリ全体を確認する
2. `DEVELOPMENT_SPEC.md`を読む
3. 現在の実装状況を整理する
4. 仕様と既存コードの差分を整理する
5. 実装を小さなタスクへ分割する
6. 実装順序を提案する

この時点では、まだ大規模な実装を開始しないでください。

以下を報告してください。

- 現在のディレクトリ構成
- 使用されている技術とバージョン
- 既に実装済みの内容
- 未実装の内容
- 仕様上の未確定事項
- セキュリティ上の注意点
- 推奨する実装順序
- 最初に着手すべき1タスク

重要事項:

- 本仕様書を優先してください
- 不明点を勝手に重要仕様として確定しないでください
- 既存コードがある場合は、既存の設計を尊重してください
- スコープ外の変更は行わないでください
```

---

## 23. Codex向け実装ルールファイル案

必要に応じて、以下の内容をリポジトリ直下の`AGENTS.md`として分離します。

```md
# AGENTS.md

## Project

This repository contains Boarda, a single-board realtime message application.

## Required reading

Before making changes, read:

- `DEVELOPMENT_SPEC.md`
- `README.md`
- Relevant source files
- Relevant Supabase migrations

## Rules

- Use TypeScript.
- Preserve the existing project structure and naming conventions.
- Do not introduce dependencies without a clear reason.
- Do not perform unrelated refactoring.
- Keep changes small and focused.
- Never expose Supabase service-role credentials to the client.
- Do not enforce cooldown rules only in the browser.
- Treat the database or server result as the source of truth.
- Validate user input on the client, server, and database where appropriate.
- Do not use `dangerouslySetInnerHTML` for user-generated content.
- Clean up Supabase Realtime subscriptions.
- Add or update tests when behavior changes.
- Update documentation when specifications or setup steps change.

## Required checks

Run the available checks before completing work:

```bash
pnpm run lint
pnpm run typecheck
pnpm run test
pnpm run build
```

If a command does not exist, report that fact instead of pretending it passed.

## Completion report

Report:

1. Summary
2. Changed files
3. Tests and checks performed
4. Known limitations
5. Recommended next task
```

---

## 24. 未確定事項

実装前に、以下を順番に確定します。

| ID | 項目 | 現在の候補 | 決定 |
|---|---|---|---|
| TBD-001 | メッセージ最大文字数 | 140 / 280 / 500 | 未定 |
| TBD-002 | ニックネーム最大文字数 | 20 / 30 / 50 | 未定 |
| TBD-003 | メッセージの改行 | 許可 / 不許可 | 未定 |
| TBD-004 | ニックネーム未入力時 | 非表示 / 匿名表示 | 未定 |
| TBD-005 | 履歴保存 | 保存する / 保存しない | 未定 |
| TBD-006 | スタイリング | CSS Modules / Tailwind CSS / その他 | 未定 |
| TBD-007 | 更新確認ダイアログ | あり / なし | 未定 |
| TBD-008 | 初期メッセージ | 固定文言 / 空状態 | 未定 |
| TBD-009 | デプロイ先 | Vercel / その他 | 未定 |
| TBD-010 | 検索エンジン | index / noindex | 未定 |
| TBD-011 | 匿名ID保存方法 | Cookie / その他 | 未定 |
| TBD-012 | 不正利用対策 | IDのみ / CAPTCHA等 | 未定 |
| TBD-013 | Realtime切断表示 | 表示する / 表示しない | 未定 |
| TBD-014 | タイムゾーン表示 | ローカル / 日本時間固定 | 未定 |
| TBD-015 | UIデザイン | 別途Figma / 実装しながら決定 | 未定 |

---

## 25. 変更履歴

| 日付 | バージョン | 変更内容 | 更新者 |
|---|---|---|---|
| YYYY-MM-DD | 0.1.0 | 初版作成 |  |
