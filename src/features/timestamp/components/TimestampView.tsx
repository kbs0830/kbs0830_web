import TimestampConverter from "@/features/timestamp/components/TimestampConverter";
import PageShell from "@/shared/layout/PageShell";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import type { Locale } from "@/shared/i18n/config";
import { toolPath, toolUiEn } from "@/shared/registry/tool-en";

// 中英文頁共用的畫面（2026-12-02 英文版）
export default function TimestampView({ locale = "zh-Hant", embedded = false }: { locale?: Locale; embedded?: boolean }) {
  const en = locale === "en";
  if (embedded) {
    return (
      <>
        <p className="mb-8 text-sm font-light text-(--muted) leading-relaxed">{en ? "What time is that 1700000000 in your log? Paste it to see Taipei and Tokyo time." : "log 裡一串 1700000000 到底是幾點？貼上來換成台北、東京時間。"}</p>
      <TimestampConverter locale={locale} />
      <div className="mt-16 pt-6 border-t border-(--border) text-xs text-(--muted) font-light leading-relaxed space-y-2">
        {en ? (
          <>
            <p>A Unix timestamp is the number of seconds since 1970-01-01 00:00:00 UTC (JavaScript uses milliseconds). A date string without a time zone is read as Taipei time (+08:00); to specify one, write it like 2026-11-29T08:00:00Z or with +09:00.</p>
            <p>Everything is calculated in your browser; what you type is never sent anywhere.</p>
          </>
        ) : (
          <>
            <p>Unix 時間戳記是從 1970-01-01 00:00:00 UTC 起算的秒數（JavaScript 用毫秒）。日期字串沒有寫時區就當台北時間（+08:00），要指定時區請寫成 2026-11-29T08:00:00Z 或 +09:00 這種格式。</p>
            <p>全部在你的瀏覽器裡算，輸入的東西不會送出去。</p>
          </>
        )}
      </div>
      </>
    );
  }
  return (
    <PageShell
      narrow
      locale={locale}
      backHref={toolPath(locale, "/tools")}
      backLabel={en ? toolUiEn.backToTools : "返回小工具"}
      eyebrow="Tools · Timestamp"
      title={en ? "Unix Timestamp Converter" : <>時間戳記轉換</>}
      intro={en ? "What time is that 1700000000 in your log? Paste it to see Taipei and Tokyo time." : "log 裡一串 1700000000 到底是幾點？貼上來換成台北、東京時間。"}
    >
      <ToolJsonLd href="/tools/timestamp" locale={locale} />
      <TimestampConverter locale={locale} />
      <ToolFaq href="/tools/timestamp" locale={locale} />
      <ToolNote locale={locale}>
        {en ? (
          <>
            <p>A Unix timestamp is the number of seconds since 1970-01-01 00:00:00 UTC (JavaScript uses milliseconds). A date string without a time zone is read as Taipei time (+08:00); to specify one, write it like 2026-11-29T08:00:00Z or with +09:00.</p>
            <p>Everything is calculated in your browser; what you type is never sent anywhere.</p>
          </>
        ) : (
          <>
            <p>Unix 時間戳記是從 1970-01-01 00:00:00 UTC 起算的秒數（JavaScript 用毫秒）。日期字串沒有寫時區就當台北時間（+08:00），要指定時區請寫成 2026-11-29T08:00:00Z 或 +09:00 這種格式。</p>
            <p>全部在你的瀏覽器裡算，輸入的東西不會送出去。</p>
          </>
        )}
      </ToolNote>
    </PageShell>
  );
}
