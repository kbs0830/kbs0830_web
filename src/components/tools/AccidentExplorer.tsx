"use client";

import { useEffect, useState } from "react";
import { BarChart, Tiles } from "@/components/ui/StatCharts";
import SortControl, { type SortOption } from "@/components/ui/SortControl";
import LoadingBlock from "@/components/ui/LoadingBlock";
import { nf } from "@/lib/format";
import { compareBy, useSortState } from "@/lib/client/use-sort";
import { loadAccidents } from "@/lib/accidents/loader";
import { AGE_EN, CAUSE_EN, KIND_EN, TOWN_EN, hasHan, splitSpot } from "@/lib/accidents/labels-en";
import type { Locale } from "@/lib/i18n/config";
import { cellValue, coreBox, hotspotKey, hourSeries, mergeBy, periodIdx, periodTotals, rank, sevTotal, sumAt, type AccidentData, type Period, type Sev } from "@/lib/accidents/model";

// 高雄交通事故探索器（2026-11-30）：年份、嚴重度、範圍三個篩選，一起帶動熱點地圖、熱點排行、時段、肇因、車種、年齡。
// 資料（約 560 KB）進頁面後才抓；頁面外殼與全年統計是伺服器畫好的（page.tsx），這裡只放要互動的部分。

const chip =
  "inline-flex items-center min-h-9 px-3.5 text-sm font-light rounded-full border border-(--border) text-(--text) cursor-pointer whitespace-nowrap transition-colors hover:border-(--accent) aria-pressed:bg-(--text) aria-pressed:border-(--text) aria-pressed:text-(--bg)";
