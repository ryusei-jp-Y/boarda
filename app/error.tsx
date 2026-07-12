"use client";

export default function Error({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="min-h-screen bg-[#f3ead8] px-6 py-10 text-[#241b15]">
      <div className="mx-auto max-w-3xl border border-[#c59d67] bg-[#fffaf0] p-6">
        <h1 className="text-2xl font-black">エラーが発生しました</h1>
        <p className="mt-3 text-[#6b5140]">時間をおいて再度お試しください。</p>
        <button
          className="mt-5 border border-[#5d3824] bg-[#5d3824] px-4 py-2 font-bold text-white"
          type="button"
          onClick={reset}
        >
          再試行
        </button>
      </div>
    </main>
  );
}
