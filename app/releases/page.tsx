import type { Metadata } from "next";
import Link from "next/link";
import { CURRENT_VERSION, RELEASE_NOTES } from "@/lib/releases";

export const metadata: Metadata = {
  title: "リリースノート | Boarda",
  description: "Boardaのバージョンごとの変更内容とお知らせ。",
};

export default function ReleasesPage() {
  return (
    <main className="document-page">
      <div className="document-shell">
        <Link className="document-back" href="/">
          ← Boardaへ戻る
        </Link>
        <article>
          <h1>リリースノート</h1>
          <p>現在のバージョン: v{CURRENT_VERSION}</p>

          {RELEASE_NOTES.map((release) => (
            <section className="release-entry" key={release.version}>
              <header className="release-entry__header">
                <div>
                  <p className="release-entry__version">v{release.version}</p>
                  <h2>{release.title}</h2>
                </div>
                <time dateTime={release.releasedAt}>
                  {release.releasedAtLabel}
                </time>
              </header>

              <p>{release.summary}</p>

              <h3>主な内容</h3>
              <ul>
                {release.highlights.map((highlight) => (
                  <li key={highlight}>{highlight}</li>
                ))}
              </ul>

              <h3>このバージョンについて</h3>
              <ul>
                {release.notes.map((note) => (
                  <li key={note}>{note}</li>
                ))}
              </ul>
            </section>
          ))}
        </article>
      </div>
    </main>
  );
}
