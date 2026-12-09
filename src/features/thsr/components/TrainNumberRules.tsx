import { rules, SERIES } from "@/features/thsr/lib/numbers";
import { EFFECTIVE, STATIONS, ymdEn, ymdZh } from "@/features/thsr/lib/timetable";
import SeriesList from "@/features/thsr/components/SeriesList";
import type { Locale } from "@/shared/i18n/config";

// 車次編號規律（Server Component）：數字全部從時刻表資料算，numbers.test.ts 驗證規律成立
const h2 = "mt-10 mb-3 text-xs text-(--muted) font-mono tracking-[0.2em] uppercase";

export default function TrainNumberRules({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  const r = rules();
  const asOf = en ? `Timetable effective ${ymdEn(EFFECTIVE)}` : `${ymdZh(EFFECTIVE)} 起適用時刻表`;
  const route = ([a, b]: [number, number]) => `${en ? STATIONS[a].en : STATIONS[a].zh}–${en ? STATIONS[b].en : STATIONS[b].zh}`;
  return (
    <>
      <h2 className={h2}>{en ? "What the timetable shows · Patterns" : "從時刻表看到的規律 · Patterns"}</h2>
      <ul className="space-y-2 text-sm text-(--text) font-light leading-relaxed list-disc pl-5">
        <li>
          {en ? (
            <>
              <b className="font-medium">Odd = southbound, even = northbound.</b> All {r.southOdd.of} southbound trains have odd numbers and all {r.northEven.of} northbound trains have even numbers ({asOf}).
            </>
          ) : (
            <>
              <b className="font-medium">單數南下、雙數北上。</b>南下 {r.southOdd.of} 班全是單數，北上 {r.northEven.of} 班全是雙數（{asOf}）。
            </>
          )}
        </li>
        <li>
          {en ? (
            <>
              <b className="font-medium">Four-digit numbers are almost all limited-day trains.</b> {r.fourDigit.restricted} of {r.fourDigit.total} four-digit trains carry the timetable&apos;s mark for &ldquo;runs only on selected days&rdquo;; none of the {r.threeDigit.total} three-digit trains does ({asOf}).
            </>
          ) : (
            <>
              <b className="font-medium">四位數車次幾乎都是限定星期行駛的班次。</b>四位數 {r.fourDigit.total} 班裡有 {r.fourDigit.restricted} 班標了「只在指定日期行駛」，三位數 {r.threeDigit.total} 班一班都沒標（{asOf}）。
            </>
          )}
        </li>
        <li>
          {en ? (
            <>
              <b className="font-medium">The leading digits hint at the stopping pattern, but the number of stops is not monotonic.</b> For example every 8xx train stops at all 12 stations, while 1xx trains stop at only 5. Always read the real stops from the timetable.
            </>
          ) : (
            <>
              <b className="font-medium">百位數大致對應停靠型態，但不是越大停越多。</b>例如 8 開頭全部停滿 12 站、1 開頭只停 5 站；要知道停哪幾站，還是看時刻表。
            </>
          )}
        </li>
      </ul>

      <h2 className={h2}>{en ? "Series in this timetable · Series" : "各系列在這份時刻表的樣子 · Series"}</h2>
      <SeriesList
        en={en}
        rows={SERIES.map((s, i) => ({ key: s.key, order: i, count: s.count, minStops: s.minStops, maxStops: s.maxStops, routes: s.routes.map(route).join(en ? ", " : "、"), restricted: s.restricted > 0 }))}
      />
      <p className="mt-2 text-xs font-light text-(--muted) leading-relaxed">
        {en
          ? "Routes are given as the end stations in either direction. Extra trains announced for holidays are not in this timetable."
          : "起訖站不分方向。連假另外公告的加開班次不在這份時刻表裡。"}
      </p>
    </>
  );
}
