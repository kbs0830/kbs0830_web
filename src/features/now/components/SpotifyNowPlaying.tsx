"use client";

import { useEffect, useState } from "react";
import { useLocale } from "@/shared/client/use-locale";

interface NowPlaying {
  isPlaying: boolean;
  title?: string;
  artist?: string;
  albumArt?: string;
  url?: string;
}

export default function SpotifyNowPlaying() {
  const [data, setData] = useState<NowPlaying | null>(null);
  const en = useLocale() === "en";

  useEffect(() => {
    // 離開頁面時 abort 還沒回來的請求；分頁在背景時不輪詢，切回來馬上抓一次
    const ac = new AbortController();
    const fetchData = async () => {
      if (document.hidden) return;
      try {
        const res = await fetch("/api/spotify/now-playing", { signal: ac.signal });
        setData((await res.json()) as NowPlaying);
      } catch {
        // abort 或網路錯誤：維持原本顯示
      }
    };
    void fetchData();
    const id = setInterval(() => void fetchData(), 60_000);
    document.addEventListener("visibilitychange", () => void fetchData(), { signal: ac.signal });
    return () => {
      ac.abort();
      clearInterval(id);
    };
  }, []);

  if (!data?.title) return null;

  return (
    <a
      href={data.url}
      target="_blank"
      rel="noopener noreferrer"
      className="group flex items-center gap-3 p-3 border border-(--border) rounded-sm bg-(--bg) hover:border-(--accent) transition-colors"
    >
      {data.albumArt && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={data.albumArt}
          alt=""
          className="w-10 h-10 rounded-sm object-cover shrink-0"
        />
      )}
      <div className="min-w-0">
        <p
          className="text-[11px] sm:text-[10px] tracking-[0.2em] text-(--accent) uppercase font-mono"
        >
          {en ? (data.isPlaying ? "Now playing" : "Last played") : data.isPlaying ? "正在聽 · Now Playing" : "最近在聽 · Last Played"}
        </p>
        <p className="text-xs font-light text-(--text) truncate group-hover:text-(--accent) transition-colors">
          {data.title}
        </p>
        <p className="text-[11px] font-light text-(--muted) truncate">{data.artist}</p>
      </div>
    </a>
  );
}
