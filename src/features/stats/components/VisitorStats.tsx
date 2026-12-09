"use client";

import { useEffect, useState } from "react";
import { useLocale } from "@/shared/client/use-locale";
import { ui } from "@/shared/i18n/ui";

function countryCodeToFlag(code: string) {
  if (!/^[A-Z]{2}$/.test(code)) return "🏳️";
  const points = [...code].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65);
  return String.fromCodePoint(...points);
}

interface VisitorStatsData {
  total: number;
  countryCount: number;
  top: [string, number][];
}

export default function VisitorStats() {
  const [stats, setStats] = useState<VisitorStatsData | null>(null);
  const locale = useLocale();

  useEffect(() => {
    // 只讀。回報造訪是 layout 的 VisitBeacon（每一頁都算，2026-11-09 起），這裡再 POST 首頁會算兩次
    const ac = new AbortController();
    void (async () => {
      try {
        const res = await fetch("/api/visitor-stats", { signal: ac.signal });
        setStats(await res.json());
      } catch {
        // 讀不到就不顯示
      }
    })();
    return () => ac.abort();
  }, []);

  if (!stats) return null;
  const t = ui(locale);

  // 2026-12-08 頁尾瘦身（使用者選方案 A）：原本這裡還有手機才顯示的「Cloudflare · 近 30 天 22,545 訪客」（含機器人，跟上面的自家造訪數量級差 17 倍，
  // 沒點「?」的人會以為算錯），拿掉；完整數字在 /stats。造訪數手機改短版（少「共」「來自」），跟「いま N 人」「正常運作」排得進同一行。
  return (
    <>
      {stats.total > 0 && (
        <p className="text-xs text-(--muted) font-light tracking-wide sm:tracking-[0.15em] font-mono whitespace-nowrap">
          <span className="sm:hidden">{t.visitsShort(stats.total, stats.countryCount)}</span>
          <span className="max-sm:hidden">{t.visits(stats.total, stats.countryCount)}</span>
          {/* 國碼只在桌機顯示：手機一行放不下，會自己掉成一行（2026-11-24 使用者：「頁底好雜亂」） */}
          <span className="hidden sm:inline"> {stats.top.map(([code]) => countryCodeToFlag(code)).join(" ")}</span>
        </p>
      )}
    </>
  );
}
