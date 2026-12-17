"use client";

import { useEffect, useState } from "react";
import ElectionMap from "@/features/election-map/components/ElectionMap";
import "@/features/election-map/components/election.css";
import "./water.css";
import { loadCountyGeo, loadTownGeo } from "@/features/election-map/lib/loader";
import type { CountyGeo, TownGeo } from "@/features/election-map/lib/types";
import { buildCountyMap, buildWaterMap, CLASS_SOURCE, classFill, CLASSES, classify, COUNTIES, COUNTY_EN, countyStat, type CountyStat, DATA, fillFor, LIMIT_MG_L, LIMIT_SOURCE, classCounts, lookup, NODATA_TOWNS, nationalMean, summary, townsByName, townsOf } from "@/features/water-hardness/lib/hardness";

// 台灣自來水硬度地圖（2026-12-02）：第一屏是「選你住的地方 → 軟水或硬水」，地圖在下面。
// 2026-12-02 改版：地圖預設是全台縣市（顏色＝縣市內鄉鎮的簡單平均），點縣市看摘要（平均、範圍、算法）、「看各鄉鎮」才縮放進去；搜尋與下拉選單仍可直接跳到鄉鎮。
// 地圖與選舉地圖共用底圖（public/election/geo-town.json）、載入器、<ElectionMap>；數值與分類在 features/water-hardness/lib/hardness.ts。
// 沒有數值的地方（台北市、金門、連江、台水沒公布的鄉鎮）畫灰色、寫「沒有資料」，不內插。

type Loc = "zh-Hant" | "en";

