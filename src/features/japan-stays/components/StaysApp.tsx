"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import JapanMap from "@/shared/japan-map/JapanMap";
import JapanTileMap from "@/shared/japan-map/JapanTileMap";
import { codeAt } from "@/shared/japan-map/prefectures";
import type { Locale } from "@/shared/i18n/config";
import type { JapanMapCell } from "@/shared/japan-map/types";
import { revealAnswer } from "@/shared/tool-kit/answer-in-view";
import { scrollBehavior } from "@/shared/client/motion";
import LoadingBlock from "@/shared/ui/LoadingBlock";
import { allMonths, breaks, fmtCount, fmtShare, level, levelFill, NATS, stats, ymLabel, type Metric, type Nat, type Stays } from "@/features/japan-stays/lib/model";
import { prefName, staysLocale, STAYS_TEXT } from "@/features/japan-stays/lib/text";
import StaysDetail from "./StaysDetail";
import StaysRanking from "./StaysRanking";
import StaysCard from "./StaysCard";

// 日本住宿熱度地圖的互動部分（2026-12-14）。第一次只拿到 server 切好的三個月（最新、去年同月、2019 同月），
// 整份歷史（2015 年起每月）在掛上後 import() 進來（獨立 chunk、會被快取），換月份、看近兩年走勢時才用得到。
// 手機（< 640px）用方塊地圖（每格一樣大，東京、香川也點得到），桌機用實際形狀；兩張圖吃同一份 cells。

const DEFAULT_SEL = "40"; // 福岡：這個站的主角（高雄 → 福岡）

const seg = "h-11 rounded-sm border px-3 text-sm font-light transition-colors";
// 「誰」「顏色」「月份」三排：標籤固定寬度，按鈕與下拉選單左緣對齊、高度都是 44px
const rowLabel = "w-8 shrink-0 text-xs font-light text-(--muted)";
const segOn = "border-(--accent) bg-(--accent-light) text-(--accent)";
const segOff = "border-(--field-border) bg-(--bg) text-(--text) hover:border-(--accent)";

function Seg<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { key: T; text: string }[]; onChange: (v: T) => void }) {
  return (
    <div role="group" aria-label={label} className="flex items-center gap-2">
      <span className={rowLabel}>{label}</span>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <button key={o.key} type="button" aria-pressed={value === o.key} onClick={() => onChange(o.key)} className={`${seg} ${value === o.key ? segOn : segOff}`}>
            {o.text}
          </button>
        ))}
      </div>
    </div>
  );
}

