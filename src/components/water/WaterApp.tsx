"use client";

import { useEffect, useMemo, useState } from "react";
import ElectionMap from "@/components/election/ElectionMap";
import "@/components/election/election.css";
import "./water.css";
import { loadCountyGeo, loadTownGeo } from "@/lib/election/loader";
import type { TownGeo, ViewBox } from "@/lib/election/types";
import { buildWaterMap, CLASS_SOURCE, classFill, CLASSES, classify, COUNTIES, COUNTY_EN, countyRange, DATA, fillFor, LIMIT_MG_L, LIMIT_SOURCE, lookup, summary, townsByName, townsOf } from "@/lib/water/hardness";

// 台灣自來水硬度地圖（2026-12-02）：第一屏是「選你住的地方 → 軟水或硬水」，地圖在下面。
// 地圖與選舉地圖共用底圖（public/election/geo-town.json）、載入器、<ElectionMap>；數值與分類在 lib/water/hardness.ts。
// 沒有數值的地方（台北市、金門、連江、台水沒公布的鄉鎮）畫灰色、寫「沒有資料」，不內插。

type Loc = "zh-Hant" | "en";

const T = {
  "zh-Hant": {
    search: "搜尋鄉鎮市區", searchPh: "輸入鄉鎮名，例如 板橋、鳳山", county: "縣市", town: "鄉鎮市區", pickCounty: "選縣市", pickTown: "選鄉鎮市區",
    noHit: "找不到。可以改用下面的縣市、鄉鎮選單。", unit: "毫克／公升（mg/L，以碳酸鈣計）",
    limit: "法定上限", ofLimit: (p: number) => `約為上限的 ${p}%`, belowLimit: "低於飲用水水質標準的上限",
    src: "資料來源", srcWhat: "台灣自來水公司「用戶水質資訊公開」", updated: "資料集更新於", noDate: "資料沒有附採樣日期，數值是台水公布的該鄉鎮代表值，不是你家水龍頭的實測。",
    prompt: "選一個縣市和鄉鎮市區，看你家的水是軟水還是硬水。",
    pickInCounty: (c: string, n: number, lo: number, hi: number) => `${c}有 ${n} 個鄉鎮市區有數值，範圍 ${lo}–${hi} mg/L。再選一個鄉鎮市區，看你住的地方。`,
    noCounty: (c: string) => `${c}：這份資料沒有涵蓋。台水公布的資料只有 19 個縣市，沒有的地方不猜、不內插。`,
    taipei: "台北市的水由臺北自來水事業處供應，只公布 3 座淨水場的數值，沒有各行政區的對照，所以地圖上 12 區都是灰色。3 座淨水場的清水都屬軟水：",
    plant: "淨水場", plants: { 直潭淨水場: "直潭", 長興淨水場: "長興", 公館淨水場: "公館" } as Record<string, string>,
    taipeiSrc: "臺北自來水事業處「各淨水場清水水質」", taipeiNote: "每個淨水場供水到哪些區沒有隨資料公布；山區少數水源的數值較高，這裡不列。實際以水費單上的供水單位為準。",
    scaleLabel: (v: number, c: string) => `${v} mg/L，${c}；刻度 0 到 ${LIMIT_MG_L}，右側虛線是法定上限`,
    quickLabel: "小區塊與離島", mapLabel: "全台灣鄉鎮市區自來水總硬度地圖", countyMapLabel: (c: string) => `${c}各鄉鎮市區自來水總硬度地圖`, loading: "地圖載入中…",
    legend: "圖例", none: "沒有資料", legendNote: "分級門檻是美國地質調查所（USGS）的通用分級，不是台灣法規；顏色由淡到濃＝由軟到硬，每一格旁邊都有文字。",
    readout: (n: string, v: number, c: string) => `${n}：${v} mg/L，${c}`, readoutNone: "點地圖上的鄉鎮看數值；灰色是沒有資料。",
    listCap: (c: string) => `${c}各鄉鎮市區的總硬度（由低到高）`, hName: "鄉鎮市區", hVal: "mg/L", hCls: "分類", back: "看全台灣",
    error: "地圖載入失敗，上面的查詢仍可使用；請重新整理再試。",
    genNote: "全台只有台水公布的 19 縣市、341 個鄉鎮市區有數值；金門、連江、台北市沒有行政區數值。鄉鎮界是 2010 年版、經過簡化，之後的行政區微調沒有反映。",
  },
  en: {
    search: "", searchPh: "", county: "County / city", town: "Township / district", pickCounty: "Choose a county or city", pickTown: "Choose a district",
    noHit: "", unit: "mg/L as CaCO₃",
    limit: "Legal limit", ofLimit: (p: number) => `about ${p}% of the limit`, belowLimit: "below the limit in Taiwan's drinking water quality standards",
    src: "Source", srcWhat: "Taiwan Water Corporation, “Water Quality Information Disclosure”", updated: "dataset last updated", noDate: "The data has no sampling date. The value is the figure Taiwan Water publishes for that township, not a measurement at your tap.",
    prompt: "Choose a county and a township to see whether your tap water is soft or hard.",
    pickInCounty: (c: string, n: number, lo: number, hi: number) => `${c} has values for ${n} townships, ranging ${lo}–${hi} mg/L. Now choose a township.`,
    noCounty: (c: string) => `${c}: not covered by this dataset. Taiwan Water publishes 19 counties and cities only; nothing is guessed or interpolated.`,
    taipei: "Taipei City's water comes from the Taipei Water Department, which publishes values for 3 treatment plants but no district breakdown, so all 12 districts are grey on the map. All three plants' treated water is soft:",
    plant: "Treatment plant", plants: { 直潭淨水場: "Zhitan", 長興淨水場: "Changxing", 公館淨水場: "Gongguan" } as Record<string, string>,
    taipeiSrc: "Taipei Water Department, “Treated Water Quality by Plant”", taipeiNote: "Which districts each plant serves is not published with the data, and a few mountain sources with higher values are not listed here. Check the supplier on your water bill.",
    scaleLabel: (v: number, c: string) => `${v} mg/L, ${c}; scale 0 to ${LIMIT_MG_L}, dashed line on the right is the legal limit`,
    quickLabel: "Small areas & islands", mapLabel: "Map of tap-water total hardness by township in Taiwan", countyMapLabel: (c: string) => `Map of tap-water total hardness by township in ${c}`, loading: "Loading map…",
    legend: "Legend", none: "No data", legendNote: "Class thresholds are the general USGS scale, not Taiwanese regulation. Lighter to darker = softer to harder, and every swatch has a text label.",
    readout: (n: string, v: number, c: string) => `${n}: ${v} mg/L, ${c}`, readoutNone: "Tap a township on the map; grey means no data.",
    listCap: (c: string) => `Total hardness by township in ${c} (low to high)`, hName: "Township", hVal: "mg/L", hCls: "Class", back: "Whole Taiwan",
    error: "The map failed to load; the lookup above still works. Please reload.",
    genNote: "Only the 19 counties and cities Taiwan Water publishes (341 townships) have values; Taipei City, Kinmen and Lienchiang have no district-level values. Township boundaries are the simplified 2010 version.",
  },
} as const;

