import { CAO_SOURCE, TW_LONG, TW_SOURCE, crowdByMonth, overlaps, type Crowd } from "@/features/jp-holidays/lib/tw-jp-holidays";
import { holidayNameEn, holidayNameJa, monthDayEn, monthDayJa, supportedYear, WEEKDAY_EN, WEEKDAY_JA, WEEKDAY_ZH, weekdayOf } from "@/features/jp-holidays/lib/jp-holidays";
import type { Locale } from "@/shared/i18n/config";

// 台灣假日 × 日本連休對照（2026-12-02，流量研究 #12）：哪個月日本人少、台灣人也不放假。算法跟資料來源在 features/jp-holidays/lib/tw-jp-holidays.ts
// 沒有 "use client"：純顯示，跟著 JpHolidays 一起在瀏覽器渲染
const MONTH_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const LEVEL: Record<Crowd, { zh: string; en: string; ja: string; cls: string; bar: string }> = {
  low: { zh: "人少", en: "Quiet", ja: "空いている", cls: "text-(--accent)", bar: "bg-(--accent)" },
  mid: { zh: "普通", en: "Moderate", ja: "ふつう", cls: "text-(--text)", bar: "bg-(--muted)" },
  high: { zh: "人多", en: "Busy", ja: "混雑", cls: "text-(--warn)", bar: "bg-(--warn)" },
};
const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";

