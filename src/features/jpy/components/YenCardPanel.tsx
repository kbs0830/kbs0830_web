import YenCard from "@/features/jpy/components/YenCard";
import type { Locale } from "@/shared/i18n/config";
import WidgetBoundary from "@/shared/ui/WidgetBoundary";
const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";

// 日圓速算卡（原 /tools/yen-card，2026-12-02 併進 /tools/jpy 的 #card 分頁）：中英文共用（沒有日文版）。
// 2026-11-30：頁面本身靜態，牌價由 client 讀 /api/jpy-rate（10 分鐘快取），圖卡在瀏覽器畫成 PNG。常見問答併進 jpy 那頁的 FAQ

export default function YenCardPanel({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  return (
    <>
      <p className="mb-8 text-sm font-light text-(--muted) leading-relaxed">
        {en
          ? "Today's exchange rate as a phone wallpaper: what ¥100 to ¥20,000 prices cost in NT$, and roughly how many yen your NT$ will buy."
          : "今天的匯率做成一張手機桌布：¥100 到 ¥20,000 的標價是幾塊台幣，手上的台幣大概換多少日圓。"}
      </p>
      <WidgetBoundary><YenCard locale={locale} /></WidgetBoundary>
      <div className="mt-16 pt-6 border-t border-(--border) text-xs text-(--muted) font-light leading-relaxed space-y-2">
        {en ? (
          <>
            <p>
              The rate is the lowest cash selling rate among up to five Taiwanese banks, whichever have data right now (Bank of Taiwan, E.SUN, Mega, SinoPac and Hua Nan), from the same data as the{" "}
              <a href="#compare" className={link}>
                yen exchange comparison
              </a>
              . The card is drawn as a PNG in your browser and is never uploaded. It uses system fonts, so letterforms may differ slightly between phones.
            </p>
            <p>Once saved, the card&rsquo;s rate is frozen. Make a fresh one the day before you leave; the price you actually get when exchanging cash or paying by card depends on the moment.</p>
          </>
        ) : (
          <>
            <p>
              匯率是最多 5 家銀行（台灣銀行、玉山、兆豐、永豐、華南，依當下有資料的為準）現金賣出價裡最低的那一家，跟{" "}
              <a href="#compare" className={link}>
                匯率比價
              </a>{" "}
              分頁同一份資料。圖卡在你的瀏覽器裡畫成 PNG，不會上傳。字型用系統內建的，不同手機看到的字形可能略有差別。
            </p>
            <p>圖卡存下來之後匯率就固定了，出發前一天重新做一張比較準；實際換匯、刷卡的價格以當下為準。</p>
          </>
        )}
      </div>
    </>
  );
}
