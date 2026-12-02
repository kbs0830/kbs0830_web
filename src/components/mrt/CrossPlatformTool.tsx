"use client";

import { useState } from "react";
import LineChip from "@/components/mrt/LineChip";
import { lineOf, TRTC_STATIONS } from "@/lib/mrt/data";
import { CROSS_PLATFORM, TRTC_TRANSFERS, transferKind, type CrossPlatformStop } from "@/lib/mrt/platforms";
import type { Locale } from "@/lib/i18n/config";

// 平行轉乘查詢：選轉乘站、選你搭的線與方向，看轉哪條線哪個方向要不要換月台層。
// 資料只有 4 座同月台平行轉乘站（古亭、中正紀念堂、東門、西門）；其他轉乘站與高雄美麗島都要換月台，顯示說明。
const label = "text-[13px] text-(--muted) font-mono tracking-wide";
const chip = (on: boolean) => `min-h-11 px-4 py-2 text-base text-left border rounded-sm transition-colors ${on ? "border-(--accent) text-(--accent)" : "border-(--border) text-(--text) hover:text-(--accent) hover:border-(--accent)"}`;

export default function CrossPlatformTool({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  const [stIdx, setStIdx] = useState(0);
  const [fromNo, setFromNo] = useState(1);
  const [other, setOther] = useState<string | null>(null);
  const st = CROSS_PLATFORM[stIdx];
  const from = st.stops.find((s) => s.no === fromNo) ?? st.stops[0];
  const targets = st.stops.filter((s) => s.line !== from.line);
  const codeOf = (line: string) => st.codes.find((c) => lineOf("trtc", c)?.prefix === line) ?? st.codes[0];
  const others = [...TRTC_TRANSFERS.filter((t) => !CROSS_PLATFORM.some((c) => c.zh === t.zh)), null];
  const enOf = (zh: string) => TRTC_STATIONS.find((s) => s.zh === zh)?.en ?? zh;
  const dir = (s: CrossPlatformStop) => (en ? s.toEn : s.toZh);
  const lineName = (code: string) => {
    const l = lineOf("trtc", code);
    return en ? l?.en : l?.zh;
  };
  const otherInfo = other === "formosa" ? null : TRTC_TRANSFERS.find((t) => t.zh === other);

  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <p className={label}>{en ? "1. Interchange station" : "1. 轉乘站"}</p>
        <div className="flex flex-wrap gap-2" role="group" aria-label={en ? "Same-platform interchange stations" : "同月台轉乘站"}>
          {CROSS_PLATFORM.map((c, i) => (
            <button
              key={c.zh}
              type="button"
              aria-pressed={other === null && stIdx === i}
              onClick={() => {
                setStIdx(i);
                setFromNo(1);
                setOther(null);
              }}
              className={chip(other === null && stIdx === i)}
            >
              {en ? enOf(c.zh) : c.zh}
            </button>
          ))}
        </div>
        <details className="text-sm font-light text-(--muted)">
          <summary className="min-h-11 flex items-center cursor-pointer">{en ? "Other interchanges (not same-platform)" : "其他轉乘站（不是同月台）"}</summary>
          <div className="flex flex-wrap gap-2 pt-1">
            {others.map((t) => {
              const key = t ? t.zh : "formosa";
              return (
                <button key={key} type="button" aria-pressed={other === key} onClick={() => setOther(key)} className={chip(other === key)}>
                  {t ? (en ? enOf(t.zh) : t.zh) : en ? "Formosa Boulevard (Kaohsiung)" : "美麗島（高雄）"}
                </button>
              );
            })}
          </div>
        </details>
      </div>

      {other === null ? (
        <>
          <div className="space-y-3">
            <p className={label}>{en ? "2. The train you are on (line and direction)" : "2. 你搭的是哪條線、往哪個方向"}</p>
            <div className="grid gap-2 sm:grid-cols-2" role="group">
              {st.stops.map((s) => (
                <button key={s.no} type="button" aria-pressed={from.no === s.no} onClick={() => setFromNo(s.no)} className={chip(from.no === s.no)}>
                  <span className="flex flex-wrap items-center gap-x-3">
                    <LineChip system="trtc" code={codeOf(s.line)} />
                    <span>{en ? `to ${dir(s)}` : `往 ${dir(s)}`}</span>
                  </span>
                </button>
              ))}
            </div>
            <p className="text-sm font-light text-(--muted)">{en ? "Pick the line and the direction the train you are riding is heading." : "選你現在這班車的路線和開往的方向。"}</p>
          </div>

          <div className="space-y-3" aria-live="polite">
            <p className={label}>{en ? "3. Where to change" : "3. 要轉去哪"}</p>
            {targets.map((t) => {
              const k = transferKind(from, t);
              return (
                <section key={t.no} className="border border-(--border) rounded-sm bg-(--surface) px-4 py-4 space-y-2">
                  <p className="flex flex-wrap items-center gap-x-3 text-xl font-light text-(--text)">
                    <span className="text-(--muted) text-base">{en ? "Change to" : "轉"}</span>
                    <LineChip system="trtc" code={codeOf(t.line)} />
                    <span>{en ? `to ${dir(t)}` : `往 ${dir(t)}`}</span>
                  </p>
                  <p className="text-2xl font-medium text-(--text)">
                    {k === "same" ? (en ? "Same platform: cross to the other side" : "同月台：走到月台對面") : k === "up" ? (en ? `Change level: go up to ${t.floorEn}` : `要換層：往上到${t.floorZh}`) : en ? `Change level: go down to ${t.floorEn}` : `要換層：往下到${t.floorZh}`}
                  </p>
                  <p className="text-sm font-light text-(--muted)">
                    {en ? `${lineName(codeOf(t.line))}, platform ${t.no}, ${t.floorEn}` : `${lineName(codeOf(t.line))}，${t.no} 號月台，${t.floorZh}`}
                    {k === "same" && (en ? `. You are on ${from.floorEn} now.` : `。你現在也在${from.floorZh}。`)}
                  </p>
                </section>
              );
            })}
            {(st.noteZh || st.noteEn) && <p className="text-sm font-light text-(--muted)">{en ? st.noteEn : st.noteZh}</p>}
          </div>
        </>
      ) : (
        <section className="border border-(--border) rounded-sm bg-(--surface) px-4 py-4 space-y-2" aria-live="polite">
          <p className="text-2xl font-medium text-(--text)">{en ? "Not a same-platform interchange: you change platforms" : "不是同月台轉乘：要換月台"}</p>
          {otherInfo?.cross || other === "formosa" ? (
            <p className="text-base font-light text-(--text)">
              {en ? "The two lines cross one above the other, and you go up or down between the platforms without leaving the fare gates. Follow the line-colour signs." : "兩條線十字交岔、月台上下交疊，不用出站，在月台之間上下樓就能轉乘。跟著站內路線色指標走。"}
            </p>
          ) : (
            <p className="text-base font-light text-(--text)">{en ? "The source lists only Guting, Chiang Kai-Shek Memorial Hall, Dongmen and Ximen as same-platform interchanges in Taipei. Here, follow the signs to the other line's platform." : "依來源，北捷只有古亭、中正紀念堂、東門、西門 4 站是同月台平行轉乘。這站請跟著指標走到另一條線的月台。"}</p>
          )}
        </section>
      )}
    </div>
  );
}
