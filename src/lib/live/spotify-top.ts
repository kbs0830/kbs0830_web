import "server-only";
import { cached } from "@/lib/live/live-cache";

// Spotify「近 4 週最常聽」（TODO D9，2026-11-29）：/now 頁的一小塊。授權要有 user-top-read（scripts/spotify-get-refresh-token.js 加了）。
// Spotify 的 short_term 是「大約最近 4 週」，不是日曆月份，頁面上寫「近 4 週」。
// 伺服器去抓、存在記憶體 6 小時（排行榜不會一直變），訪客的瀏覽器不連 Spotify；沒授權、被拒絕就回 null，頁面不顯示這一塊。
// 只放歌手跟歌名，不放專輯圖、不放聽的時間。

export interface TopListening {
  artists: { name: string; url: string }[];
  tracks: { title: string; artist: string; url: string }[];
}

type SpotifyArtist = { name?: string; external_urls?: { spotify?: string } };
type SpotifyTrack = { name?: string; artists?: SpotifyArtist[]; external_urls?: { spotify?: string } };

/** 純函式：Spotify 兩支 top API 的回應 → 要顯示的資料；少於 1 筆就丟錯（不要把空資料存進快取） */
export function parseTop(artistsRaw: unknown, tracksRaw: unknown, n = 5): TopListening {
  const artists = ((artistsRaw as { items?: SpotifyArtist[] })?.items ?? [])
    .filter((a) => a.name && a.external_urls?.spotify)
    .slice(0, n)
    .map((a) => ({ name: a.name!, url: a.external_urls!.spotify! }));
  const tracks = ((tracksRaw as { items?: SpotifyTrack[] })?.items ?? [])
    .filter((t) => t.name && t.external_urls?.spotify)
    .slice(0, n)
    .map((t) => ({ title: t.name!, artist: (t.artists ?? []).map((a) => a.name).filter(Boolean).join(", "), url: t.external_urls!.spotify! }));
  if (artists.length === 0 && tracks.length === 0) throw new Error("Spotify top 沒有資料");
  return { artists, tracks };
}

async function accessToken(): Promise<string> {
  const { SPOTIFY_CLIENT_ID: id, SPOTIFY_CLIENT_SECRET: secret, SPOTIFY_REFRESH_TOKEN: refresh } = process.env;
  if (!id || !secret || !refresh) throw new Error("沒有設定 Spotify");
  const res = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: { Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString("base64")}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: refresh }),
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`Spotify token ${res.status}`);
  const token = ((await res.json()) as { access_token?: string }).access_token;
  if (!token) throw new Error("Spotify 沒給 access_token");
  return token;
}

export async function getTopListening(): Promise<TopListening | null> {
  const c = await cached(
    "spotify:top",
    6 * 3600_000,
    async () => {
      const headers = { Authorization: `Bearer ${await accessToken()}` };
      const get = async (kind: "artists" | "tracks") => {
        const res = await fetch(`https://api.spotify.com/v1/me/top/${kind}?limit=5&time_range=short_term`, { headers, cache: "no-store", signal: AbortSignal.timeout(10_000) });
        if (!res.ok) throw new Error(`Spotify top ${kind} ${res.status}`);
        return res.json();
      };
      const [a, t] = await Promise.all([get("artists"), get("tracks")]);
      return parseTop(a, t);
    },
    { failRetryMs: 10 * 60_000 },
  );
  return c?.value ?? null;
}
