import type { ViewModel } from "@/components/admin/AdminView";
import { readYoutube, readYoutubeReferrals, viewDeltas } from "@/lib/stats/youtube";

const nf = new Intl.NumberFormat("zh-TW");

/** YouTube Analytics 流量來源代碼 → 中文（沒列到的顯示原代碼） */
export const SOURCE_NAMES: Record<string, string> = {
  YT_SEARCH: "YouTube 搜尋", SUGGESTED_VIDEO: "推薦影片", BROWSE: "首頁／瀏覽", SHORTS: "短片動態", EXT_URL: "外部網站",
  NOTIFICATION: "通知", SUBSCRIBER: "訂閱內容", YT_CHANNEL: "頻道頁", PLAYLIST: "播放清單", YT_OTHER_PAGE: "YouTube 其他頁面",
  END_SCREEN: "結尾畫面", HASHTAGS: "主題標籤", LIVE_REDIRECT: "直播轉址", NO_LINK_OTHER: "其他／直接", RELATED_VIDEO: "相關影片",
  ADVERTISING: "廣告", ANNOTATION: "註解", CAMPAIGN_CARD: "資訊卡", SOUND_PAGE: "音樂頁", PROMOTED: "推廣", NO_LINK_EMBEDDED: "嵌入播放",
};
export const fmtDur = (sec: number) => (sec >= 60 ? `${Math.floor(sec / 60)} 分 ${Math.round(sec % 60)} 秒` : `${Math.round(sec)} 秒`);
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
  const an = yt.analytics;
  const anByVideo = new Map((an?.videos ?? []).map((v) => [v.id, v]));
  const tiles: ViewModel["tiles"] = [
    { label: "訂閱", value: yt.channel.subs === null ? "已隱藏" : nf.format(yt.channel.subs), tone: "info", sub: "YouTube 只給三位有效數字" },
    { label: "總觀看", value: nf.format(yt.channel.views), tone: "info" },
    { label: "影片", value: nf.format(yt.channel.videos) },
    { label: "較昨天新增觀看", value: week >= 0 ? `+${nf.format(week)}` : nf.format(week), tone: week > 0 ? "ok" : "muted" },
    { label: "近 14 天導流到網站", value: nf.format(refTotal), tone: refTotal > 0 ? "ok" : "muted", sub: "工作階段" },
  ];
  if (an) {
    const net = an.totals.subsGained - an.totals.subsLost;
    tiles.push(
      { label: "近 28 天觀看時間", value: `${nf.format(Math.round(an.totals.minutes / 60))} 小時`, tone: "info", sub: `${an.range.start} ～ ${an.range.end}` },
      { label: "平均觀看長度", value: fmtDur(an.totals.avgViewSec), sub: `看完約 ${Math.round(an.totals.avgViewPct)}%` },
      { label: "訂閱淨增（28 天）", value: net >= 0 ? `+${nf.format(net)}` : nf.format(net), tone: net > 0 ? "ok" : "muted" },
    );
    if (an.impressions) tiles.push({ label: "縮圖點閱率", value: an.impressions.ctr === null ? "—" : `${an.impressions.ctr.toFixed(1)}%`, sub: `曝光 ${nf.format(an.impressions.count)} 次` });
  }

  const blocks: ViewModel["blocks"] = [
    { kind: "series", title: "總觀看（每小時）", en: "Views", points: yt.hourly.map((h) => [h.t, h.views]), unit: "" },
    refSeries,
  ];
  if (an) {
    blocks.push(
      {
        kind: "series",
        title: "每天觀看時間（分鐘，近 28 天）",
        en: "Watch time",
        points: an.daily.map((d) => [new Date(`${d.date}T12:00:00+08:00`).getTime(), d.minutes] as [number, number]),
        unit: "",
      },
      {
        kind: "share",
        title: "觀眾從哪裡來（近 28 天觀看）",
        en: "Traffic sources",
        entries: an.sources.map((s) => [SOURCE_NAMES[s.type] ?? s.type, s.views] as [string, number]),
        total: an.sources.reduce((n, s) => n + s.views, 0),
        note: "「短片動態」是 Shorts 往下滑推給你的人，「推薦影片」是看完別支影片後推過來的。",
      },
    );
  }
  blocks.push({
    kind: "log",
    title: "每支影片",
    en: "Videos",
    rows: yt.videos.slice(0, 30).map((v) => {
      const d = deltas[v.id];
      const a = anByVideo.get(v.id);
      const extra = a ? `・平均看 ${fmtDur(a.avgViewSec)}（${Math.round(a.avgViewPct)}%）` : "";
      return {
        time: v.publishedAt.slice(0, 10),
        text: `${v.title}${v.durationSec > 0 && v.durationSec <= 180 ? "（短片）" : ""} — 觀看 ${nf.format(v.views)}${d === null ? "" : `（${d >= 0 ? "+" : ""}${nf.format(d)}）`}・讚 ${nf.format(v.likes)}・留言 ${nf.format(v.comments)}${extra}　${ytLink(v.id)}`,
      };
    }),
    limit: 15,
    empty: "頻道還沒有影片。",
  });
  const status: [string, string][] = [
    ["頻道", `${yt.channel.title} ${yt.channel.handle}`],
    ["上次更新", yt.lastError ? `${fetched}（之後一次更新失敗：${yt.lastError.message}）` : fetched],
  ];
  if (an) {
    status.push(["Analytics", `${an.range.start} ～ ${an.range.end}（YouTube 的資料晚 1～3 天）${yt.analyticsError ? `；之後一次更新失敗：${yt.analyticsError.message}` : ""}`]);
    if (!an.impressions) status.push(["縮圖點閱率", "YouTube 沒有提供這個頻道的數字（API 不一定給）"]);
  } else {
    status.push(["Analytics", yt.analyticsError ? `失敗：${yt.analyticsError.message}` : "還沒授權：觀看時間、流量來源、平均觀看長度要先跑 node scripts\\youtube-auth.js（步驟在那支檔案開頭）"]);
  }
  blocks.push({ kind: "facts", title: "資料狀態", en: "Status", rows: status });
  return { tiles, blocks };
}
