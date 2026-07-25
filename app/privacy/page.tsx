import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "プライバシー | Boarda",
  description: "Boardaにおける匿名識別子と投稿データの取り扱いについて。",
};

export default function PrivacyPage() {
  return (
    <main className="document-page">
      <div className="document-shell">
        <Link className="document-back" href="/">← Boardaへ戻る</Link>
        <article>
          <h1>プライバシー</h1>
          <p>最終更新日: 2026年7月21日</p>

          <h2>収集する情報</h2>
          <p>
            Boardaは、投稿内容、ニックネーム、紙の色・サイズ・位置、投稿日時を保存します。アカウント、プロフィール、IPアドレスの履歴は作成しません。
          </p>

          <h2>匿名識別とCookie</h2>
          <p>
            投稿間隔の制限、自己通報の防止、モデレーションのため、ブラウザに匿名識別Cookieを保存します。CookieはHttpOnly、SameSite=Laxとして扱い、最終利用から30日間有効です。識別子そのものはデータベースへ保存せず、秘密鍵で作成したハッシュだけを照合に使います。広告、アクセス解析、行動追跡には使用しません。
          </p>

          <h2>端末内に保存する情報</h2>
          <p>
            前回見ていた掲示板の位置、ニックネーム、紙の色、通報後に非表示にした投稿IDをブラウザのローカルストレージへ保存します。最終利用から30日を過ぎた情報はアプリの読み込み時に破棄します。
          </p>

          <h2>通報とモデレーション</h2>
          <p>
            通報時には対象投稿、匿名識別子のハッシュ、選択した理由、日時を保存します。管理者が投稿を削除した場合、本文とニックネームは保持せず、再発防止に必要な最小限の記録だけを30日間保持します。
          </p>

          <h2>保存期間</h2>
          <p>
            公開中の紙は最大100件です。上限を超えた古い投稿と関連通報は完全に削除されます。Boardaは投稿の永続保存を保証しません。
          </p>

          <h2>お問い合わせ</h2>
          <p>プライバシーまたは通報対応に関する窓口は、運営者の公式サイトで案内します。</p>
        </article>
      </div>
    </main>
  );
}
