"use client";

import { useState } from "react";
import LineChip from "@/features/mrt/components/LineChip";
import LinkButton from "@/features/mrt/components/LinkButton";
import AnswerLead from "@/shared/transport/AnswerLead";
import ChartFigure from "@/shared/transport/ChartFigure";
import ChoiceGroup from "@/shared/transport/ChoiceGroup";
import QueryLayout from "@/shared/transport/QueryLayout";
import ResultList from "@/shared/transport/ResultList";
import StationPicker, { type PickStation } from "@/shared/transport/StationPicker";
import StatusPill from "@/shared/transport/StatusPill";
import TermHint from "@/shared/transport/TermHint";
import { goToHash, useHashSync, writeHash } from "@/shared/transport/hash";
import { crossAnswer, KIND_LABEL, otherTransferAnswer } from "@/features/mrt/lib/answers";
import { formatCode, lineOf, TRTC_STATIONS } from "@/features/mrt/lib/data";
import { CROSS_PLATFORM, TRTC_TRANSFERS, transferKind, transferWikiUrl, type CrossPlatformStation, type CrossPlatformStop, type TrtcTransfer } from "@/features/mrt/lib/platforms";
import { SRC } from "@/features/mrt/lib/sources";
import type { Locale } from "@/shared/i18n/config";

// 平行轉乘（2026-12-02；12-03 改交通共用版型）：選轉乘站、點你搭的那條線與方向 → 一句結論、站內剖面圖（上下兩層、每層一座島式月台，兩側各一條線；一眼看出哪一邊「走到對面」就好）、
// 要轉的兩個方向各怎麼走。資料只有 4 座同月台轉乘站（古亭、中正紀念堂、東門、西門）；其他轉乘站與高雄美麗島都要換月台。網址 #cross/<站號>/<月台編號 1-4>。
interface Entry {
  key: string;
  zh: string;
  en: string;
  codes: string[];
  cross?: CrossPlatformStation;
  t?: TrtcTransfer;
}
const enOf = (zh: string) => TRTC_STATIONS.find((s) => s.zh === zh)?.en ?? zh;
const ENTRIES: Entry[] = [
  ...TRTC_TRANSFERS.map((t): Entry => ({ key: t.codes[0], zh: t.zh, en: enOf(t.zh), codes: t.codes, cross: CROSS_PLATFORM.find((c) => c.zh === t.zh), t })),
  { key: "formosa", zh: "美麗島（高雄）", en: "Formosa Boulevard (Kaohsiung)", codes: ["R10", "O5"] },
];
const CROSS_ENTRIES = ENTRIES.filter((e) => e.cross);

