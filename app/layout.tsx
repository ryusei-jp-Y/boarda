import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://boarda.yamanari.dev"),
  title: "Boarda",
  description: "好きな場所に投稿できる、みんなの掲示板です。",
  icons: { icon: "/icon.svg" },
  openGraph: {
    title: "Boarda",
    description: "好きな場所に投稿できる、みんなの掲示板です。",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ja">
      <body>{children}</body>
    </html>
  );
}
