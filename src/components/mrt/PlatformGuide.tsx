"use client";

import { useState } from "react";
import Link from "next/link";
import type { Route } from "next";
import LineChip from "@/components/mrt/LineChip";
import { platformEn, structEn } from "@/components/mrt/CodeLookup";
import SortBar from "@/components/mrt/SortBar";
import { KRTC_STATIONS, lineOf, sortStations, TRTC_STATIONS, type KrtcStation, type SortDir, type SortKey } from "@/lib/mrt/data";
import { CROSS_PLATFORM, PLATFORM_TYPE, TRTC_TRANSFERS, transferWikiUrl } from "@/lib/mrt/platforms";
import { toolPath } from "@/lib/tools/tool-en";
import type { Locale } from "@/lib/i18n/config";

// 月台介紹：北捷 13 個轉乘站（維基百科各站條目）、高捷全部車站（高捷官網逐站頁）。查不到的寫「請看站內指標」。
type Tab = "trtc" | "krtc" | "klrt";
const label = "text-[13px] text-(--muted) font-mono tracking-wide";
const linkCls = "underline underline-offset-2 hover:text-(--accent)";

export default function PlatformGuide({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  const [tab, setTab] = useState<Tab>("trtc");
  const [q, setQ] = useState("");
  const [sk, setSk] = useState<SortKey>("code");
  const [sd, setSd] = useState<SortDir>("asc");
  const tabs: { id: Tab; zh: string; en: string }[] = [
    { id: "trtc", zh: "臺北捷運轉乘站", en: "Taipei Metro interchanges" },
    { id: "krtc", zh: "高雄捷運", en: "Kaohsiung MRT" },
    { id: "klrt", zh: "高雄環狀輕軌", en: "Kaohsiung LRT" },
  ];
  const lq = q.trim().toLowerCase();
  const match = (zh: string, enName: string, codes: string[]) => !lq || zh.includes(q.trim()) || enName.toLowerCase().includes(lq) || codes.some((c) => c.toLowerCase().replace(/^([a-z]+)0+/, "$1") === lq.replace(/\s/g, "").replace(/^([a-z]+)0+/, "$1"));
  return (
    <div className="space-y-6">
      <div role="group" aria-label={en ? "Network" : "路網"} className="flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button
            key={t.id}
            aria-pressed={tab === t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`min-h-11 px-4 text-base border rounded-sm transition-colors ${tab === t.id ? "border-(--accent) text-(--accent)" : "border-(--border) text-(--muted) hover:text-(--accent) hover:border-(--accent)"}`}
          >
            {en ? t.en : t.zh}
          </button>
        ))}
      </div>
      <div className="space-y-2">
        <label htmlFor="mrt-plat-q" className={label}>
          {en ? "Filter by station name or code" : "用站名或站號篩選"}
        </label>
        <input id="mrt-plat-q" type="search" value={q} onChange={(e) => setQ(e.target.value.slice(0, 40))} autoComplete="off" spellCheck={false} className="w-full min-h-12 bg-transparent border border-(--border) rounded-sm px-3 py-2.5 text-xl text-(--text) focus:outline-hidden focus:border-(--accent)" />
      </div>

      <SortBar keyValue={sk} dir={sd} en={en} onChange={(k, d) => { setSk(k); setSd(d); }} />

      <div id="mrt-plat-list" className="space-y-4">
        {tab === "trtc" ? (
          <>
            {sortStations(TRTC_TRANSFERS.filter((t) => match(t.zh, t.en, t.codes)).map((t) => ({ ...t, system: "trtc" as const })), sk, sd, en).map((t) => {
              const cross = CROSS_PLATFORM.some((c) => c.zh === t.zh);
              const enName = TRTC_STATIONS.find((s) => s.zh === t.zh)?.en ?? t.en;
              return (
                <section key={t.zh} className="border border-(--border) rounded-sm bg-(--surface) px-4 py-4 space-y-3">
                  <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                    <h3 className="text-2xl font-light text-(--text)">{en ? enName : t.zh}</h3>
                    {!en && <span className="text-sm text-(--muted) font-light">{enName}</span>}
                  </div>
                  <ul className="space-y-1.5">
                    {t.lines.map((l, i) => {
                      const ln = lineOf("trtc", t.codes[i]);
                      return (
                        <li key={l.prefix} className="text-base font-light text-(--text) flex flex-wrap items-center gap-x-3 gap-y-1">
                          <LineChip system="trtc" code={t.codes[i]} />
                          <span className="text-(--muted)">{en ? ln?.en : ln?.zh}</span>
                          <span>{l.type ? (en ? PLATFORM_TYPE[l.type].en : PLATFORM_TYPE[l.type].zh) : en ? "Not confirmed here: follow the signs in the station" : "請看站內指標（這裡沒有查到可靠資料）"}</span>
                        </li>
                      );
                    })}
                  </ul>
                  {cross ? (
                    <p className="text-sm font-light text-(--text)">
                      {en ? "Same-platform interchange: " : "同月台平行轉乘：是。"}
                      <Link href={`${toolPath(locale, "/tools/mrt")}#cross` as Route} className={linkCls}>
                        {en ? "which direction connects to which" : "哪個方向轉哪個方向"}
                      </Link>
                    </p>
                  ) : t.cross ? (
                    <p className="text-sm font-light text-(--muted)">{en ? "The two lines cross one above the other; you change between platforms by going up or down inside the station, without leaving the fare gates (not a same-platform interchange)." : "兩條線十字交岔、月台上下交疊，不用出站就能在月台間上下樓轉乘；不是同月台轉乘。"}</p>
                  ) : (
                    <p className="text-sm font-light text-(--muted)">{en ? "Not listed as a same-platform interchange: you change platforms by stairs, escalators or a passage." : "不在「同月台轉乘」4 站之內：要換月台，走樓梯、電扶梯或通道。"}</p>
                  )}
                  <p className="text-sm font-light text-(--muted)">
                    {en ? "Source: " : "出處："}
                    <a href={transferWikiUrl(t)} target="_blank" rel="noopener noreferrer" className={linkCls}>
                      {en ? "Wikipedia article on the station (in Chinese)" : `維基百科「${t.wiki}」條目`}
                    </a>
                  </p>
                </section>
              );
            })}
          </>
        ) : (
          <KrtcList tab={tab} en={en} match={match} sk={sk} sd={sd} />
        )}
      </div>
    </div>
  );
}

