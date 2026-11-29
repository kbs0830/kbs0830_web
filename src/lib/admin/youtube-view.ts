import type { ViewModel } from "@/components/admin/AdminView";
import { readYoutube, readYoutubeReferrals, viewDeltas } from "@/lib/stats/youtube";

const nf = new Intl.NumberFormat("zh-TW");
const ytLink = (id: string) => `https://youtu.be/${id}`;

/** 站長後台 · YouTube（2026-11-29）：頻道數字、每支影片成效、YouTube 帶了多少人來網站。畫面用 AdminView 共用那一份 */
export function youtubeModel(now = new Date()): ViewModel {
  const refs = readYoutubeReferrals(14, now);
  const refTotal = refs.reduce((n, [, c]) => n + c, 0);
  const refSeries = {
    kind: "series" as const,
    title: "從 YouTube 來到網站（每天工作階段）",
    en: "YouTube → site",
    points: refs.map(([d, c]) => [new Date(`${d}T12:00:00+08:00`).getTime(), c] as [number, number]),
    unit: "",
  };

  const yt = readYoutube();
  if (!yt) {
    return {
      tiles: [{ label: "近 14 天 YouTube 導流", value: nf.format(refTotal), tone: "info", sub: "工作階段" }],
      blocks: [
        refSeries,
        {
          kind: "facts",
          title: "還沒連上 YouTube",
          en: "Setup",
          rows: [
            ["1", "Google Cloud 主控台 → 啟用「YouTube Data API v3」→ 憑證 → 建立「API 金鑰」（限制只能用這個 API）"],
            ["2", ".env.local 加兩行：YOUTUBE_API_KEY=金鑰、YOUTUBE_CHANNEL=@你的頻道代碼"],
            ["3", "手動跑一次 node scripts\\lib\\youtube.js；之後排程每小時自動更新"],
          ],
        },
      ],
    };
  }

  const deltas = viewDeltas(yt.history, yt.videos);
  const week = yt.videos.reduce((n, v) => n + (deltas[v.id] ?? 0), 0);
  const fetched = new Date(yt.fetchedAt).toLocaleString("zh-TW", { timeZone: "Asia/Taipei", hour12: false });
  return {
    tiles: [
      { label: "訂閱", value: yt.channel.subs === null ? "已隱藏" : nf.format(yt.channel.subs), tone: "info", sub: "YouTube 只給三位有效數字" },
      { label: "總觀看", value: nf.format(yt.channel.views), tone: "info" },
      { label: "影片", value: nf.format(yt.channel.videos) },
      { label: "較昨天新增觀看", value: week >= 0 ? `+${nf.format(week)}` : nf.format(week), tone: week > 0 ? "ok" : "muted" },
      { label: "近 14 天導流到網站", value: nf.format(refTotal), tone: refTotal > 0 ? "ok" : "muted", sub: "工作階段" },
    ],
    blocks: [
      { kind: "series", title: "總觀看（每小時）", en: "Views", points: yt.hourly.map((h) => [h.t, h.views]), unit: "" },
      refSeries,
      {
        kind: "log",
        title: "每支影片",
        en: "Videos",
        rows: yt.videos.slice(0, 30).map((v) => {
          const d = deltas[v.id];
          return {
            time: v.publishedAt.slice(0, 10),
            text: `${v.title}${v.durationSec > 0 && v.durationSec <= 180 ? "（短片）" : ""} — 觀看 ${nf.format(v.views)}${d === null ? "" : `（${d >= 0 ? "+" : ""}${nf.format(d)}）`}・讚 ${nf.format(v.likes)}・留言 ${nf.format(v.comments)}　${ytLink(v.id)}`,
          };
        }),
        limit: 15,
        empty: "頻道還沒有影片。",
      },
      {
        kind: "facts",
        title: "資料狀態",
        en: "Status",
        rows: [
          ["頻道", `${yt.channel.title} ${yt.channel.handle}`],
          ["上次更新", yt.lastError ? `${fetched}（之後一次更新失敗：${yt.lastError.message}）` : fetched],
          ["沒有的數字", "觀看時間、點閱率、流量來源要 YouTube Analytics API（需要站長授權），還沒接"],
        ],
      },
    ],
  };
}
