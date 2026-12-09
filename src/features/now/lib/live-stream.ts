import "server-only";
import { dataFile, readJsonFile } from "@/shared/server/data-file";

// /radar 的直播結構化資料（2026-12-08）。Google 的 Live 標籤要 VideoObject＋BroadcastEvent(isLiveBroadcast)，
// 必填：name、thumbnailUrl、uploadDate，另外要有影片本身（embedUrl）與 startDate。
// 這些只有「那一場直播的影片 ID 與開始時間」才給得出來，頻道的 /live 網址不是影片、也不能用爬頁面的方式猜（直播不在時會抓到別的影片）。
// 直播結束後在檔案補 endDate（Google 要求結束的直播帶 endDate，否則會一直當成進行中）。
// 所以資料放 data/radar-live-stream.json（{ videoId, startDate }，ISO 8601，站長開新直播時更新），沒有檔案或欄位不對就不輸出，不編。
// 不放位置、涵蓋範圍（見 RadarView 的隱私說明）。

interface StreamFile {
  videoId?: unknown;
  startDate?: unknown;
  endDate?: unknown;
}

const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;

/** 純函式：檔案內容 → JSON-LD；欄位缺或格式不對回 null */
export function buildLiveJsonLd(file: StreamFile | null, en: boolean, pageUrl: string): Record<string, unknown> | null {
  if (!file || typeof file.videoId !== "string" || !VIDEO_ID.test(file.videoId)) return null;
  if (typeof file.startDate !== "string" || Number.isNaN(Date.parse(file.startDate))) return null;
  const id = file.videoId;
  const end = typeof file.endDate === "string" && !Number.isNaN(Date.parse(file.endDate)) ? new Date(file.endDate).toISOString() : null;
  return {
    "@context": "https://schema.org",
    "@type": "VideoObject",
    name: en ? "24-hour live ADS-B aircraft radar" : "24 小時 ADS-B 飛機雷達直播",
    description: en
      ? "A 24-hour YouTube live stream of aircraft received by a home ADS-B receiver, drawn on a map with live counts."
      : "家裡自架 ADS-B 接收器收到的飛機，畫在地圖上的 24 小時 YouTube 直播，附即時架數。",
    thumbnailUrl: [`https://i.ytimg.com/vi/${id}/maxresdefault.jpg`, `https://i.ytimg.com/vi/${id}/hqdefault.jpg`],
    uploadDate: new Date(file.startDate).toISOString(),
    embedUrl: `https://www.youtube.com/embed/${id}`,
    url: pageUrl,
    // 直播進行中不寫 endDate；檔案有 endDate（直播已結束）才帶出
    publication: { "@type": "BroadcastEvent", isLiveBroadcast: true, startDate: new Date(file.startDate).toISOString(), ...(end ? { endDate: end } : {}) },
  };
}

export const loadLiveJsonLd = (en: boolean, pageUrl: string) =>
  buildLiveJsonLd(readJsonFile<StreamFile>(dataFile("RADAR_LIVE_STREAM_FILE", "radar-live-stream.json")), en, pageUrl);