type SpotSort = "n" | "inj" | "a1";
const SPOT_SORT_KEYS: readonly SpotSort[] = ["n", "inj", "a1"];
const spotSortOptions = (en: boolean): SortOption<SpotSort>[] => [
  { key: "n", label: en ? "Crash count" : "事故件數", asc: en ? "Fewest first" : "少 → 多", desc: en ? "Most first" : "多 → 少" },
  { key: "inj", label: en ? "People injured" : "受傷人數", asc: en ? "Fewest first" : "少 → 多", desc: en ? "Most first" : "多 → 少" },
  { key: "a1", label: en ? "Fatal crashes" : "死亡事故", asc: en ? "Fewest first" : "少 → 多", desc: en ? "Most first" : "多 → 少" },
];
const h3 = "mt-10 mb-3 text-[11px] text-(--muted) font-mono tracking-[0.2em] uppercase";
/** 排行條：標籤欄夠寬、可以換行（共用的 ShareList 標籤欄只有 7rem 會截斷，「未保持行車安全距離／間隔」兩個會變成同一個樣子） */
function RankList({ rows, total, en = false }: { rows: [string, number][]; total: number; en?: boolean }) {
  return (
    <ul className="border-y border-(--border) divide-y divide-(--border)">
      {rows.map(([label, n]) => {
        const pct = total > 0 ? (n / total) * 100 : 0;
        return (
          <li key={label} className="grid grid-cols-[minmax(0,11rem)_1fr_5.5rem] items-center gap-3 py-2">
            <span className="text-[15px] sm:text-sm font-light text-(--text) leading-snug" lang={en && hasHan(label) ? "zh-Hant" : undefined}>
              {label}
            </span>
            <span className="h-1.5 bg-(--surface) rounded-full overflow-hidden">
              <span className="block h-full bg-(--accent) rounded-full" style={{ width: `${Math.min(100, pct)}%` }} />
            </span>
            <span className="text-xs text-(--muted) font-mono text-right">
              {nf.format(n)} <span>{pct.toFixed(0)}%</span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

const PX = 560; // 地圖在桌機大約這麼寬（CSS px）；圓點半徑用 px 設計、換成地圖座標單位

export default function AccidentExplorer({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  const tr = (map: Record<string, string>, s: string) => (en ? (map[s] ?? s) : s);
  const [d, setD] = useState<AccidentData | null>(null);
  const [failed, setFailed] = useState(false);
  const [year, setYear] = useState<Period>(null);
  const [sev, setSev] = useState<Sev>("all");
  const [core, setCore] = useState(true);
  const [sel, setSel] = useState<number | null>(null);
  // 熱點排序（2026-12-02，使用者要求所有排名清單都能切換方向）：預設事故件數多 → 少；名次數字永遠是件數排名，selected 用原始索引
  const [spotSort, setSpotSort] = useSortState<SpotSort>("sort", SPOT_SORT_KEYS, { key: "n", dir: "desc" });

  useEffect(() => {
    let live = true;
    void (async () => {
      try {
        const data = await loadAccidents();
        if (live) setD(data);
      } catch {
        if (live) setFailed(true);
      }
    })();
    return () => {
      live = false;
    };
  }, []);

  if (failed)
    return (
      <p role="alert" className="text-sm text-(--warn)">
        {en ? "Failed to load the data. Please refresh and try again." : "資料載入失敗，請重新整理再試一次。"}
      </p>
    );
  // 佔位高度＝資料載入後整個工具的實際高度（2026-12-01 量的：手機 411px 是 3484px、桌機 2707px）。原本固定 520px：
  // 1080 高的螢幕上，下面的「這些數字怎麼來的」本來看得到，資料一到被推到 3000px 以下（桌機實機檢查，1920×1080 的 CLS 0.103）；
  // 手機跟 768 高的視窗那一段本來就在畫面外，所以之前量不到
  if (!d) return <LoadingBlock label={en ? "Loading crash data…" : "載入事故資料…"} className="min-h-[3484px] sm:min-h-[2707px]" />;

  const ny = d.years.length;
  const idx = periodIdx(ny, year);
  const totals = periodTotals(d, idx);
  const denom = sevTotal(totals, sev);
  const spots = d.hotspots[hotspotKey(d, year, sev)] ?? [];
  const periodLabel = year === null ? `${d.years[0]}–${d.years.at(-1)}` : String(d.years[year]);
  const sevLabel = en ? (sev === "a1" ? "fatal crashes (A1)" : "fatal and injury crashes (A1 + A2)") : sev === "a1" ? "死亡事故（A1）" : "傷亡事故（A1＋A2）";

  const vbAll = d.geo.vb;
  const view = core ? coreBox(d) : vbAll;
  const unit = view[2] / PX; // 1 CSS px ＝ 多少地圖座標單位
  const dots = d.cells
    .map((c) => ({ x: vbAll[0] + c[0] / 1000, y: vbAll[1] + c[1] / 1000, v: cellValue(c, ny, idx, sev) }))
    .filter((c) => c.v > 0 && c.x >= view[0] && c.x <= view[0] + view[2] && c.y >= view[1] && c.y <= view[1] + view[3])
    .toSorted((a, b) => b.v - a.v); // 大的先畫、小的壓在上面
  // 點的大小與濃淡都跟「這個畫面裡最大的格子」比（開根號，不然少數幾個大格子把其他都壓成一點點）。
  // 基本半徑接近格子本身的大小（市區放大時約 4 px），所以疊在一起也看得出哪裡濃哪裡淡，不會糊成一整片
  const vmax = Math.max(1, ...dots.map((c) => c.v));
  const t = (v: number) => Math.sqrt(v / vmax);
  const radius = (v: number) => (sev === "a1" ? 2.6 + 4.4 * t(v) : 1.5 + 4.5 * t(v)) * unit;
  const opacity = (v: number) => (sev === "a1" ? 0.72 : 0.16 + 0.62 * t(v));
  const dotColor = sev === "a1" ? "var(--warn)" : "var(--accent)";
  const picked = sel !== null ? spots[sel] : undefined;

  const hours = hourSeries(d, idx, sev);
  const hourMax = Math.max(1, ...hours);
  const causeRows = rank(mergeBy(d.causes, sev), idx, denom, 10);
  const kindRows = rank(mergeBy(d.involve, sev), idx, denom, 7).filter((r) => r.label !== "未填");
  const first = rank(mergeBy(d.firstKind, sev), idx, denom, 6).filter((r) => r.label !== "未填");
  const ageSrc = sev === "a1" ? [d.ages.A1] : [d.ages.A1, d.ages.A2];
  const ageRows: [string, number][] = d.ages.A1.labels.map((l, i) => [l, ageSrc.reduce((s, a) => s + sumAt(a.counts[i], idx), 0)]);
  const ageTotal = ageRows.reduce((s, r) => s + r[1], 0);
  const usable = year === null ? null : d.geoUsable[String(d.years[year])];

  return (
    <div>
      {/* 320px（2026-11-30，e2e/overflow-320.spec.ts 抓到，整頁多 26px）：原因是「嚴重度」兩顆按鈕不換行、把篩選格線撐寬，所以按鈕群組要 flex-wrap。
          年份列不用 min-w-0：它是 overflow-x-auto 的捲動容器，flex 子項的自動最小寬度本來就是 0（在正式站拿掉量過，還是 0 溢出）。文章 overflow-320-every-page */}
      <div className="grid gap-3 mb-6" aria-label={en ? "Filters" : "篩選"}>
        <div className="flex items-center gap-3 min-w-0">
          <span className={`shrink-0 ${en ? "w-16" : "w-10"} text-[11px] text-(--muted) font-mono tracking-wide`}>{en ? "Year" : "年份"}</span>
          <div role="group" aria-label={en ? "Year" : "年份"} className="flex gap-1.5 overflow-x-auto py-0.5 [scrollbar-width:none]">
            <button type="button" className={chip} aria-pressed={year === null} onClick={() => (setYear(null), setSel(null))}>
              {en ? "All" : "全部"}
            </button>
            {d.years.map((y, i) => (
              <button key={y} type="button" className={chip} aria-pressed={year === i} onClick={() => (setYear(i), setSel(null))}>
                {y}
              </button>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          <span className={`shrink-0 ${en ? "w-16" : "w-10"} text-[11px] text-(--muted) font-mono tracking-wide`}>{en ? "Severity" : "嚴重度"}</span>
          <div role="group" aria-label={en ? "Severity" : "嚴重度"} className="flex flex-wrap gap-1.5">
            <button type="button" className={chip} aria-pressed={sev === "all"} onClick={() => (setSev("all"), setSel(null))}>
              {en ? "Fatal + injury (A1 + A2)" : "傷亡事故（A1＋A2）"}
            </button>
            <button type="button" className={chip} aria-pressed={sev === "a1"} onClick={() => (setSev("a1"), setSel(null))}>
              {en ? "Fatal only (A1)" : "只看死亡事故（A1）"}
            </button>
          </div>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          <span className={`shrink-0 ${en ? "w-16" : "w-10"} text-[11px] text-(--muted) font-mono tracking-wide`}>{en ? "Area" : "範圍"}</span>
          <div role="group" aria-label={en ? "Map area" : "地圖範圍"} className="flex gap-1.5">
            <button type="button" className={chip} aria-pressed={core} onClick={() => setCore(true)}>
              {en ? "Urban" : "市區"}
            </button>
            <button type="button" className={chip} aria-pressed={!core} onClick={() => setCore(false)}>
              {en ? "Whole city (incl. mountains)" : "全市（含山區）"}
            </button>
          </div>
        </div>
      </div>

      <Tiles
        idPrefix="acc"
        lang={en ? "en" : undefined}
        items={[
          [
            nf.format(totals.accidents),
            en ? `${periodLabel} fatal and injury crashes` : `${periodLabel} 傷亡事故`,
            en ? <>A1 + A2. One crash counts once (the raw data has one row per person involved).</> : <>A1＋A2。一起事故算一件（原始資料一列是一位當事者）。</>,
          ],
          [nf.format(totals.a1), en ? "of which fatal (A1)" : "其中死亡事故（A1）", en ? <>Crashes where someone died at the scene or within 24 hours.</> : <>當場或 24 小時內死亡的事故。</>],
          [
            nf.format(totals.dead),
            en ? "Deaths" : "死亡人數",
            en ? <>People who died within 24 hours in A1 crashes. Official 30-day death statistics are higher.</> : <>A1 事故裡 24 小時內死亡的人數，官方「30 日死亡」統計會比這個高。</>,
          ],
          [nf.format(totals.injured), en ? "Injured" : "受傷人數", en ? <>Total injured in A2 (injury) crashes and in A1 crashes.</> : <>A2（受傷）事故與 A1 事故裡的受傷人數合計。</>],
        ]}
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px] items-start">
        <figure>
          <svg
            viewBox={view.join(" ")}
            className="w-full max-w-xl h-auto rounded-sm bg-(--surface) touch-manipulation"
            role="img"
            aria-label={en ? `Hotspot map of ${sevLabel} in ${core ? "urban" : "all of"} Kaohsiung, ${periodLabel}: ${nf.format(denom)} crashes; the hotspot ranking is in the list beside it` : `高雄${core ? "市區" : "全市"}${periodLabel}年${sevLabel}熱點地圖，共 ${nf.format(denom)} 起；熱點排行在旁邊的表格`}
          >
            {d.geo.towns.map((t) => (
              <path key={t.n} d={t.d} fill="var(--bg)" stroke="var(--border)" strokeWidth={0.8} vectorEffect="non-scaling-stroke" fillRule="evenodd" />
            ))}
            {core &&
              d.geo.towns.map((t) => (
                <text key={`l${t.n}`} x={t.a[0]} y={t.a[1]} fontSize={10 * unit} textAnchor="middle" style={{ fill: "var(--muted)", pointerEvents: "none" }} opacity={0.7}>
                  {en ? (TOWN_EN[t.n] ?? t.n.replace(/區$/, "")) : t.n.replace(/區$/, "")}
                </text>
              ))}
            {dots.map((c, i) => (
              <circle key={i} cx={c.x} cy={c.y} r={radius(c.v)} style={{ fill: dotColor }} fillOpacity={opacity(c.v)}>
                <title>{en ? `${c.v} ${sev === "a1" ? "fatal crashes" : "fatal or injury crashes"}` : `${c.v} 起${sev === "a1" ? "死亡事故" : "傷亡事故"}`}</title>
              </circle>
            ))}
            {picked && (
              <circle cx={vbAll[0] + picked.xy[0] / 1000} cy={vbAll[1] + picked.xy[1] / 1000} r={11 * unit} fill="none" style={{ stroke: "var(--text)" }} strokeWidth={2} vectorEffect="non-scaling-stroke" />
            )}
          </svg>
          <figcaption className="text-[11px] text-(--muted) font-light leading-relaxed mt-2">
            {en ? (
              <>
                One dot is a grid cell of about 200 m; a bigger dot means more crashes in that cell ({sev === "a1" ? "red" : "blue"}). {periodLabel}: {nf.format(denom)} {sev === "a1" ? "fatal crashes" : "fatal and injury crashes"}
                {usable !== null
                  ? `; ${((1 - usable) * 100).toFixed(0)}% of crashes in this year have unusable coordinates (default values or out of range) and are not counted in the map or ranking`
                  : "; crashes with unusable coordinates (default values or out of range, roughly 10–20% in each year) are not drawn on the map"}
                .
              </>
            ) : (
              <>
                一個點＝約 200 公尺見方的格子，點越大＝該格事故越多（{sev === "a1" ? "紅" : "藍"}色）。{periodLabel} 年共 {nf.format(denom)} 起{sev === "a1" ? "死亡事故" : "傷亡事故"}
                {usable !== null ? `；這一年有 ${((1 - usable) * 100).toFixed(0)}% 的事故座標不可用（填成預設值或範圍外），地圖與排行沒有算進去` : "；座標不可用（填成預設值或範圍外，各年約一到兩成）的事故沒有畫在地圖上"}。
              </>
            )}
          </figcaption>
        </figure>

        <div>
          <p className="text-[11px] text-(--muted) font-mono tracking-wide mb-2">
            {en ? `Hotspot ranking · ${periodLabel} · ${sevLabel}` : `熱點排行 · ${periodLabel} · ${sevLabel}`}
          </p>
          <SortControl options={spotSortOptions(en)} value={spotSort} onChange={setSpotSort} locale={en ? "en" : "zh-Hant"} className="mb-2" />
          <ol className="divide-y divide-(--border) border-y border-(--border)">
            {spots.map((s, oi) => ({ s, i: oi })).toSorted(compareBy(({ s }) => s[spotSort.key], spotSort.dir)).map(({ s, i }) => (
              <li key={`${s.name}-${i}`}>
                <button
                  type="button"
                  aria-pressed={sel === i}
                  onClick={() => setSel(sel === i ? null : i)}
                  className="w-full grid grid-cols-[1.5rem_1fr_auto] gap-x-2 items-baseline text-left py-2.5 cursor-pointer hover:bg-(--surface) aria-pressed:bg-(--surface)"
                >
                  <span className="text-[11px] text-(--muted) font-mono">{i + 1}</span>
                  <span className="min-w-0">
                    {en ? (
                      <>
                        <span className="block text-sm font-light text-(--text) truncate">
                          Near <span lang="zh-Hant">{splitSpot(s.name).road}</span>
                          {splitSpot(s.name).town ? `, ${splitSpot(s.name).town}` : ""}
                        </span>
                        <span className="block text-[11px] text-(--muted) font-light truncate">
                          {s.a1 > 0 ? `${s.a1} fatal · ` : ""}
                          {nf.format(s.inj)} injured · <span lang={hasHan(tr(CAUSE_EN, s.cause)) ? "zh-Hant" : undefined}>{tr(CAUSE_EN, s.cause)}</span>
                        </span>
                      </>
                    ) : (
                      <>
                        <span className="block text-sm font-light text-(--text) truncate">{s.name} 一帶</span>
                        <span className="block text-[11px] text-(--muted) font-light truncate">
                          {s.a1 > 0 ? `死亡事故 ${s.a1} 起 · ` : ""}受傷 {nf.format(s.inj)} 人 · {s.cause}
                        </span>
                      </>
                    )}
                  </span>
                  <span className="text-sm font-mono text-(--text)">{nf.format(s.n)}</span>
                </button>
              </li>
            ))}
          </ol>
          <p className="mt-2 text-[11px] text-(--muted) font-light leading-relaxed">
            {en
              ? `The right-hand number is the crash count (${sev === "a1" ? "fatal crashes" : "fatal and injury crashes"}). Places with many crashes are usually places with a lot of traffic, and this data has no traffic volumes, so it means "many crashes", not "more dangerous". Place names are shown as they appear in the police data.`
              : `右欄是事故件數（${sev === "a1" ? "死亡事故" : "傷亡事故"}）。件數多的地方通常也是車流量大的地方，這份資料沒有車流量，所以是「事故多」，不是「比較危險」。`}
          </p>
        </div>
      </div>

      <h3 className={h3}>{en ? "By hour of the day" : "一天裡的哪個時段 · By hour"}</h3>
      <BarChart
        label={en ? `${sevLabel} by hour, ${periodLabel}` : `${periodLabel} 年${sevLabel}各小時事故數`}
        bars={hours.map((v, h) => ({ key: String(h), value: v, title: en ? `${h}:00–${h}:59  ${nf.format(v)} crashes` : `${h}:00–${h}:59　${nf.format(v)} 起` }))}
        caption={
          <>
            <span>{en ? "0:00" : "0 時"}</span>
            <span>6</span>
            <span>12</span>
            <span>18</span>
            <span>{en ? "23:00" : "23 時"}</span>
          </>
        }
      />
      <p className="mt-3 text-sm text-(--text) font-light leading-relaxed">
        {en
          ? `The busiest hour is ${hours.indexOf(hourMax)}:00 to ${hours.indexOf(hourMax) + 1}:00, with ${nf.format(hourMax)} crashes (${denom ? ((hourMax / denom) * 100).toFixed(1) : 0}%).`
          : `最多的是 ${hours.indexOf(hourMax)} 點到 ${hours.indexOf(hourMax) + 1} 點，${nf.format(hourMax)} 起（${denom ? ((hourMax / denom) * 100).toFixed(1) : 0}%）。`}
      </p>

      <h3 className={h3}>{en ? "Main cause, as first assessed by police" : "警方初判的主要肇因 · Main cause"}</h3>
      <RankList rows={causeRows.map((r) => [tr(CAUSE_EN, r.label), r.n])} total={denom} en={en} />
      <p className="mt-2 text-[11px] text-(--muted) font-light leading-relaxed">
        {en ? "The cause is the preliminary assessment of the police who handled the crash, not a final finding of fault; each crash counts one main cause, taken from the first party." : "肇因是處理事故的警方「初步研判」，不等於最後的責任認定；一起事故只算一個主要肇因（第 1 當事者的）。"}
      </p>

      <h3 className={h3}>{en ? "Vehicle types involved" : "涉入的車種 · Who was involved"}</h3>
      <RankList rows={kindRows.map((r) => [tr(KIND_EN, r.label), r.n])} total={denom} en={en} />
      <p className="mt-2 text-[11px] text-(--muted) font-light leading-relaxed">
        {en ? "\"Involved\" means someone in the crash belongs to this category. One crash can involve several types, so the percentages add up to more than 100%." : "「涉入」＝這起事故的當事者裡有這個類別，一起事故可以同時涉入好幾種，所以比例加起來會超過 100%。"}
      </p>

      <h3 className={h3}>{en ? "First party" : "第 1 當事者 · First party"}</h3>
      <div className="grid gap-6 sm:grid-cols-2">
        <div>
          <p className="text-[11px] text-(--muted) font-mono tracking-wide mb-1">{en ? "Vehicle type" : "車種"}</p>
          <RankList rows={first.map((r) => [tr(KIND_EN, r.label), r.n])} total={denom} en={en} />
        </div>
        <div>
          <p className="text-[11px] text-(--muted) font-mono tracking-wide mb-1">{en ? "Age" : "年齡"}</p>
          <RankList rows={ageRows.map(([l, n]) => [tr(AGE_EN, l), n])} total={ageTotal} en={en} />
        </div>
      </div>
      <p className="mt-2 text-[11px] text-(--muted) font-light leading-relaxed">
        {en
          ? "The \"first party\" is the person the police registered as number 1 (usually the party with greater responsibility, but not always) and is not necessarily the person at fault; ages only count those recorded."
          : "「第 1 當事者」是警方登記的順位 1（通常是肇事責任較重的一方，但不一定），不等於肇事者；年齡只統計有填的。"}
      </p>
    </div>
  );
}
