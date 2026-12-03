"use client";

import Hint from "@/components/ui/Hint";
import { useEffect, useState } from "react";
import type { CloudflareSummary } from "@/lib/stats/cloudflare-analytics";
import { useLocale } from "@/lib/client/use-locale";
import { ui } from "@/lib/i18n/ui";

function countryCodeToFlag(code: string) {
  if (!/^[A-Z]{2}$/.test(code)) return "🏳️";
  const points = [...code].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65);
  return String.fromCodePoint(...points);
}

interface VisitorStatsData {
  total: number;
  countryCount: number;
  top: [string, number][];
  cloudflare: CloudflareSummary | null;
}

const n = (v: number) => v.toLocaleString("en-US");

export default function VisitorStats() {
  const [stats, setStats] = useState<VisitorStatsData | null>(null);
  const locale = useLocale();
  const en = locale === "en";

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
  const { cloudflare: cf } = stats;

  return (
    <>
      {stats.total > 0 && (
        <p className="text-xs text-(--muted) font-light tracking-wide sm:tracking-[0.15em] font-mono whitespace-nowrap">
          {ui(locale).visits(stats.total, stats.countryCount)}
          {/* 國碼只在桌機顯示：手機一行放不下，會自己掉成一行（2026-11-24 使用者：「頁底好雜亂」） */}
          <span className="hidden sm:inline"> {stats.top.map(([code]) => countryCodeToFlag(code)).join(" ")}</span>
        </p>
      )}
      {/* Cloudflare：跟 dashboard 同一份數字，含快取直接回應、沒到主機的請求（lib/stats/cloudflare-analytics.ts） */}
      {cf && cf.total.pageViews > 0 && (
        // 每一段 whitespace-nowrap：窄螢幕只在「·」之間換行，不會把「2,940 訪客」拆開（2026-11-09：
        // 曾經為了這個在手機整行隱藏，使用者以為 Cloudflare 資料不見了——改成手機顯示精簡版）
        // 2026-11-29 使用者：「電腦版上的 Cloudflare · 近 30 天…拿掉」→ 桌機不顯示（sm:hidden），完整數字在 /stats。
        // 手機留精簡版：2026-11-09 手機整行隱藏過，使用者以為資料不見了
        // 2026-12-04：整行 nowrap＋「?」點擊範圍（::before 四周各 14px）在 320px 英文版超出畫面 4px（/en 橫捲）→ 拆兩段各自不換行，太窄就在「·」後換行
        <p className="sm:hidden text-xs text-(--muted) font-light tracking-wide font-mono">
          {/* 完整數字在「?」說明跟 /stats */}
          <span className="whitespace-nowrap">Cloudflare ·</span>{" "}
          <span className="whitespace-nowrap">
          {en ? `${n(cf.last30.uniques)} visitors in 30 days` : `近 30 天 ${n(cf.last30.uniques)} 訪客`}
          {/* 完整數字原本放 title（手機看不到），改 Hint：滑過去／長按／點一下（TODO Q7） */}
          <Hint id="cloudflare" label={en ? "Cloudflare visitors" : "Cloudflare 訪客數"} lang={en ? "en" : undefined}>
            {en
              ? `Since ${cf.since}: ${n(cf.total.uniques)} visitors · ${n(cf.total.pageViews)} page views · ${n(cf.total.requests)} requests. Visitors = unique IPs per day, summed (bots included); updated hourly.`
              : `${cf.since} 起累計：訪客 ${n(cf.total.uniques)} · 頁面瀏覽 ${n(cf.total.pageViews)} · 請求 ${n(cf.total.requests)}。訪客＝每天不重複 IP 加總（含機器人），每小時更新。`}
          </Hint>
          </span>
        </p>
      )}
      {/* 「未過濾」那行 2026-11-09 依使用者要求拿掉（Cloudflare 快取之後它只數得到沒命中快取的請求）；細節在 /stats */}
    </>
  );
}
