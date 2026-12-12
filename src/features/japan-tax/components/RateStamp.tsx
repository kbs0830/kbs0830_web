import { twStamp } from "@/shared/format";
import { bankEn } from "@/shared/registry/tool-en-b";
import { bankJa } from "@/shared/registry/tool-ja";
import type { Locale } from "@/shared/i18n/config";
import type { JpyRate } from "@/features/jpy/lib/jpy-rate";

type BankRate = JpyRate["banks"][number];

// 第一屏匯率的資料日期與來源（2026-12-13）：台幣換算用的是哪家銀行、什麼時候抓的，看得出是新的還是舊的。
export default function RateStamp({ bank, locale }: { bank: BankRate | null; locale: Locale }) {
  const en = locale === "en";
  const ja = locale === "ja";
  // min-h：匯率還在讀的時候先留一行，讀完不要把下面往下推
  if (!bank) return <p className="mt-3 min-h-4 text-[11px] text-(--muted) font-mono" />;
  const name = ja ? bankJa(bank.name).name : en ? bankEn(bank.name).name : bank.name.split("（")[0];
  const when = twStamp(bank.at);
  return (
    <p className="mt-3 min-h-4 text-[11px] text-(--muted) font-mono" data-testid="rate-stamp">
      {ja
        ? `為替レート：${name} 現金売り ${bank.cashSell}（台湾時間 ${when}）${bank.stale ? "・最新の取得に失敗、前回の値" : ""}`
        : en
          ? `Rate: ${name} cash selling, 1 yen = NT$${bank.cashSell} (Taipei time ${when})${bank.stale ? " · latest fetch failed, showing the last good value" : ""}`
          : `匯率：${name} 現金賣出 ${bank.cashSell}（${when} 抓取）${bank.stale ? "・這次重抓失敗，是上一次的資料" : ""}`}
    </p>
  );
}
