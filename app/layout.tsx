import type { Metadata } from "next";
import { Inter, Noto_Sans_JP } from "next/font/google";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const notoSansJp = Noto_Sans_JP({
  variable: "--font-noto-sans-jp",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Boarda",
  description: "ひとつだけの掲示板をリアルタイムに貼り替えるWebサービス",
  robots: {
    index: false,
    follow: false,
  },
  openGraph: {
    title: "Boarda",
    description: "ひとつだけの掲示板をリアルタイムに貼り替えるWebサービス",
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
      <body
        className={`${inter.variable} ${notoSansJp.variable}`}
      >
        {children}
      </body>
    </html>
  );
}
