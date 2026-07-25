export const CURRENT_VERSION = "1.0.0";

export type ReleaseNote = {
  version: string;
  releasedAt: string;
  releasedAtLabel: string;
  title: string;
  summary: string;
  highlights: readonly string[];
  notes: readonly string[];
};

export const RELEASE_NOTES: readonly ReleaseNote[] = [
  {
    version: "1.0.0",
    releasedAt: "2026-07-25",
    releasedAtLabel: "2026年7月25日",
    title: "Boarda 正式リリース",
    summary:
      "一枚の共有掲示板へ、匿名で紙を重ねるように投稿できるBoardaの最初の正式版です。",
    highlights: [
      "4000 × 3000 pxの共有掲示板を、スクロール、ドラッグ、ピンチ、キーボード、ミニマップで移動できます。",
      "内容に応じて大きさが決まる紙を、掲示板上の好きな場所へ投稿できます。紙の色は白または薄いグレーから自動で選ばれます。",
      "最大100件の投稿を表示し、新しい投稿ほど前面へ重なります。",
      "ニックネームの右側に相対時刻を表示し、投稿カードを拡大せず紙のまま眺められる構成にしました。",
      "理由付き通報、端末単位の非表示、管理者による削除と一時的な投稿停止に対応しました。",
      "前回見ていた位置、ニックネーム、非表示にした投稿を端末内へ30日間保存します。",
    ],
    notes: [
      "投稿後に投稿者自身が内容を編集・削除する機能はありません。",
      "投稿は最大100件まで保持され、上限を超えると古い投稿から削除されます。",
      "投稿カード内に収まらない長文は省略され、クリックやタップによる拡大表示はありません。",
    ],
  },
];
