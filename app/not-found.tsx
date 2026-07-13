import Link from "next/link";

export default function NotFound() {
  return (
    <main className="state-page">
      <div className="aurora" aria-hidden="true">
        <span className="aurora__blob aurora__blob--1" />
        <span className="aurora__blob aurora__blob--2" />
        <span className="aurora__blob aurora__blob--3" />
      </div>
      <div className="panel state-page__panel">
        <p className="overline">404 not found</p>
        <h1>ページが見つかりません</h1>
        <Link className="btn btn--primary" href="/">
          掲示板へ戻る
        </Link>
      </div>
    </main>
  );
}
