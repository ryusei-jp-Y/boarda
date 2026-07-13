"use client";

export default function Error({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="state-page">
      <div className="aurora" aria-hidden="true">
        <span className="aurora__blob aurora__blob--1" />
        <span className="aurora__blob aurora__blob--2" />
        <span className="aurora__blob aurora__blob--3" />
      </div>
      <div className="panel state-page__panel">
        <p className="overline">System notice</p>
        <h1>エラーが発生しました</h1>
        <p>時間をおいて再度お試しください。</p>
        <button
          className="btn btn--primary"
          type="button"
          onClick={reset}
        >
          再試行
        </button>
      </div>
    </main>
  );
}
