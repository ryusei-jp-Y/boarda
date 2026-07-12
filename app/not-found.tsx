import Link from "next/link";

export default function NotFound() {
  return (
    <main className="min-h-screen bg-[#f3ead8] px-6 py-10 text-[#241b15]">
      <div className="mx-auto max-w-3xl border border-[#c59d67] bg-[#fffaf0] p-6">
        <h1 className="text-2xl font-black">ページが見つかりません</h1>
        <Link className="mt-4 inline-block font-bold underline" href="/">
          掲示板へ戻る
        </Link>
      </div>
    </main>
  );
}