function KrtcList({ tab, en, match, sk, sd }: { tab: "krtc" | "klrt"; en: boolean; match: (zh: string, en: string, codes: string[]) => boolean; sk: SortKey; sd: SortDir }) {
  const rows = sortStations(KRTC_STATIONS.filter((s) => s.system === tab && match(s.zh, s.en, s.codes)), sk, sd, en);
  if (rows.length === 0) return <p className="text-base font-light text-(--muted)">{en ? "No station matches." : "沒有符合的車站。"}</p>;
  return (
    <>
      <ul className="divide-y divide-(--border) border-y border-(--border)">
        {rows.map((s: KrtcStation) => (
          <li key={s.url} className="py-3 flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="flex flex-wrap items-center gap-x-3 min-w-24">
              {s.codes.map((c) => (
                <LineChip key={c} system={s.system} code={c} />
              ))}
            </span>
            <span className="text-lg font-light text-(--text) flex-1 basis-40">{en ? s.en : s.zh}</span>
            <span className="text-base font-light text-(--muted)">{en ? `${platformEn(s.platform)}, ${structEn(s.struct)}` : `${s.platform}・${s.struct}`}</span>
          </li>
        ))}
      </ul>
      <p className="text-sm font-light text-(--muted)">
        {en ? "Source: " : "出處："}
        <a href={tab === "krtc" ? "https://www.krtc.com.tw/Guide/station_guide" : "https://www.krtc.com.tw/KLRT/station_guide"} target="_blank" rel="noopener noreferrer" className={linkCls}>
          {en ? "Kaohsiung Rapid Transit Corporation, station information" : "高雄捷運官網「各車站資訊」逐站頁"}
        </a>
        {tab === "krtc" ? (en ? ". Formosa Boulevard (R10 / O5) lists an island platform for the Red Line and side platforms for the Orange Line; the official page gives them in the same order as the lines." : "。美麗島（R10／O5）官網並列「島式月台／側式月台」，順序與「紅線／橘線」相同；維基百科美麗島站條目也寫紅線島式、橘線側式。") : ""}
      </p>
    </>
  );
}
