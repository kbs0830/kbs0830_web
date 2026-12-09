"use client";

import { useJson } from "@/shared/client/hooks";
import { isJpyRate } from "@/features/jpy/lib/jpy-rate-guard";
import type { JpyRate } from "@/features/jpy/lib/jpy-rate";
import { nf, twStamp } from "@/shared/format";
import { SITE_URL } from "@/shared/site/site";
import type { Locale } from "@/shared/i18n/config";
import { TWD_AMOUNTS, YEN_AMOUNTS, bestCashSell, twdToYen, yenToTwd } from "@/features/jpy/lib/yen-card";
import { bankEn } from "@/shared/registry/tool-en-b";
import CardDownload from "@/shared/tool-kit/CardDownload";

// 日圓速算卡：今天最優惠的現金賣出價做一張手機桌布大小的對照表，下載成 PNG。
// 圖卡是獨立的 SVG（下載時被畫成 PNG，抓不到網頁的 CSS 變數跟字型），所以顏色寫死淺色、字型用系統字。
// 英文版（2026-12-02）：同一張圖卡換英文字，網址尾巴改 /en/tools/jpy（速算卡 2026-12-02 併進換匯比價）
const W = 540;
const H = 960;
const FONT = "'Noto Sans TC','Microsoft JhengHei','PingFang TC',sans-serif";
const MONO = "ui-monospace,'Cascadia Mono','Courier New',monospace";
const host = SITE_URL.replace(/^https?:\/\//, "");

export default function YenCard({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  const data = useJson<JpyRate>("/api/jpy-rate", undefined, isJpyRate);
  if (data === null)
    return (
      <p className="min-h-[811px] sm:min-h-[567px] text-sm text-(--muted) font-light animate-pulse motion-reduce:animate-none">{en ? "Loading today's rate…" : "讀取今天的匯率…"}</p>
    );
  const bank = data === "error" ? null : bestCashSell(data.banks);
  if (!bank)
    return (
      <p className="min-h-[811px] sm:min-h-[567px] text-sm text-(--warn) font-light">{en ? "Bank rates are unavailable right now. Please try again later." : "目前讀不到銀行牌價，稍後再試。"}</p>
    );
  const at = data !== "error" ? (data.banks.find((b) => b.name === bank.name)?.at ?? 0) : 0;
  const rate = bank.rate;
  const bankName = en ? bankEn(bank.name).name : bank.name;

  return (
    <div className="grid gap-8 sm:grid-cols-[minmax(0,320px)_1fr] items-start min-h-[420px]">
      <svg
        id="yen-card"
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={en ? `Yen quick-reference card: ¥1 is about NT$${rate}` : `日圓速算卡：1 日圓約 ${rate} 台幣`}
        className="w-full max-w-80 border border-(--border) rounded-sm"
      >
        <rect width={W} height={H} fill="#fafaf8" />
        <text x="40" y="70" fontFamily={MONO} fontSize="13" letterSpacing="3" fill="#6b6b6b">
          JPY ⇄ TWD
        </text>
        <text x="40" y="116" fontFamily={FONT} fontSize="34" fill="#1a1a1a">
          {en ? "Yen Quick Ref" : "日圓速算"}
        </text>
        <text x="40" y="148" fontFamily={MONO} fontSize="15" fill="#2d5a8e">
          ¥1 ≈ NT${rate}
        </text>
        <text x="40" y="170" fontFamily={FONT} fontSize="11" fill="#6b6b6b">
          {en ? `${bankName} cash sell (best rate) · ${at ? twStamp(at) : ""}` : `${bank.name}現金賣出（最優惠）・${at ? twStamp(at) : ""}`}
        </text>

        <line x1="40" x2={W - 40} y1="196" y2="196" stroke="#d9d5cd" />
        <text x="40" y="224" fontFamily={MONO} fontSize="12" letterSpacing="2" fill="#6b6b6b">
          {en ? "Price ¥ → NT$" : "標價 ¥ → 台幣"}
        </text>
        {YEN_AMOUNTS.map((y, i) => (
          <g key={y} transform={`translate(0 ${254 + i * 33})`}>
            <text x="40" fontFamily={MONO} fontSize="19" fill="#1a1a1a">
              ¥{nf.format(y)}
            </text>
            <text x={W - 40} textAnchor="end" fontFamily={MONO} fontSize="19" fill="#2d5a8e">
              NT${nf.format(yenToTwd(y, rate))}
            </text>
          </g>
        ))}

        <line x1="40" x2={W - 40} y1="672" y2="672" stroke="#d9d5cd" />
        <text x="40" y="700" fontFamily={MONO} fontSize="12" letterSpacing="2" fill="#6b6b6b">
          {en ? "NT$ → yen you get" : "台幣 → 可換日圓"}
        </text>
        {TWD_AMOUNTS.map((t, i) => (
          <g key={t} transform={`translate(0 ${730 + i * 30})`}>
            <text x="40" fontFamily={MONO} fontSize="17" fill="#1a1a1a">
              NT${nf.format(t)}
            </text>
            <text x={W - 40} textAnchor="end" fontFamily={MONO} fontSize="17" fill="#2d5a8e">
              ¥{nf.format(twdToYen(t, rate))}
            </text>
          </g>
        ))}
        <text x="40" y={H - 36} fontFamily={MONO} fontSize="11" fill="#6b6b6b">
          {host}
          {en ? "/en/tools/jpy" : "/tools/jpy"}
        </text>
      </svg>

      <div className="space-y-4">
        <p className="text-sm font-light text-(--text) leading-relaxed">
          {en ? (
            <>
              Today the best rate for yen cash is at <strong className="font-normal text-(--accent)">{bankName}</strong>: ¥1 ≈ NT${rate}. The top half of the card turns prices you see in Japan into NT$; the bottom half shows roughly how many yen your NT$ will buy.
            </>
          ) : (
            <>
              今天用 <strong className="font-normal text-(--accent)">{bank.name}</strong> 換日幣現鈔最划算：1 日圓 ≈ NT${rate}。圖卡左邊是在日本看到的標價換成台幣，下面是手上的台幣大概換得到多少日圓。
            </>
          )}
        </p>
        <CardDownload svgId="yen-card" file="yen-card" width={W * 2} height={H * 2} locale={locale} />
        <p className="text-xs font-light text-(--muted) leading-relaxed">
          {en
            ? "This is the bank's cash selling rate: the price of buying yen banknotes at a Taiwanese bank counter. Card payments (network rate plus fees), airport exchange booths and ATM withdrawals will differ. Rates refresh every 10 minutes; the time on the card is when that bank's data was fetched."
            : "用的是銀行「現金賣出」價，也就是去銀行櫃台買日幣現鈔的價格；刷卡（國際組織匯率加手續費）、機場換錢所、ATM 提款的實際價格會不一樣。每 10 分鐘更新牌價，圖卡上的時間是那家銀行資料抓取的時間。"}
        </p>
      </div>
    </div>
  );
}
