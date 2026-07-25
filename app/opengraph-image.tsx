import { ImageResponse } from "next/og";

export const alt = "Boardaの掲示板に3枚の紙が貼られている画面";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const papers = [
  {
    left: 250,
    top: 120,
    width: 260,
    height: 170,
    background: "#fdfdf9",
    text: "ここは、みんなで使う\n一枚の掲示板です。",
  },
  {
    left: 610,
    top: 220,
    width: 270,
    height: 180,
    background: "#f0f2f2",
    text: "右下の「投稿」から、\n紙を書いてみてください。",
  },
  {
    left: 380,
    top: 365,
    width: 350,
    height: 210,
    background: "#fdfdf9",
    text: "好きな場所へ。\nほかの紙の上でも大丈夫です。",
  },
];

export default function OpenGraphImage() {
  return new ImageResponse(
    <div
      style={{
        position: "relative",
        display: "flex",
        width: "100%",
        height: "100%",
        color: "#303332",
        background: "#e7e8e6",
        fontFamily: "sans-serif",
      }}
    >
      <div
        style={{
          position: "absolute",
          left: 42,
          bottom: 32,
          display: "flex",
          fontFamily: "serif",
          fontSize: 24,
        }}
      >
        Boarda
      </div>
      {papers.map((paper) => (
        <div
          key={paper.text}
          style={{
            position: "absolute",
            left: paper.left,
            top: paper.top,
            display: "flex",
            width: paper.width,
            height: paper.height,
            padding: "38px 24px 22px",
            flexDirection: "column",
            justifyContent: "space-between",
            whiteSpace: "pre-wrap",
            background: paper.background,
            border: "1px solid rgba(48,51,50,.18)",
            boxShadow: "0 10px 24px rgba(30,34,31,.12)",
            fontSize: 20,
            lineHeight: 1.55,
          }}
        >
          <div style={{ position: "absolute", top: 12, left: 18, display: "flex", width: 8, height: 4, borderRadius: 10, background: "#444745" }} />
          <div style={{ position: "absolute", top: 12, right: 18, display: "flex", width: 8, height: 4, borderRadius: 10, background: "#444745" }} />
          <div style={{ display: "flex" }}>{paper.text}</div>
          <div style={{ display: "flex", color: "#616563", fontSize: 14 }}>Boarda</div>
        </div>
      ))}
    </div>,
    size,
  );
}
