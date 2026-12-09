import type { TopListening } from "@/features/now/lib/spotify-top";

// /now 的「近 4 週最常聽」（TODO D9，2026-11-29）：資料見 /api/spotify/top（伺服器快取 6 小時）。沒資料就整塊不出現。
// 只有歌手跟歌名連到 Spotify，沒有專輯圖、沒有時間。
// 2026-12-02：改成 Server Component（NowLive 讀好傳進來）。原本瀏覽器載入後才抓，區塊晚到 0.6～1.1 秒把頁尾往下推（CLS 0.014）
export default function SpotifyTop({ data, en = false }: { data: Partial<TopListening> | null; en?: boolean }) {
  if (!data || (!data.artists?.length && !data.tracks?.length)) return null;
  const link = "hover:text-(--accent) transition-colors underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";
  return (
    <section aria-labelledby="now-spotify" className="enter-fade mt-14">
      <h2 id="now-spotify" className="text-xs tracking-[0.2em] text-(--accent) font-mono mb-4">
        {en ? "Most played, last 4 weeks" : "近 4 週最常聽"}<span className="text-(--muted) tracking-normal">{" · "}Spotify</span>
      </h2>
      <div className="grid gap-8 sm:grid-cols-2 text-[15px] sm:text-sm font-light">
        {data.artists && data.artists.length > 0 && (
          <div>
            <p className="text-[11px] text-(--muted) font-mono mb-2">{en ? "Artists" : "歌手"}</p>
            <ol className="space-y-1.5 list-decimal list-inside marker:text-(--muted) marker:font-mono marker:text-xs">
              {data.artists.map((a) => (
                <li key={a.url}>
                  <a href={a.url} target="_blank" rel="noopener noreferrer" className={link}>
                    {a.name}
                  </a>
                </li>
              ))}
            </ol>
          </div>
        )}
        {data.tracks && data.tracks.length > 0 && (
          <div>
            <p className="text-[11px] text-(--muted) font-mono mb-2">{en ? "Tracks" : "歌"}</p>
            <ol className="space-y-1.5 list-decimal list-inside marker:text-(--muted) marker:font-mono marker:text-xs">
              {data.tracks.map((t) => (
                <li key={t.url}>
                  <a href={t.url} target="_blank" rel="noopener noreferrer" className={link}>
                    {t.title}
                  </a>
                  <span className="text-(--muted)"> · {t.artist}</span>
                </li>
              ))}
            </ol>
          </div>
        )}
      </div>
    </section>
  );
}
