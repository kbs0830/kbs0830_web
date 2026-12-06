"use client";

import { useEffect, useState } from "react";
import { useLocale } from "@/lib/client/use-locale";
import { ui } from "@/lib/i18n/ui";

function formatTime(tz: string) {
  return new Intl.DateTimeFormat("zh-TW", {
    timeZone: tz,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date());
}

type CityWeather = { id: string; label: string; temp: number };

// 頁尾高雄／福岡現地時間＋天氣（天氣是 TODO D3，2026-11-22：/api/weather，伺服器 30 分鐘跟 Open-Meteo 抓一次）。
// 天氣讀不到就只顯示時間；分頁在背景時不更新。
export default function LocalClock() {
  const [times, setTimes] = useState<{ kh: string; fk: string } | null>(null);
  const [weather, setWeather] = useState<Record<string, CityWeather>>({});

  useEffect(() => {
    const update = () => setTimes({ kh: formatTime("Asia/Taipei"), fk: formatTime("Asia/Tokyo") });
    update();
    const id = setInterval(update, 30_000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    let ctrl: AbortController | null = null;
    const load = async () => {
      if (document.hidden) return;
      ctrl?.abort();
      ctrl = new AbortController();
      try {
        const res = await fetch("/api/weather", { signal: ctrl.signal });
        const data: { cities?: CityWeather[] } = await res.json();
        setWeather(Object.fromEntries((data.cities ?? []).map((c) => [c.id, c])));
      } catch {}
    };
    void load();
    const id = setInterval(() => void load(), 30 * 60_000);
    return () => {
      clearInterval(id);
      ctrl?.abort();
    };
  }, []);

  // 英文頁（2026-12-01 雙語版）只放溫度：天氣描述是中文（API 回的）
  const locale = useLocale();
  const t = ui(locale);
  const w = (id: string) => (weather[id] ? (locale !== "zh-Hant" ? ` ${weather[id].temp}°C` : ` ${weather[id].label} ${weather[id].temp}°`) : "");

  return (
    // 兩個城市各自一列（頁尾外框在手機直排、桌機橫排），不再用「・」接在同一行——窄螢幕會懸在行尾
    <>
      <p className="text-xs text-(--muted) font-light tracking-wide sm:tracking-[0.15em] font-mono max-w-full min-w-0 truncate">{t.kaohsiung} {times ? `${times.kh}${w("kh")}` : ""}</p>
      <p aria-hidden className="hidden sm:block text-xs text-(--muted) font-light tracking-[0.15em] font-mono">・</p>
      <p className="text-xs text-(--muted) font-light tracking-wide sm:tracking-[0.15em] font-mono max-w-full min-w-0 truncate">{t.fukuoka} {times ? `${times.fk}${w("fk")}` : ""}</p>
    </>
  );
}