const T = {
  "zh-Hant": {
    search: "搜尋鄉鎮市區", searchPh: "輸入鄉鎮名，例如 板橋、鳳山", county: "縣市", town: "鄉鎮市區", pickCounty: "選縣市", pickTown: "選鄉鎮市區",
    noDataHit: (c: string) => `${c}沒有各行政區的數值，點進去看原因`, noDataTag: "沒有資料", noDataHeading: "同名但沒有資料的地方：",
    noHit: "找不到。可以改用下面的縣市、鄉鎮選單。", unit: "毫克／公升（mg/L，以碳酸鈣計）",
    limit: "法定上限", ofLimit: (p: number) => `約為上限的 ${p}%`, belowLimit: "低於飲用水水質標準的上限",
    src: "資料來源", srcWhat: "台灣自來水公司「用戶水質資訊公開」", updated: "資料集更新於", noDate: "資料沒有附採樣日期，數值是台水公布的該鄉鎮代表值，不是你家水龍頭的實測。",
    prompt: "選一個縣市和鄉鎮市區，看你家的水是軟水還是硬水。",
    pickInCounty: "點地圖上的鄉鎮，或用上面的選單選一個鄉鎮市區，看你住的地方。",
    natHint: "全台縣市地圖：點一個縣市看平均與範圍，再點「看各鄉鎮」。", natMapLabel: "全台灣縣市自來水總硬度地圖（縣市顏色是鄉鎮簡單平均的分級）",
    readoutNat: "點地圖上的縣市看平均與範圍；灰色是沒有鄉鎮數值。", natLegendNote: "縣市的顏色是「該縣市有數值的鄉鎮，數值簡單平均」的分級。平均會蓋住差異（例如同一縣市可能從軟水到很硬都有），所以每個縣市都同時寫出最小到最大；要看自己住的地方請點進去看鄉鎮。分級門檻是美國地質調查所（USGS）的通用分級，不是台灣法規。",
    natCap: "全台各縣市的鄉鎮平均總硬度", hMean: "鄉鎮平均", hRange: "鄉鎮範圍", hN: "鄉鎮數",
    sortLabel: "排序", sortOpt: { desc: "硬度高→低", asc: "硬度低→高", name: "名稱" },
    close: "關閉", seeTowns: "看各鄉鎮 →", seeMap: "看各區地圖 →",
    meanLabel: "鄉鎮平均", lowest: "最低", highest: "最高",
    medianLine: (m: number, n: number) => `中位數 ${m}，${n} 個鄉鎮市區有數值`,
    method: "算法：把這個縣市每個有數值的鄉鎮市區的數值加起來除以個數（簡單平均，每個鄉鎮同權）。資料沒有供水人口、用戶數或採樣筆數，沒辦法加權，所以這不是「住在這個縣市的人平均喝到的水」。",
    spreadWarn: (a: string, b: string) => `縣市平均蓋住了差異：這個縣市的鄉鎮從${a}到${b}都有，請點進去看你住的鄉鎮。`,
    spreadSame: "這個縣市的鄉鎮都落在同一個分級，差異不大。",
    classMix: (parts: string) => `各分級的鄉鎮數：${parts}`,
    vsCounty: (c: string, m: number, lo: number, hi: number) => `對照：${c}的鄉鎮簡單平均是 ${m} mg/L，範圍 ${lo}–${hi}。`,
    noCounty: (c: string) => `${c}：這份資料沒有涵蓋。台水公布的資料只有 19 個縣市，沒有的地方不猜、不內插。`,
    taipei: "台北市的水由臺北自來水事業處供應，只公布 3 座淨水場的數值，沒有各行政區的對照，所以地圖上 12 區都是灰色。3 座淨水場的清水都屬軟水：",
    plant: "淨水場", plants: { 直潭淨水場: "直潭", 長興淨水場: "長興", 公館淨水場: "公館" } as Record<string, string>,
    taipeiSrc: "臺北自來水事業處「各淨水場清水水質」", taipeiNote: "每個淨水場供水到哪些區沒有隨資料公布；山區少數水源的數值較高，這裡不列。實際以水費單上的供水單位為準。",
    scaleLabel: (v: number, c: string) => `${v} mg/L，${c}；刻度 0 到 ${LIMIT_MG_L}，右側虛線是法定上限`,
    quickLabel: "小區塊與離島", mapLabel: "全台灣鄉鎮市區自來水總硬度地圖", countyMapLabel: (c: string) => `${c}各鄉鎮市區自來水總硬度地圖`, loading: "地圖載入中…",
    legend: "圖例", none: "沒有資料", legendNote: "分級門檻是美國地質調查所（USGS）的通用分級，不是台灣法規；顏色由淡到濃＝由軟到硬，每一格旁邊都有文字。",
    readout: (n: string, v: number, c: string) => `${n}：${v} mg/L，${c}`, readoutNone: "點地圖上的鄉鎮看數值；灰色是沒有資料。",
    listCap: (c: string) => `${c}各鄉鎮市區的總硬度`, hName: "鄉鎮市區", hVal: "mg/L", hCls: "分類", back: "回到全台",
    error: "地圖載入失敗，上面的查詢仍可使用；請重新整理再試。",
    showAll: (n: number) => `顯示全部 ${n} 筆`, showLess: "只看前 10 筆", shown: (a: number, n: number) => `目前顯示 ${a}／${n} 筆`,
    kbd: "方向鍵在地圖上移動，Enter 選取",
    genNote: "全台只有台水公布的 19 縣市、341 個鄉鎮市區有數值；金門、連江、台北市沒有行政區數值。鄉鎮界是 2010 年版、經過簡化，之後的行政區微調沒有反映。",
  },
  en: {
    search: "", searchPh: "", county: "County / city", town: "Township / district", pickCounty: "Choose a county or city", pickTown: "Choose a district",
    noDataHit: (c: string) => c, noDataTag: "", noDataHeading: "",
    noHit: "", unit: "mg/L as CaCO₃",
    limit: "Legal limit", ofLimit: (p: number) => `about ${p}% of the limit`, belowLimit: "below the limit in Taiwan's drinking water quality standards",
    src: "Source", srcWhat: "Taiwan Water Corporation, “Water Quality Information Disclosure”", updated: "dataset last updated", noDate: "The data has no sampling date. The value is the figure Taiwan Water publishes for that township, not a measurement at your tap.",
    prompt: "Choose a county and a township to see whether your tap water is soft or hard.",
    pickInCounty: "Tap a township on the map, or choose one in the menu above, to see where you live.",
    natHint: "Whole-Taiwan map: tap a county for its average and range, then “See townships”.", natMapLabel: "Map of tap-water total hardness by county in Taiwan (county colour is the class of its townships' simple average)",
    readoutNat: "Tap a county on the map for its average and range; grey means no township values.", natLegendNote: "A county's colour is the class of the simple average of its townships' values. An average hides differences (one county can run from soft to very hard), so every county also shows its lowest to highest township; tap in to see your own township. Class thresholds are the general USGS scale, not Taiwanese regulation.",
    natCap: "Township-average total hardness by county", hMean: "Township average", hRange: "Township range", hN: "Townships",
    sortLabel: "Sort", sortOpt: { desc: "Hardest first", asc: "Softest first", name: "Name" },
    close: "Close", seeTowns: "See townships →", seeMap: "See district map →",
    meanLabel: "Township average", lowest: "lowest", highest: "highest",
    medianLine: (m: number, n: number) => `median ${m}; ${n} townships have values`,
    method: "How it is computed: the values of the county's townships that have data are added up and divided by their number (a simple average, every township counts the same). The data has no served population, customer count or sample count, so it cannot be weighted; this is not the water the average resident of the county drinks.",
    spreadWarn: (a: string, b: string) => `The county average hides differences: townships here range from ${a} to ${b}. Tap in to see your own township.`,
    spreadSame: "All of this county's townships fall in the same class, so the differences are small.",
    classMix: (parts: string) => `Townships per class: ${parts}`,
    vsCounty: (c: string, m: number, lo: number, hi: number) => `For comparison: the simple average of ${c}'s townships is ${m} mg/L, range ${lo}–${hi}.`,
    noCounty: (c: string) => `${c}: not covered by this dataset. Taiwan Water publishes 19 counties and cities only; nothing is guessed or interpolated.`,
    taipei: "Taipei City's water comes from the Taipei Water Department, which publishes values for 3 treatment plants but no district breakdown, so all 12 districts are grey on the map. All three plants' treated water is soft:",
    plant: "Treatment plant", plants: { 直潭淨水場: "Zhitan", 長興淨水場: "Changxing", 公館淨水場: "Gongguan" } as Record<string, string>,
    taipeiSrc: "Taipei Water Department, “Treated Water Quality by Plant”", taipeiNote: "Which districts each plant serves is not published with the data, and a few mountain sources with higher values are not listed here. Check the supplier on your water bill.",
    scaleLabel: (v: number, c: string) => `${v} mg/L, ${c}; scale 0 to ${LIMIT_MG_L}, dashed line on the right is the legal limit`,
    quickLabel: "Small areas & islands", mapLabel: "Map of tap-water total hardness by township in Taiwan", countyMapLabel: (c: string) => `Map of tap-water total hardness by township in ${c}`, loading: "Loading map…",
    legend: "Legend", none: "No data", legendNote: "Class thresholds are the general USGS scale, not Taiwanese regulation. Lighter to darker = softer to harder, and every swatch has a text label.",
    readout: (n: string, v: number, c: string) => `${n}: ${v} mg/L, ${c}`, readoutNone: "Tap a township on the map; grey means no data.",
    listCap: (c: string) => `Total hardness by township in ${c}`, hName: "Township", hVal: "mg/L", hCls: "Class", back: "Back to Taiwan",
    error: "The map failed to load; the lookup above still works. Please reload.",
    showAll: (n: number) => `Show all ${n}`, showLess: "Show top 10 only", shown: (a: number, n: number) => `Showing ${a} of ${n}`,
    kbd: "Arrow keys move around the map, Enter selects",
    genNote: "Only the 19 counties and cities Taiwan Water publishes (341 townships) have values; Taipei City, Kinmen and Lienchiang have no district-level values. Township boundaries are the simplified 2010 version.",
  },
} as const;

