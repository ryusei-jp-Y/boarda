export default function Loading() {
  return (
    <main className="state-page">
      <div className="aurora" aria-hidden="true">
        <span className="aurora__blob aurora__blob--1" />
        <span className="aurora__blob aurora__blob--2" />
        <span className="aurora__blob aurora__blob--3" />
      </div>
      <div className="panel state-page__panel" role="status" aria-live="polite">
        <span className="spinner" aria-hidden="true" />
        <p>Boardaを読み込み中です。</p>
      </div>
    </main>
  );
}