export default function CrossPlatformTool({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  const [key, setKey] = useState("G09");
  const [fromNo, setFromNo] = useState(1);

  useHashSync("cross", ([k, n]) => {
    if (k && ENTRIES.some((e) => e.key === k)) setKey(k);
    const no = Number(n);
    setFromNo(no >= 1 && no <= 4 ? no : 1);
  });

  const entry = ENTRIES.find((e) => e.key === key) ?? ENTRIES[0];
  const st = entry.cross;
  const from = st ? (st.stops.find((s) => s.no === fromNo) ?? st.stops[0]) : undefined;
  const choose = (k: string, no = 1) => {
    setKey(k);
    setFromNo(no);
    writeHash("cross", ENTRIES.find((e) => e.key === k)?.cross ? [k, no] : [k]);
  };
  const pickList: PickStation[] = ENTRIES.map((e, i) => ({
    value: i,
    name: en ? e.en : e.zh,
    sub: `${e.cross ? (en ? "Same platform" : "同月台轉乘") : en ? "Change platforms" : "要換月台"}${en ? " · " : "・"}${e.codes.map((c) => formatCode(e.key === "formosa" ? "krtc" : "trtc", c)).join(" / ")}`,
    keys: [...e.codes, e.zh, e.en],
  }));
  const codeOf = (s: CrossPlatformStation, line: string) => s.codes.find((c) => lineOf("trtc", c)?.prefix === line) ?? s.codes[0];
  const lineName = (s: CrossPlatformStation) => (line: string) => {
    const l = lineOf("trtc", codeOf(s, line));
    return (en ? l?.en : l?.zh) ?? line;
  };
  const dirOf = (s: CrossPlatformStop) => (en ? s.toEn : s.toZh);
  const floorOf = (s: CrossPlatformStop) => (en ? s.floorEn : s.floorZh);

  const query = (
    <>
      <StationPicker id="mrt-cross-in" label={en ? "Interchange station" : "轉乘站"} stations={pickList} value={ENTRIES.indexOf(entry)} onChange={(i) => choose(ENTRIES[i].key)} en={en} />
      <ChoiceGroup id="mrt-cross-quick" label={en ? "The four same-platform stations" : "同月台轉乘的 4 站"} options={CROSS_ENTRIES.map((e) => ({ value: e.key, label: en ? e.en.replace("Chiang Kai-Shek Memorial Hall", "CKS Memorial Hall") : e.zh }))} value={entry.cross ? entry.key : ""} onChange={(k) => choose(k)} cols={2} />
      <p className="flex flex-wrap items-center gap-x-4 text-xs font-light text-(--muted)">
        <span>{en ? "Terms:" : "名詞："}</span>
        <TermHint term={en ? "Same-platform interchange" : "平行轉乘"}>{en ? "Two lines share one island platform: you step across the platform instead of changing level or platform." : "兩條線共用同一座島式月台，轉乘時走到月台對面就好，不用上下樓。"}</TermHint>
        <TermHint term={en ? "Island platform" : "島式月台"}>{en ? "One platform between two tracks, a different train on each side." : "一座月台夾在兩條軌道中間，兩側各停一班車。"}</TermHint>
      </p>
    </>
  );

  return (
    <QueryLayout query={query} requery={en ? entry.en : entry.zh} requeryLabel={en ? "Change" : "改查詢"}>
      <div id="mrt-cross-out" aria-live="polite">
        {st && from ? (
          <>
            <AnswerLead sub={en ? "Tap the line and direction of the train you are on in the picture to change the answer." : "在下面的圖上點你搭的線與方向，答案會跟著換。"}>{crossAnswer(en, st, from, lineName(st))}</AnswerLead>
            <ChartFigure
              title={en ? `${st.en}: cross-section of the platforms` : `${st.zh}：月台剖面圖`}
              caption={
                <>
                  {en
                    ? "Each level is one island platform with a line on each side. The highlighted button is the train you are on; “Same platform” means you only cross to the other side of that platform. The upper platform serves the up direction and the lower the down direction."
                    : "每一層是一座島式月台，兩側各停一條線。反白的是你搭的那班；標「同月台」的，走到同一座月台的另一側就能換。上層月台是上行方向、下層是下行方向。"}
                  {(st.noteZh || st.noteEn) && ` ${en ? st.noteEn : st.noteZh}`}
                </>
              }
            >
              <CrossDiagram st={st} from={from} onPick={(no) => choose(entry.key, no)} en={en} lineName={lineName(st)} codeOf={(l) => codeOf(st, l)} floorOf={floorOf} dirOf={dirOf} />
            </ChartFigure>

            <ResultList
              label={en ? "Where to change" : "要轉去哪"}
              rows={st.stops.filter((s) => s.line !== from.line)}
              rowKey={(s) => s.no}
              columns={[
                { key: "to", header: en ? "Change to" : "轉乘", primary: true, width: "minmax(0,1.4fr)", cell: (s) => (
                  <span className="flex flex-wrap items-center gap-x-3">
                    <LineChip system="trtc" code={codeOf(st, s.line)} />
                    <span className="text-base font-light text-(--text)">{en ? `to ${dirOf(s)}` : `往 ${dirOf(s)}`}</span>
                  </span>
                ) },
                { key: "how", header: en ? "How" : "怎麼走", bare: true, cell: (s) => {
                  const k = transferKind(from, s);
                  return k === "same" ? (
                    <StatusPill tone="ok">{en ? "Same platform: cross over" : "同月台：走到對面"}</StatusPill>
                  ) : (
                    <StatusPill tone="limited">{en ? `Change level: ${k === "up" ? "up" : "down"} to ${floorOf(s)}` : `要換層：往${k === "up" ? "上" : "下"}到${floorOf(s)}`}</StatusPill>
                  );
                } },
                { key: "plat", header: en ? "Platform" : "月台", cell: (s) => <span className="text-sm font-light text-(--muted)">{en ? `No. ${s.no}, ${floorOf(s)}` : `${s.no} 號月台・${floorOf(s)}`}</span> },
              ]}
            />

            <details className="group mt-8 border-y border-(--border)">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 py-3 text-sm text-(--text) [&::-webkit-details-marker]:hidden">
                <span>
                  {en ? "Platform table of all four stations" : "4 座同月台轉乘站完整月台表"}
                  <span className="ml-2 text-xs font-light text-(--muted)">{en ? "16 platforms" : "16 個月台"}</span>
                </span>
                <span aria-hidden className="font-mono text-(--muted) transition-transform duration-300 ease-(--ease-ma) group-open:rotate-45">+</span>
              </summary>
              <div className="pb-6">
                <ResultList
                  label={en ? "All same-platform interchange platforms" : "全部同月台轉乘月台"}
                  rows={CROSS_PLATFORM.flatMap((c) => c.stops.map((s) => ({ c, s })))}
                  rowKey={(r) => `${r.c.zh}-${r.s.no}`}
                  columns={[
                    { key: "st", header: en ? "Station" : "站", primary: true, width: "minmax(0,1.2fr)", cell: (r) => <LinkButton onClick={() => { choose(r.c.codes[0], r.s.no); }}>{en ? r.c.en : r.c.zh}<span className="sr-only">{en ? `: platform ${r.s.no}` : `：${r.s.no} 號月台`}</span></LinkButton> },
                    { key: "no", header: en ? "Platform" : "月台", cell: (r) => <span className="text-sm font-light text-(--text)">{en ? `No. ${r.s.no}, ${floorOf(r.s)}` : `${r.s.no} 號・${floorOf(r.s)}`}</span> },
                    { key: "line", header: en ? "Line" : "路線", cell: (r) => <LineChip system="trtc" code={codeOf(r.c, r.s.line)} /> },
                    { key: "dir", header: en ? "Toward" : "往", cell: (r) => <span className="text-sm font-light text-(--text)">{dirOf(r.s)}</span> },
                  ]}
                />
              </div>
            </details>
            <p className="mt-4 text-xs font-light text-(--muted)">
              {en ? "Source: " : "出處："}
              <a href={SRC.crossPlatform.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4 hover:text-(--accent)">
                {en ? SRC.crossPlatform.labelEn : SRC.crossPlatform.label}
              </a>
            </p>
          </>
        ) : (
          <OtherStation entry={entry} en={en} onGo={() => goToHash("platforms", [entry.key === "formosa" ? "krtc/R10" : `trtc/${entry.key}`])} />
        )}
      </div>
    </QueryLayout>
  );
}

/** 站內剖面圖：每層一座島式月台，兩側各一個按鈕（路線＋方向）；點按鈕＝我搭這班，其他按鈕顯示要不要換月台 */
function CrossDiagram({
  st,
  from,
  onPick,
  en,
  lineName,
  codeOf,
  floorOf,
  dirOf,
}: {
  st: CrossPlatformStation;
  from: CrossPlatformStop;
  onPick: (no: number) => void;
  en: boolean;
  lineName: (line: string) => string;
  codeOf: (line: string) => string;
  floorOf: (s: CrossPlatformStop) => string;
  dirOf: (s: CrossPlatformStop) => string;
}) {
  const levels = (["upper", "lower"] as const).map((lv) => st.stops.filter((s) => s.level === lv));
  const status = (s: CrossPlatformStop): { icon: string; text: string; tone: "self" | "ok" | "limited" | "none" } => {
    if (s.no === from.no) return { icon: "▼", text: en ? "You are on this one" : "你搭這班", tone: "self" };
    if (s.line === from.line) return { icon: "—", text: en ? "Same line, other direction" : "同線反方向", tone: "none" };
    const k = transferKind(from, s);
    return k === "same"
      ? { icon: "✓", text: en ? "Same platform: cross over" : "同月台：走到對面", tone: "ok" }
      : { icon: "△", text: en ? `Change level: ${k} to ${floorOf(s)}` : `要換層：往${k === "up" ? "上" : "下"}到${floorOf(s)}`, tone: "limited" };
  };
  return (
    <div role="group" aria-label={en ? `${st.en}: tap the line and direction you are on` : `${st.zh}：點你搭的路線與方向`} className="space-y-4">
      {levels.map((stops, li) => (
        <div key={li}>
          <p className="mb-1.5 font-mono text-xs text-(--muted)">
            {li === 0 ? (en ? "Upper level" : "上層") : en ? "Lower level" : "下層"}{en ? " · " : "・"}{floorOf(stops[0])}
            {en ? ` · platforms ${stops.map((s) => s.no).join(" and ")}` : `・${stops.map((s) => s.no).join("、")} 號月台`}
          </p>
          <div className="grid grid-cols-[minmax(0,1fr)_2.25rem_minmax(0,1fr)] items-stretch gap-1.5">
            {stops.map((s, i) => {
              const sx = status(s);
              const btn = (
                <button
                  key={s.no}
                  type="button"
                  aria-pressed={s.no === from.no}
                  onClick={() => onPick(s.no)}
                  className={`flex min-h-24 flex-col items-start justify-between gap-1 rounded-sm border px-3 py-2.5 text-left transition-colors ${
                    sx.tone === "self" ? "border-(--accent) bg-(--accent-lt)" : sx.tone === "ok" ? "border-(--accent) hover:bg-(--accent-lt)/60" : sx.tone === "limited" ? "border-dashed border-(--text) hover:bg-(--surface)" : "border-(--border) hover:bg-(--surface)"
                  }`}
                >
                  <span className="flex flex-col gap-0.5">
                    <LineChip system="trtc" code={codeOf(s.line)} />
                    <span className="text-xs font-light text-(--muted)">{lineName(s.line)}</span>
                    <span className="text-sm font-light text-(--text)">{en ? `to ${dirOf(s)}` : `往 ${dirOf(s)}`}</span>
                  </span>
                  <span className={`text-xs font-light ${sx.tone === "ok" || sx.tone === "self" ? "text-(--accent)" : "text-(--text)"}`}>
                    <span aria-hidden>{sx.icon} </span>
                    {sx.text}
                  </span>
                </button>
              );
              return i === 0 ? (
                <div key={s.no} className="contents">
                  {btn}
                  <div aria-hidden className="flex items-center justify-center rounded-sm border border-(--accent) bg-(--accent-lt)">
                    <span className="text-xs text-(--text) [writing-mode:vertical-rl]">{en ? "Island platform" : "島式月台"}</span>
                  </div>
                </div>
              ) : (
                btn
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

/** 不是同月台的轉乘站：兩條線的月台形式＋「要換月台」 */
function OtherStation({ entry, en, onGo }: { entry: Entry; en: boolean; onGo: () => void }) {
  const t = entry.t;
  const formosa = entry.key === "formosa";
  const name = en ? entry.en : entry.zh;
  const cross = formosa || !!t?.cross;
  const lines = formosa
    ? [
        { sys: "krtc" as const, code: "R10", kind: "island" as const },
        { sys: "krtc" as const, code: "O5", kind: "side" as const },
      ]
    : (t?.lines ?? []).map((l, i) => ({ sys: "trtc" as const, code: t!.codes[i], kind: l.type ? (l.type === "island-stacked" ? ("island-stacked" as const) : l.type) : null }));
  return (
    <>
      <AnswerLead sub={en ? "Only four Taipei stations are same-platform interchanges: Guting, Chiang Kai-Shek Memorial Hall, Dongmen and Ximen." : "北捷只有古亭、中正紀念堂、東門、西門 4 站是同月台轉乘。"}>{otherTransferAnswer(en, name, cross)}</AnswerLead>
      <ChartFigure
        title={en ? `${name}: two platforms to walk between` : `${name}：兩條線的月台不在一起`}
        caption={en ? "The two lines have their own platforms. Follow the line-colour signs from one to the other; the platform type of each line is shown when a reliable source has it." : "兩條線各有自己的月台，跟著站內路線色指標走到另一條線；各線的月台形式有可靠出處才標。"}
      >
        <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-stretch gap-2">
          {lines.slice(0, 2).map((l, i) => {
            const ln = lineOf(l.sys, l.code);
            const card = (
              <div key={l.code} className="flex min-h-24 flex-col justify-between gap-1 rounded-sm border border-(--border) px-3 py-2.5">
                <span className="flex flex-col gap-0.5">
                  <LineChip system={l.sys} code={l.code} />
                  <span className="text-xs font-light text-(--muted)">{en ? ln?.en : ln?.zh}</span>
                </span>
                <span className="text-sm font-light text-(--text)">{l.kind ? (en ? KIND_LABEL[l.kind].en : KIND_LABEL[l.kind].zh) : en ? "Follow the signs" : "請看站內指標"}</span>
              </div>
            );
            return i === 0 ? (
              <div key={l.code} className="contents">
                {card}
                <div aria-hidden className="flex w-14 flex-col items-center justify-center gap-0.5 text-center">
                  <span className="text-lg text-(--accent)">⇄</span>
                  <span className="text-xs font-light text-(--text)">{cross ? (en ? "Up or down" : "上下樓") : en ? "Walk" : "走過去"}</span>
                </div>
              </div>
            ) : (
              card
            );
          })}
        </div>
      </ChartFigure>
      <p className="flex flex-wrap items-center gap-x-4 text-sm font-light text-(--muted)">
        {t && (
          <span>
            {en ? "Source: " : "出處："}
            <a href={transferWikiUrl(t)} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4 hover:text-(--accent)">
              {en ? "Wikipedia article on the station (in Chinese)" : `維基百科「${t.wiki}」條目`}
            </a>
          </span>
        )}
        <LinkButton onClick={onGo}>{en ? "Platform diagram →" : "看月台示意圖 →"}</LinkButton>
      </p>
    </>
  );
}