export default function TwJpCompare({ year, locale = "zh-Hant", onYear }: { year: number; locale?: Locale; onYear?: (y: number) => void }) {
  if (!supportedYear(year)) return null;
  const en = locale === "en";
  const ja = locale === "ja";
  const { months, twKnown } = crowdByMonth(year);
  const pairs = overlaps(year);
  const quiet = months.filter((m) => m.level === "low");
  const md = (d: string) => (ja ? monthDayJa(d) : en ? monthDayEn(d) : `${Number(d.slice(5, 7))}/${Number(d.slice(8))}`);
  const wd = (d: string) => (ja ? WEEKDAY_JA[weekdayOf(d)] : en ? WEEKDAY_EN[weekdayOf(d)] : `週${WEEKDAY_ZH[weekdayOf(d)]}`);
  const rng = (a: string, b: string) => (en ? `${md(a)} (${wd(a)}) → ${md(b)} (${wd(b)})` : `${md(a)}（${wd(a)}）→ ${md(b)}（${wd(b)}）`);
  const mName = (m: number) => (ja || !en ? `${m}${ja ? "月" : " 月"}` : MONTH_EN[m - 1]);
  const jpName = (n: string) => (ja ? holidayNameJa(n) : en ? holidayNameEn(n) : n);
  const tw = TW_LONG[year] ?? [];
  const i = ja ? 2 : en ? 1 : 0;

  return (
    <section aria-labelledby="jh-cmp" className="space-y-4">
      <h2 id="jh-cmp" className="text-base font-normal text-(--text) tracking-wide">
        {ja ? `${year}年 台湾の連休 × 日本の連休：いつ行けば空いている？` : en ? `${year}: Taiwan holidays × Japan long weekends — when is Japan quietest?` : `${year} 年 台灣連假 × 日本連休：幾月去日本人比較少？`}
      </h2>
      <p className="text-base font-light leading-relaxed text-(--text) text-pretty" aria-live="polite">
        {ja
          ? quiet.length > 0
            ? `連休が少なく空いている月：${quiet.map((m) => mName(m.month)).join("、")}。${twKnown ? "" : "（台湾の休みは未反映）"}`
            : "この年は連休の少ない月がありません。"
          : en
          ? quiet.length > 0
            ? `Months with the fewest holiday days: ${quiet.map((m) => mName(m.month)).join(", ")}.${twKnown ? "" : " (Taiwan holidays not included.)"}`
            : "No month in this year is free of holiday crowds."
          : quiet.length > 0
          ? `連假最少、比較不擠的月份：${quiet.map((m) => mName(m.month)).join("、")}。${twKnown ? "" : "（沒算台灣假日）"}`
          : "這一年每個月都有連假，沒有特別空的月份。"}
      </p>
      <ul className="border-t border-(--border)">
        {months.map((m) => (
          <li key={m.month} className="flex min-h-11 items-center gap-3 border-b border-(--border) py-2">
            <span className={`${en ? "w-10" : "w-9"} shrink-0 font-mono text-sm text-(--text)`}>{mName(m.month)}</span>
            <span className={`w-16 shrink-0 text-sm ${LEVEL[m.level].cls} ${ja ? "w-24" : en ? "w-20" : ""}`}>{LEVEL[m.level][ja ? "ja" : en ? "en" : "zh"]}</span>
            <span aria-hidden className="hidden h-1.5 w-20 shrink-0 rounded-full bg-(--surface) sm:block">
              <span className={`block h-full rounded-full ${LEVEL[m.level].bar}`} style={{ width: `${Math.min(100, (m.busyDays / 12) * 100)}%` }} />
            </span>
            <span className="text-xs font-light leading-snug text-(--muted)">
              {ja
                ? `日本 ${m.jpDays}日${twKnown ? `・台湾 ${m.twDays}日（重なる ${m.bothDays}日）` : ""}`
                : en
                ? `Japan ${m.jpDays} days${twKnown ? `, Taiwan ${m.twDays} days (${m.bothDays} overlap)` : ""}`
                : `日本 ${m.jpDays} 天${twKnown ? `、台灣 ${m.twDays} 天（重疊 ${m.bothDays} 天）` : ""}`}
            </span>
          </li>
        ))}
      </ul>
      <p className="text-xs font-light leading-relaxed text-(--muted) text-pretty">
        {ja
          ? "「日」は、その月に含まれる連休（土日＋祝日が3日以上続くもの、年末年始、お盆の8/13〜16）の日数です。0〜3日＝空いている、4〜8日＝ふつう、9日以上＝混雑。祝日データからの目安で、桜・紅葉の時期、学校の長期休み、イベントは含みません。"
          : en
          ? "The day counts are days that fall inside a long weekend (3 or more days off in a row), the New Year break, or Obon (Aug 13–16). 0–3 days = quiet, 4–8 = moderate, 9 or more = busy. It is an indicator built from holiday data only: cherry-blossom and foliage seasons, school vacations and events are not included."
          : "天數＝那個月落在連休（星期六日＋祝日連續 3 天以上）、年末年始、お盆（8/13～16）裡的日子。0～3 天＝人少、4～8 天＝普通、9 天以上＝人多。這是用假日資料推的參考，沒算賞櫻、紅葉季、學校長假跟活動。"}
      </p>

      {twKnown ? (
        <>
          <h3 className="pt-2 text-sm font-normal text-(--text)">
            {ja ? "台湾と日本の連休が重なる日（飛行機・宿が混みやすい）" : en ? "When both sides are off at once (flights and hotels get tight)" : "兩邊同時放假（機票、住宿最擠）"}
          </h3>
          <ul className="divide-y divide-(--border) border-y border-(--border)">
            {pairs.map((o) => (
              <li key={o.from + o.tw.start} className="space-y-1 py-3">
                <p className="font-mono text-sm text-(--text)">
                  {rng(o.from, o.to)} <span className="text-(--accent)">{ja ? `${o.days}日間` : en ? `${o.days} days` : `${o.days} 天`}</span>
                </p>
                <p className="text-sm font-light leading-relaxed text-(--muted)">
                  {ja ? "台湾：" : en ? "Taiwan: " : "台灣："}
                  {o.tw.name[i]}
                  {en ? "; " : ja ? "　日本：" : "　日本："}
                  {en ? "Japan: " : ""}
                  {o.jp.names.map(jpName).join(en ? ", " : "、")}
                </p>
              </li>
            ))}
          </ul>
          <details className="group border-b border-(--border) pb-3">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between text-sm font-light text-(--text) [&::-webkit-details-marker]:hidden">
              {ja ? `台湾の${year}年の連休（3日以上）` : en ? `Taiwan's long weekends in ${year} (3+ days)` : `台灣 ${year} 年的連假（3 天以上）`}
              <span aria-hidden className="text-(--muted) transition-transform duration-300 ease-(--ease-ma) group-open:rotate-45">+</span>
            </summary>
            <ul className="mt-2 space-y-1">
              {tw.map((x) => (
                <li key={x.start} className="text-xs font-light leading-relaxed text-(--muted)">
                  <span className="font-mono text-(--text)">{rng(x.start, x.end)}</span>　{x.name[i]}
                </li>
              ))}
            </ul>
          </details>
          <p className="text-xs font-light leading-relaxed text-(--muted) text-pretty">
            {ja ? "台湾の休みは、人事行政総処（行政院）が公表した政府機関の執務カレンダー（2026年5月公表）にもとづきます。" : en ? "Taiwan's days follow the government office calendar published by the Directorate-General of Personnel Administration (published May 2026)." : "台灣的假日依行政院人事行政總處公布的政府行政機關辦公日曆（2026 年 5 月公布）；民間公司依勞基法，大致相同。"}{" "}
            {ja ? "出典：" : en ? "Sources: " : "出處："}
            <a className={link} href={TW_SOURCE.url} target="_blank" rel="noopener noreferrer">
              {en ? "DGPA (Taiwan)" : ja ? "人事行政総処（台湾）" : "人事行政總處"}
            </a>
            {ja ? "、" : ", "}
            <a className={link} href={CAO_SOURCE.url} target="_blank" rel="noopener noreferrer">
              {en ? "Cabinet Office (Japan)" : ja ? "内閣府" : "日本內閣府"}
            </a>
          </p>
        </>
      ) : (
        <div className="space-y-2">
        <p className="text-xs font-light leading-relaxed text-(--muted) text-pretty">
          {ja
            ? `台湾の${year}年の連休はまだ収録していないため、日本側だけで判定しています（台湾の休みも反映しているのは2027年）。`
            : en
            ? `Taiwan's ${year} calendar is not included yet, so only Japan's holidays are counted (Taiwan's days are included for 2027).`
            : `台灣 ${year} 年的辦公日曆還沒收錄，這裡只算日本（目前有台灣 2027 年）。`}
        </p>
        {onYear && (
          <button type="button" onClick={() => onYear(2027)} className="min-h-11 rounded-sm border border-(--border) px-4 text-base font-light text-(--accent) transition-colors hover:border-(--accent)">
            {ja ? "2027年（台湾の連休つき）を見る" : en ? "See 2027 (with Taiwan holidays)" : "看 2027 年（含台灣連假）"}
          </button>
        )}
        </div>
      )}
    </section>
  );
}
