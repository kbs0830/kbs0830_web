import { NextResponse, connection } from "next/server";
import { cached } from "@/shared/server/live-cache";
import { spotifyBlockedUntil, spotifyConfigured, spotifyGet } from "@/features/now/lib/spotify";

// 正在聽（Spotify）。前端 SpotifyNowPlaying 每分鐘輪詢；沒金鑰、換不到 token、Spotify 打不到或被限流都回 {isPlaying:false}，元件就不顯示。
// 伺服器端快取（2026-12-01 被 Spotify 限流、429 約 4.6 小時之後加的）：不管幾個訪客、E2E 一次開多少頁，
// 「正在播放」一分鐘最多問 Spotify 一次、「最近播放」5 分鐘一次；token 快取跟 429 暫停在 features/now/lib/spotify.ts。

interface SpotifyArtist {
  name: string;
}

interface SpotifyTrack {
  name: string;
  artists: SpotifyArtist[];
  album: { images: { url: string }[] };
  external_urls: { spotify: string };
}

interface NowPlaying {
  isPlaying: boolean;
  title?: string;
  artist?: string;
  albumArt?: string;
  url?: string;
}

const NOW_TTL = 60_000;
const RECENT_TTL = 5 * 60_000;

function toPayload(track: SpotifyTrack, isPlaying: boolean): NowPlaying {
  return {
    isPlaying,
    title: track.name,
    artist: track.artists?.map((a) => a.name).join(", ") ?? "",
    albumArt: track.album?.images?.at(-1)?.url ?? track.album?.images?.[0]?.url,
    url: track.external_urls?.spotify,
  };
}

/** 最近播放的一首（沒在播放時才用）：5 分鐘問一次 */
async function loadRecent(): Promise<NowPlaying | null> {
  const c = await cached(
    "spotify:recent",
    RECENT_TTL,
    async () => {
      const data = (await (await spotifyGet("me/player/recently-played?limit=1")).json()) as { items?: { track?: SpotifyTrack }[] };
      const track = data?.items?.[0]?.track;
      if (!track) throw new Error("Spotify 最近播放沒有資料");
      return toPayload(track, false);
    },
    { failRetryMs: RECENT_TTL },
  );
  return c?.value ?? null;
}

async function loadNowPlaying(): Promise<NowPlaying> {
  const c = await cached(
    "spotify:now-playing",
    NOW_TTL,
    async (): Promise<NowPlaying> => {
      const res = await spotifyGet("me/player/currently-playing");
      if (res.status === 200) {
        const data = (await res.json()) as { item?: SpotifyTrack; is_playing?: boolean };
        if (data?.item) return toPayload(data.item, Boolean(data.is_playing));
      }
      // 204（沒在播放）或在播 podcast（item 是 null）→ 最近播放
      return (await loadRecent()) ?? { isPlaying: false };
    },
    { failRetryMs: NOW_TTL },
  );
  if (!c) return { isPlaying: false };
  // 重抓失敗（限流、斷線）時給的是上一次的資料：歌照樣顯示，但不能再說「正在聽」
  return c.stale ? { ...c.value, isPlaying: false } : c.value;
}

export async function GET() {
  // 2026-12-01：原本沒有這行，靠 fetch(no-store) 才變成每次即時；build 環境沒有 Spotify 金鑰時整條會被預先產生成固定的 {isPlaying:false}。
  // CLAUDE.md：API GET 開頭一定 await connection()
  await connection();
  if (!spotifyConfigured()) return NextResponse.json({ isPlaying: false });
  const body = await loadNowPlaying();
  // 被限流暫停中：標頭寫暫停到什麼時候（只有時間，沒有其他資訊），curl -sI 就能確認暫停有沒有生效
  const paused = spotifyBlockedUntil();
  return NextResponse.json(body, paused ? { headers: { "x-spotify-paused-until": new Date(paused).toISOString() } } : undefined);
}