export default function StaysApp({ initial, lead, locale = "zh-Hant" }: { initial: Stays; lead?: ReactNode; locale?: Locale }) {
  const L = staysLocale(locale);
  const t = STAYS_TEXT[L];
  const [full, setFull] = useState<Stays | null>(null);
  const [loadErr, setLoadErr] = useState(false);
  const [nat, setNat] = useState<Nat>("tw");
  const [metric, setMetric] = useState<Metric>("share");
  const [ym, setYm] = useState(initial.latest);
  const [sel, setSel] = useState(DEFAULT_SEL);
  const detailRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const m = await import("@/features/japan-stays/data/stays.json");
        if (alive) setFull(m.default as Stays);
      } catch {
        if (alive) setLoadErr(true);
      }
    };
    void load();
    return () => {
      alive = false;
    };
  }, []);

  const s = full ?? initial;
  const rec = s.data[ym];
  const people = t.nat[nat].people;
  const months = allMonths(initial);

  const list = rec ? stats(rec, nat) : [];
  const val = (i: number) => (metric === "share" ? list[i]?.share : list[i]?.count) ?? null;
  const br = breaks(list.filter((x) => !x.err).map((x) => (metric === "share" ? x.share : x.count)).filter((v): v is number => v !== null));
  const cells: Record<string, JapanMapCell> = {};
  list.forEach((x) => {
    const code = codeAt(x.i);
    const v = val(x.i);
    const k = v === null ? 0 : level(v, br);
    cells[code] = {
      fill: levelFill(k, br.length),
      dark: br.length > 0 && k === br.length, // 只有最深一級（90%）用白字，其他級深色字對比才夠
      dim: x.err,
      nodata: v === null,
      tip: t.tip(prefName(code, L), people, `${fmtCount(x.count, locale)}`, fmtShare(x.share), x.err ? t.errTip : ""),
    };
  });

  const select = (code: string) => setSel(code);
  const pickFromList = (code: string) => {
    setSel(code);
    requestAnimationFrame(() => revealAnswer(detailRef.current, scrollBehavior()));
  };

  const mapLabel = t.mapLabel(people, metric === "share");
  const selStat = list[Number(sel) - 1];
  const legendFmt = (v: number) => (metric === "share" ? fmtShare(v, 0) : fmtCount(v, locale));

  return (
    <section aria-labelledby="stays-app-title">
      {/* 桌機：第一屏的答案（lead，server 算好的前 5 縣）跟操作列並排，地圖上半部才進得了第一屏；手機照順序往下排 */}
      <div className="mb-6 grid gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:items-end">
        {lead}
        <div>
          <h2 id="stays-app-title" className="mb-4 font-serif text-xl text-(--text)">
            {t.mapTitle(people)}
          </h2>

          <div className="flex flex-col gap-3">
            <Seg label={t.whoLabel} value={nat} options={NATS.map((n) => ({ key: n, text: t.nat[n].name }))} onChange={setNat} />
            <Seg
              label={t.colorLabel}
              value={metric}
              options={[
                { key: "share", text: t.optShare },
                { key: "count", text: t.optCount },
              ]}
              onChange={setMetric}
            />
            <div className="flex flex-wrap items-center gap-2">
              <label className="flex items-center gap-2">
                <span className={rowLabel}>{t.monthLabel}</span>
                <select
                  value={ym}
                  onChange={(e) => setYm(e.target.value)}
                  className="min-h-11 min-w-0 rounded-sm border border-(--field-border) bg-transparent px-3 py-2 text-base text-(--text) hover:border-(--accent) focus:outline-hidden focus:border-(--accent)"
                >
                  {months.map((m) => (
                    <option key={m} value={m} disabled={Boolean(initial.missing[m])}>
                      {ymLabel(m, locale)}
                      {m === initial.latest ? t.latest : initial.missing[m] ? t.noData : ""}
                    </option>
                  ))}
                </select>
              </label>
              {ym !== initial.latest && (
                <button type="button" onClick={() => setYm(initial.latest)} className={`${seg} ${segOff}`}>
                  {t.backToLatest}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {!rec ? (
        loadErr ? (
          <p className="text-sm text-(--warn)">{t.loadErr}</p>
        ) : (
          <LoadingBlock label={t.loading} />
        )
      ) : (
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
          <div>
            <JapanMap className="hidden sm:block" cells={cells} sel={sel} onSelect={select} ariaLabel={mapLabel} kbdHint={t.kbdHint} />
            <JapanTileMap
              className="sm:hidden"
              cells={cells}
              sel={sel}
              onSelect={select}
              ariaLabel={mapLabel}
              kbdHint={t.kbdHint}
              corner={
                selStat && (
                  <p className="text-(--text)" aria-live="polite">
                    <span className="block text-sm">{prefName(sel, L)}</span>
                    <span className="block font-serif text-2xl leading-tight">{fmtShare(selStat.share)}</span>
                    <span className="block text-xs font-light text-(--muted)">
                      {t.cornerSub(fmtCount(selStat.count, locale), selStat.err)}
                    </span>
                  </p>
                )
              }
            />
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-light text-(--muted)" data-align-ignore>
              <span>{metric === "share" ? t.legendShare(people) : t.legendCount(people)}：</span>
              {[0, ...br].map((b, k) => (
                <span key={k} className="inline-flex items-center gap-1">
                  <i aria-hidden className="inline-block h-3 w-3 rounded-xs" style={{ background: levelFill(k, br.length) }} />
                  {k === 0 ? t.legendLt(legendFmt(br[0] ?? 0)) : t.legendGe(legendFmt(b))}
                </span>
              ))}
              <span className="inline-flex items-center gap-1">
                <i aria-hidden className="inline-block h-3 w-3 rounded-xs border border-dashed border-(--muted) bg-(--surface) opacity-60" />
                {t.legendErr}
              </span>
            </div>
            {rec.b === "room20" && (
              <p className="mt-2 text-xs font-light text-(--muted) leading-relaxed">{t.room20Note}</p>
            )}
          </div>

          <div className="flex flex-col gap-8">
            <div ref={detailRef} className="scroll-mt-24">
              <StaysDetail s={s} ym={ym} nat={nat} metric={metric} code={sel} loaded={Boolean(full)} locale={locale} />
            </div>
            <StaysRanking list={list} metric={metric} people={people} onPick={pickFromList} sel={sel} locale={locale} />
          </div>
        </div>
      )}

      {rec && <StaysCard rec={rec} ym={ym} nat={nat} locale={locale} />}
    </section>
  );
}