const QUICK = ["台北市", "基隆市", "新竹市", "嘉義市", "澎湖縣", "金門縣", "連江縣"];

const han = (en: boolean, s: string) => (en ? <span lang="zh-Hant">{s}</span> : s);

export default function WaterApp({ locale = "zh-Hant" }: { locale?: Loc }) {
  const en = locale === "en";
  const t = T[locale];
  const [county, setCounty] = useState("");
  const [town, setTown] = useState("");
  const [q, setQ] = useState("");
  const [geo, setGeo] = useState<TownGeo | null>(null);
  const [natVb, setNatVb] = useState<ViewBox | null>(null);
  const [failed, setFailed] = useState(false);
  const [hover, setHover] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    void (async () => {
      try {
        const [g, cg] = await Promise.all([loadTownGeo(), loadCountyGeo()]);
        if (live) {
          setGeo(g);
          setNatVb(cg.vb);
        }
      } catch {
        if (live) setFailed(true);
      }
    })();
    return () => {
      live = false;
    };
  }, []);

  const cName = (c: string) => (en ? (COUNTY_EN[c] ?? c) : c);
  const row = county && town ? lookup(county, town) : null;
  const range = county ? countyRange(county) : null;
  const sum = useMemo(() => summary(), []);
  const view = geo ? buildWaterMap(county && DATA.towns[county] ? county : null, geo, locale, DATA, natVb ?? undefined) : null;
  const sel = county && town ? `${county}/${town}` : null;

  // 搜尋（中文介面）：鄉鎮名包含輸入字的前 8 筆
  const hits = useMemo(() => {
    const s = q.trim().replaceAll("臺", "台");
    if (s.length < 1) return [];
    const out: { c: string; k: string; name: string }[] = [];
    for (const c of Object.keys(DATA.towns)) for (const r of townsByName(c)) if (`${c}${r.name}`.replaceAll("臺", "台").includes(s) || r.k.includes(s)) out.push({ c, k: r.k, name: r.name });
    return out.slice(0, 8);
  }, [q]);

  const pick = (c: string, k: string) => {
    setCounty(c);
    setTown(k);
    setQ("");
  };
  const onMap = (key: string) => {
    const i = key.indexOf("/");
    pick(key.slice(0, i), key.slice(i + 1));
  };
  const hoverUnit = view?.units.find((u) => u.k === (hover ?? sel));
  const hoverCls = hoverUnit && !hoverUnit.nodata ? hoverUnit.tip : null;

  return (
    <div className="elx wh">
      <div className="wh-find">
        {!en && (
          <label>
            {t.search}
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.searchPh} autoComplete="off" enterKeyHint="search" />
          </label>
        )}
        {!en && q.trim() && (
          <ul className="wh-hits" aria-live="polite">
            {hits.length === 0 ? <li className="elx-pt">{t.noHit}</li> : hits.map((h) => (
              <li key={`${h.c}/${h.k}`}>
                <button type="button" onClick={() => pick(h.c, h.k)}>{h.c}{h.name}</button>
              </li>
            ))}
          </ul>
        )}
        <div className="wh-selects">
          <label>
            {t.county}
            <select value={county} onChange={(e) => { setCounty(e.target.value); setTown(""); }}>
              <option value="">{t.pickCounty}</option>
              {COUNTIES.map((c) => (
                <option key={c} value={c}>{cName(c)}</option>
              ))}
            </select>
          </label>
          <label>
            {t.town}
            <select value={town} onChange={(e) => setTown(e.target.value)} disabled={!county || !DATA.towns[county]}>
              <option value="">{t.pickTown}</option>
              {county && townsByName(county).map((r) => (
                <option key={r.k} value={r.k} lang={en ? "zh-Hant" : undefined}>{r.name}</option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <section className="wh-result" aria-live="polite" aria-label={en ? "Result" : "查詢結果"}>
        {row ? <TownCard county={county} row={row} en={en} t={t} cName={cName} /> : county === "台北市" ? <TaipeiCard en={en} t={t} /> : county && !DATA.towns[county] ? (
          <p className="wh-meta">{t.noCounty(cName(county))}</p>
        ) : county && range ? (
          <p className="wh-meta" style={{ marginTop: 0 }}>{t.pickInCounty(cName(county), range.n, range.min, range.max)}</p>
        ) : (
          <>
            <p className="wh-meta" style={{ marginTop: 0 }}>{t.prompt}</p>
            <p className="wh-meta">{en ? `Values for ${sum.n} townships in ${sum.counties} counties and cities, ${sum.min}–${sum.max} mg/L.` : `全台 ${sum.n} 個鄉鎮市區有數值（${sum.counties} 個縣市），範圍 ${sum.min}–${sum.max} mg/L。`}</p>
          </>
        )}
      </section>

      <div className="elx-crumb" style={{ marginTop: "1.25rem" }}>
        {county && DATA.towns[county] ? (
          <>
            <button type="button" onClick={() => { setCounty(""); setTown(""); }}>{t.back}</button>
            <span aria-hidden="true">›</span>
            <b>{han(en, en ? cName(county) : county)}</b>
          </>
        ) : null}
      </div>

      <div className="wh-quick" aria-label={t.quickLabel}>
        <span>{t.quickLabel}</span>
        {QUICK.map((q) => (
          <button key={q} type="button" aria-pressed={q === county} onClick={() => { setCounty(q); setTown(""); }}>{en ? (COUNTY_EN[q] ?? q).replace(/ (City|County)$/, "") : q.replace(/[縣市]$/, "")}</button>
        ))}
      </div>

      {failed && <p role="alert" className="elx-error">{t.error}</p>}
      <div onPointerLeave={() => setHover(null)}>
        <ElectionMap
          view={view}
          sel={sel}
          county={county && DATA.towns[county] ? county : null}
          loading={!view && !failed}
          onSelect={onMap}
          ariaLabel={county && DATA.towns[county] ? t.countyMapLabel(cName(county)) : t.mapLabel}
          lang={en ? "zh-Hant" : undefined}
          loadingText={t.loading}
        />
      </div>
      <div className="wh-legend" role="list" aria-label={t.legend}>
        {CLASSES.map((c) => (
          <span key={c.id} role="listitem">
            <i style={{ background: classFill(c) }} />
            {en ? c.en : c.zh} {c.range}
          </span>
        ))}
        <span role="listitem"><i className="wh-none" />{t.none}</span>
      </div>
      <p className="wh-read" aria-live="polite">{hoverCls ? (en ? <span lang="zh-Hant">{hoverCls}</span> : hoverCls) : t.readoutNone}</p>
      <p className="elx-note">{t.legendNote}</p>

      {county && DATA.towns[county] && (
        <div className="elx-tblwrap">
          <table className="elx-list wh-tbl">
            <caption>{t.listCap(cName(county))}</caption>
            <thead>
              <tr><th scope="col">{t.hName}</th><th scope="col">{t.hVal}</th><th scope="col">{t.hCls}</th></tr>
            </thead>
            <tbody>
              {townsOf(county).map((r) => (
                <tr key={r.k} className={r.k === town ? "elx-on" : undefined}>
                  <th scope="row"><button type="button" aria-pressed={r.k === town} onClick={() => setTown(r.k)}>{han(en, r.name)}</button></th>
                  <td>{r.value}</td>
                  <td><span className="wh-sw" style={{ background: fillFor(r.value) }} /> {en ? classify(r.value).en : classify(r.value).zh}</td>
                </tr>
              ))}
            </tbody>
          </table>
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