const QUICK = ["台北市", "基隆市", "新竹市", "嘉義市", "澎湖縣", "金門縣", "連江縣"];

/** 表格預設只列前幾筆（2026-12-03 健檢包 F：鄉鎮表最長 30 多列、縣市表 22 列，手機上要捲好幾屏才到下面的說明） */
const TOP = 10;

const han = (en: boolean, s: string) => (en ? <span lang="zh-Hant">{s}</span> : s);

export default function WaterApp({ locale = "zh-Hant" }: { locale?: Loc }) {
  const en = locale === "en";
  const t = T[locale];
  /** 已點進去的縣市（鄉鎮地圖）；"" ＝ 全台縣市圖 */
  const [county, setCounty] = useState("");
  const [town, setTown] = useState("");
  /** 全台縣市圖上點到、還沒點進去的縣市（桌機是上方卡片、手機是底部抽屜） */
  const [peek, setPeek] = useState("");
  const [q, setQ] = useState("");
  const [geo, setGeo] = useState<TownGeo | null>(null);
  const [cGeo, setCGeo] = useState<CountyGeo | null>(null);
  const [failed, setFailed] = useState(false);
  const [hover, setHover] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  /** 列表排序（縣市表、鄉鎮表共用）：硬度高→低（預設）、低→高、名稱 */
  const [sort, setSort] = useState<"desc" | "asc" | "name">("desc");
  /** 表格展開全部（換縣市時收回去） */
  const [allRows, setAllRows] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    void (async () => {
      try {
        const [g, cg] = await Promise.all([loadTownGeo(), loadCountyGeo()]);
        if (live) {
          setGeo(g);
          setCGeo(cg);
        }
      } catch {
        if (live) setFailed(true);
      }
      // 網址帶狀態（?county=高雄市&town=鳳山）：載入時讀一次（不用 useSearchParams，才不用把整個元件包進 Suspense、伺服器端照樣輸出 HTML），之後每次變動用 replaceState 寫回
      if (!live) return;
      const p = new URLSearchParams(location.search);
      const c = (p.get("county") ?? "").replaceAll("臺", "台");
      if ((COUNTIES as readonly string[]).includes(c)) {
        setCounty(c);
        const k = p.get("town") ?? "";
        if (k && DATA.towns[c]?.[k]) setTown(k);
      }
      setReady(true);
    })();
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    const p = new URLSearchParams();
    if (county) p.set("county", county);
    if (county && town) p.set("town", town);
    const s = p.toString();
    history.replaceState(history.state, "", s ? `?${s}` : location.pathname);
  }, [ready, county, town]);

  const cName = (c: string) => (en ? (COUNTY_EN[c] ?? c) : c);
  const drilled = !!county;
  const hasTowns = !!county && !!DATA.towns[county];
  const row = county && town ? lookup(county, town) : null;
  const sum = summary();
  const nat = nationalMean();
  const counts = classCounts();
  const countyStats = COUNTIES.map((c) => ({ c, st: countyStat(c) }));
  const stOf = (c: string) => countyStats.find((x) => x.c === c)?.st ?? null;
  const natView = cGeo ? buildCountyMap(cGeo, locale) : null;
  const townView = geo && hasTowns ? buildWaterMap(county, geo, locale) : null;
  const view = drilled ? (hasTowns ? townView : null) : natView;
  const sel = drilled ? (county && town ? `${county}/${town}` : null) : peek || null;

  // 搜尋（中文介面）：鄉鎮名包含輸入字的前 8 筆。知道鄉鎮時一步到位，不用先點縣市
  const hits = (() => {
    const s = q.trim().replaceAll("臺", "台");
    if (s.length < 1) return [];
    const out: { c: string; k: string; name: string }[] = [];
    for (const c of Object.keys(DATA.towns)) for (const r of townsByName(c)) if (`${c}${r.name}`.replaceAll("臺", "台").includes(s) || r.k.includes(s)) out.push({ c, k: r.k, name: r.name });
    return out.slice(0, 8);
  })();
  // 搜到的名字在「整個縣市沒有行政區數值」的地方（台北市大安區…）：列出來並說明沒資料，不要只給同名的別縣市
  const noDataHits = (() => {
    const s = q.trim().replaceAll("臺", "台");
    if (s.length < 1) return [];
    const out: { c: string; name: string }[] = [];
    for (const [c, names] of Object.entries(NODATA_TOWNS)) for (const name of names) if (`${c}${name}`.includes(s)) out.push({ c, name });
    return out.slice(0, 6);
  })();

  const pick = (c: string, k: string) => {
    setCounty(c);
    setTown(k);
    setPeek("");
    setQ("");
  };
  const drillIn = (c: string) => {
    setCounty(c);
    setTown("");
    setPeek("");
    setHover(null);
  };
  const toNation = () => {
    setCounty("");
    setTown("");
    setPeek("");
    setHover(null);
  };
  const onMap = (key: string) => {
    if (!drilled) return setPeek(key);
    const i = key.indexOf("/");
    pick(key.slice(0, i), key.slice(i + 1));
  };
  const sortBar = (
    <div className="wh-sort" role="group" aria-label={t.sortLabel}>
      <span>{t.sortLabel}</span>
      {(["desc", "asc", "name"] as const).map((m) => (
        <button key={m} type="button" aria-pressed={sort === m} onClick={() => setSort(m)}>{t.sortOpt[m]}</button>
      ))}
    </div>
  );
  const sortedCounties = countyStats.toSorted((a, b) => {
    if (sort === "name") return 0; // COUNTIES 本身是北到南
    // 沒有數值的縣市一律排最後
    if (!a.st || !b.st) return a.st ? -1 : b.st ? 1 : 0;
    return sort === "desc" ? b.st.mean - a.st.mean : a.st.mean - b.st.mean;
  });
  const sortedTowns = hasTowns ? (sort === "name" ? townsByName(county) : sort === "asc" ? townsOf(county) : townsOf(county).toReversed()) : [];
  // 前 10 筆：選到的那一列在 10 名之後就自動整張展開（不然選了卻看不到）
  const tableKey = county || "nation";
  const expanded = allRows === tableKey;
  const selIdxC = sortedCounties.findIndex((x) => x.c === peek);
  const selIdxT = sortedTowns.findIndex((r) => r.k === town);
  const showCounties = expanded || selIdxC >= TOP ? sortedCounties : sortedCounties.slice(0, TOP);
  const showTowns = expanded || selIdxT >= TOP ? sortedTowns : sortedTowns.slice(0, TOP);
  const moreBtn = (shown: number, total: number) =>
    total > TOP && (
      <div className="wh-more">
        <span>{t.shown(shown, total)}</span>
        {(expanded || shown < total) && (
          <button type="button" aria-expanded={shown === total} onClick={() => setAllRows(shown === total ? null : tableKey)}>
            {shown === total ? t.showLess : t.showAll(total)}
          </button>
        )}
      </div>
    );
  const hoverUnit = view?.units.find((u) => u.k === (hover ?? sel));
  const readout = hoverUnit && !hoverUnit.nodata ? hoverUnit.tip : null;
  const peekSt = peek ? stOf(peek) : null;

  return (
    <div className="elx wh">
      <div className="wh-find">
        {!en && (
          <label>
            <span className="wh-lab">{t.search}</span>
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.searchPh} autoComplete="off" enterKeyHint="search" />
          </label>
        )}
        {!en && q.trim() && (
          <ul className="wh-hits" aria-live="polite">
            {hits.length === 0 && noDataHits.length === 0 ? <li className="elx-pt">{t.noHit}</li> : hits.map((h) => (
              <li key={`${h.c}/${h.k}`}>
                <button type="button" onClick={() => pick(h.c, h.k)}>{h.c}{h.name}</button>
              </li>
            ))}
            {noDataHits.map((h) => (
              <li key={`nodata/${h.c}${h.name}`} data-testid="wh-nodata-hit">
                <button type="button" className="wh-nodata-hit" onClick={() => { drillIn(h.c); setQ(""); }}>
                  {h.c}{h.name}<small>{t.noDataTag}：{t.noDataHit(h.c)}</small>
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="wh-selects">
          <label>
            <span className="wh-lab">{t.county}</span>
            <select value={county} onChange={(e) => (e.target.value ? drillIn(e.target.value) : toNation())}>
              <option value="">{t.pickCounty}</option>
              {COUNTIES.map((c) => (
                <option key={c} value={c}>{cName(c)}</option>
              ))}
            </select>
          </label>
          <label>
            <span className="wh-lab">{t.town}</span>
            <select value={town} onChange={(e) => setTown(e.target.value)} disabled={!hasTowns}>
              <option value="">{t.pickTown}</option>
              {hasTowns && townsByName(county).map((r) => (
                <option key={r.k} value={r.k} lang={en ? "zh-Hant" : undefined}>{r.name}</option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {/* wh-empty：還沒選任何地方時只有一句提示——手機把它縮成只給讀屏的（地圖要在第一屏），選了之後同一個元素長出結果（live region 照常念） */}
      {/* 預設答案（稽核模式 2，2026-12-13）：還沒選任何地方時第一屏就有數字——全台平均與各級鄉鎮數；選了縣市或鄉鎮後讓位給結果。
          平均是鄉鎮簡單平均（同權重），不是居民實際喝到的；日期是台水資料集更新日，資料沒有採樣日 */}
      {!row && !drilled && (
        <p className="wh-nat" data-testid="wh-nat">
          {en
            ? <>Across Taiwan, the average township reads <b>{nat.mean} mg/L</b> ({nat.cls.en.toLowerCase()}): {counts.soft} soft, {counts.moderate} moderately hard, {counts.hard} hard, {counts["very-hard"]} very hard of {sum.n} townships. Simple average, dataset updated {DATA.sourceUpdated.taiwater}.</>
            : <>全台鄉鎮平均 <b>{nat.mean} mg/L</b>（{nat.cls.zh}）：{sum.n} 個鄉鎮裡軟水 {counts.soft}、中等硬度 {counts.moderate}、硬水 {counts.hard}、很硬 {counts["very-hard"]}。簡單平均，台水資料集更新於 {DATA.sourceUpdated.taiwater}；點地圖看你的縣市。</>}
        </p>
      )}

      <section className={row || drilled ? "wh-result" : "wh-result wh-empty"} aria-live="polite" aria-label={en ? "Result" : "查詢結果"}>
        {row ? (
          <>
            <TownCard county={county} row={row} en={en} t={t} cName={cName} />
            {stOf(county) && <p className="wh-meta">{t.vsCounty(cName(county), stOf(county)!.mean, stOf(county)!.min, stOf(county)!.max)}</p>}
          </>
        ) : drilled && county === "台北市" ? <TaipeiCard en={en} t={t} /> : drilled && !hasTowns ? (
          <p className="wh-meta" style={{ marginTop: 0 }}>{t.noCounty(cName(county))}</p>
        ) : drilled && stOf(county) ? (
          <>
            <CountyCard st={stOf(county)!} en={en} t={t} cName={cName} />
            <p className="wh-meta">{t.pickInCounty}</p>
          </>
        ) : (
          <>
            <p className="wh-meta" style={{ marginTop: 0 }}>{t.prompt}</p>
            <p className="wh-meta">{en ? `Values for ${sum.n} townships in ${sum.counties} counties and cities, ${sum.min}–${sum.max} mg/L.` : `全台 ${sum.n} 個鄉鎮市區有數值（${sum.counties} 個縣市），範圍 ${sum.min}–${sum.max} mg/L。`}</p>
          </>
        )}
      </section>

      <div className={drilled ? "elx-crumb" : "elx-crumb wh-crumb-nat"} style={{ marginTop: "1.25rem" }}>
        {drilled ? (
          <>
            <button type="button" className="wh-back" onClick={toNation}>{t.back}</button>
            <span aria-hidden="true">›</span>
            <b>{han(en, en ? cName(county) : county)}</b>
          </>
        ) : (
          <span className="wh-meta" style={{ margin: 0 }}>{t.natHint}</span>
        )}
      </div>

      <div className="wh-quick filter-scroll" role="group" aria-label={t.quickLabel}>
        <span>{t.quickLabel}</span>
        {QUICK.map((q) => (
          <button key={q} type="button" aria-pressed={q === county} onClick={() => drillIn(q)}>{en ? (COUNTY_EN[q] ?? q).replace(/ (City|County)$/, "") : q.replace(/[縣市]$/, "")}</button>
        ))}
      </div>

      <div className="wh-legend" role="list" aria-label={t.legend}>
        {CLASSES.map((c) => (
          <span key={c.id} role="listitem">
            <i style={{ background: classFill(c) }} />
            {en ? c.en : c.zh} {c.range}
          </span>
        ))}
        <span role="listitem"><i className="wh-none" />{t.none}</span>
        <span role="listitem" className="wh-asof">{t.updated} {DATA.sourceUpdated.taiwater}</span>
      </div>
      {failed && <p role="alert" className="elx-error">{t.error}</p>}
      <div className="wh-mapbox" onPointerLeave={() => setHover(null)}>
        <ElectionMap
          view={view}
          sel={sel}
          county={hasTowns ? county : null}
          loading={!view && !failed}
          onSelect={onMap}
          ariaLabel={hasTowns ? t.countyMapLabel(cName(county)) : drilled ? t.mapLabel : t.natMapLabel}
          lang={en ? "zh-Hant" : undefined}
          loadingText={t.loading}
          kbdHint={t.kbd}
          // 滑鼠移過不選取（B-25）：捲頁時地圖跑到游標下面會觸發 pointerenter、悄悄換掉選區，且返回無法復原；只有點擊才選（hover 仍更新下方讀數）
          hoverSelect={false}
          onHover={setHover}
        />
      </div>
      {!drilled && peek && (
        // 縣市摘要放在地圖下面（桌機：點完就在眼前，不用捲回上面；手機：固定在畫面底部的抽屜）
        <section className="wh-result wh-sheet" aria-live="polite" aria-label={en ? "County summary" : "縣市摘要"}>
          <button type="button" className="wh-x" onClick={() => setPeek("")} aria-label={t.close}>×</button>
          {peekSt ? <CountyCard st={peekSt} en={en} t={t} cName={cName} /> : peek === "台北市" ? <TaipeiCard en={en} t={t} /> : <><h2>{cName(peek)}</h2><p className="wh-meta" style={{ marginTop: "0.5rem" }}>{t.noCounty(cName(peek))}</p></>}
          <button type="button" className="wh-go" onClick={() => drillIn(peek)}>{peekSt ? t.seeTowns : t.seeMap}</button>
        </section>
      )}
      <p className="wh-read" aria-live="polite">{readout ? (en ? <span lang="zh-Hant">{readout}</span> : readout) : drilled ? t.readoutNone : t.readoutNat}</p>
      <p className="elx-note">{drilled ? t.legendNote : t.natLegendNote}</p>

      {!drilled && (
        <div className="elx-tblwrap">
          {sortBar}
          <table className="elx-list wh-tbl">
            <caption>{t.natCap}</caption>
            <thead>
              <tr><th scope="col">{t.county}</th><th scope="col">{t.hMean}</th><th scope="col">{t.hRange}</th><th scope="col">{t.hN}</th></tr>
            </thead>
            <tbody>
              {showCounties.map(({ c, st }) => (
                <tr key={c} className={c === peek ? "elx-on" : undefined}>
                  <th scope="row"><button type="button" aria-pressed={c === peek} onClick={() => setPeek(c)}>{cName(c)}</button></th>
                  {st ? (
                    <>
                      <td><span className="wh-sw" style={{ background: classFill(st.cls) }} /> {st.mean}</td>
                      <td>{st.min === st.max ? st.min : `${st.min}–${st.max}`}</td>
                      <td>{st.n}</td>
                    </>
                  ) : (
                    <td colSpan={3} className="wh-na">{t.none}</td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
          {moreBtn(showCounties.length, sortedCounties.length)}
        </div>
      )}

      {hasTowns && (
        <div className="elx-tblwrap">
          {sortBar}
          <table className="elx-list wh-tbl">
            <caption>{t.listCap(cName(county))}</caption>
            <thead>
              <tr><th scope="col">{t.hName}</th><th scope="col">{t.hVal}</th><th scope="col">{t.hCls}</th></tr>
            </thead>
            <tbody>
              {showTowns.map((r) => (
                <tr key={r.k} className={r.k === town ? "elx-on" : undefined}>
                  <th scope="row"><button type="button" aria-pressed={r.k === town} onClick={() => setTown(r.k)}>{han(en, r.name)}</button></th>
                  <td>{r.value}</td>
                  <td><span className="wh-sw" style={{ background: fillFor(r.value) }} /> {en ? classify(r.value).en : classify(r.value).zh}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {moreBtn(showTowns.length, sortedTowns.length)}
        </div>
      )}
      <p className="elx-note">{t.genNote}</p>
    </div>
  );
}

type TT = (typeof T)[Loc];

function TownCard({ county, row, en, t, cName }: { county: string; row: { name: string; value: number }; en: boolean; t: TT; cName: (c: string) => string }) {
  const cls = classify(row.value);
  const cn = en ? cls.en : cls.zh;
  const pct = Math.round((row.value / LIMIT_MG_L) * 100);
  const total = LIMIT_MG_L;
  const segs = CLASSES.map((c, i) => {
    const lo = i === 0 ? 0 : CLASSES[i - 1].max;
    const hi = Math.min(c.max, total);
    return { c, w: ((hi - lo) / total) * 100 };
  });
  return (
    <>
      <h2>{en ? <>{cName(county)} · </> : county}{han(en, row.name)}</h2>
      <p className="wh-big">
        <span className="wh-num">{row.value}</span>
        <span className="wh-unit">{t.unit}</span>
      </p>
      <p className="wh-class"><span className="wh-sw" style={{ background: fillFor(row.value) }} />{cn}<span className="wh-unit" style={{ fontWeight: 400 }}> · {cls.range} mg/L</span></p>
      <div className="wh-scale" role="img" aria-label={t.scaleLabel(row.value, cn)}>
        <div className="wh-track">
          {segs.map((s) => <i key={s.c.id} style={{ width: `${s.w}%`, background: classFill(s.c) }} />)}
          <span className="wh-limit" />
          <span className="wh-pin" style={{ left: `${Math.min(row.value, total) / total * 100}%` }} />
        </div>
        <div className="wh-ticks" aria-hidden="true">
          <span style={{ left: 0 }}>0</span><span style={{ left: "20%" }}>60</span><span style={{ left: "40%" }}>120</span><span style={{ left: "60%" }}>180</span><span style={{ left: "100%" }}>{total}</span>
        </div>
      </div>
      <p className="wh-meta">
        {t.limit} {total} mg/L{en ? " (" : "（"}<a href={LIMIT_SOURCE.url} target="_blank" rel="noopener noreferrer">{en ? LIMIT_SOURCE.labelEn : LIMIT_SOURCE.label}</a>{en ? "): " : "）："}{t.belowLimit}{en ? ", " : "，"}{t.ofLimit(pct)}{en ? "." : "。"}
      </p>
      <p className="wh-meta">
        {t.src}{en ? ": " : "："}{t.srcWhat}{en ? ", " : "，"}{t.updated} {DATA.sourceUpdated.taiwater}{en ? ". " : "。"}{t.noDate}
      </p>
      <p className="wh-meta"><a href={CLASS_SOURCE.url} target="_blank" rel="noopener noreferrer">{CLASS_SOURCE.label}</a></p>
    </>
  );
}

function TaipeiCard({ en, t }: { en: boolean; t: TT }) {
  return (
    <>
      <h2>{en ? "Taipei City" : "台北市"}</h2>
      <p className="wh-meta" style={{ marginTop: "0.5rem" }}>{t.taipei}</p>
      <table className="wh-plants">
        <thead><tr><th scope="col">{t.plant}</th><th scope="col">mg/L</th><th scope="col">{en ? "Class" : "分類"}</th></tr></thead>
        <tbody>
          {DATA.taipei.plants.map((p) => (
            <tr key={p.name}>
              <th scope="row">{en ? t.plants[p.name] : p.name}</th>
              <td>{p.value}</td>
              <td><span className="wh-sw" style={{ background: fillFor(p.value) }} /> {en ? classify(p.value).en : classify(p.value).zh}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="wh-meta">{t.src}{en ? ": " : "："}{t.taipeiSrc}{en ? ", " : "，"}{t.updated} {DATA.sourceUpdated.taipei}{en ? ". " : "。"}{t.taipeiNote}</p>
    </>
  );
}

function CountyCard({ st, en, t, cName }: { st: CountyStat; en: boolean; t: TT; cName: (c: string) => string }) {
  const cn = en ? st.cls.en : st.cls.zh;
  const hasNames = (name: string) => (en ? <span lang="zh-Hant">{name}</span> : name);
  const lo = CLASSES.find((c) => st.byClass[c.id] > 0)!;
  const hi = CLASSES.findLast((c) => st.byClass[c.id] > 0)!;
  const parts = CLASSES.filter((c) => st.byClass[c.id] > 0).map((c) => `${en ? c.en : c.zh} ${st.byClass[c.id]}`).join(en ? ", " : "、");
  return (
    <>
      <h2>{cName(st.county)}</h2>
      <p className="wh-big">
        <span className="wh-unit">{t.meanLabel}</span>
        <span className="wh-num">{st.mean}</span>
        <span className="wh-unit">mg/L</span>
      </p>
      <p className="wh-class"><span className="wh-sw" style={{ background: classFill(st.cls) }} />{cn}</p>
      <p className="wh-meta">
        {t.lowest} {st.min}{en ? " (" : "（"}{hasNames(st.minTown)}{en ? "), " : "）、"}{t.highest} {st.max}{en ? " (" : "（"}{hasNames(st.maxTown)}{en ? ")" : "）"}
        {en ? "; " : "；"}{t.medianLine(st.median, st.n)}
      </p>
      <p className="wh-meta">{st.spread > 1 ? t.spreadWarn(en ? lo.en : lo.zh, en ? hi.en : hi.zh) : t.spreadSame} {t.classMix(parts)}</p>
      <p className="wh-meta">{t.method}</p>
    </>
  );
}
