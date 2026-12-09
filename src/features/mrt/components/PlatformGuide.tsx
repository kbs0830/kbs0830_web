"use client";

import { useState } from "react";
import LineChip from "@/features/mrt/components/LineChip";
import LinkButton from "@/features/mrt/components/LinkButton";
import PlatformDiagram, { type DiagramLevel } from "@/features/mrt/components/PlatformDiagram";
import AnswerLead from "@/shared/transport/AnswerLead";
import ChartFigure from "@/shared/transport/ChartFigure";
import ChoiceGroup from "@/shared/transport/ChoiceGroup";
import QueryLayout from "@/shared/transport/QueryLayout";
import ResultList from "@/shared/transport/ResultList";
import SortBar from "@/shared/transport/SortBar";
import StationPicker, { type PickStation } from "@/shared/transport/StationPicker";
import TermHint from "@/shared/transport/TermHint";
import { goToHash, useHashSync, writeHash } from "@/shared/transport/hash";
import { KIND_LABEL, krtcKinds, krtcPlatformAnswer, structEn, trtcPlatformAnswer, type PlatformKind } from "@/features/mrt/lib/answers";
import { formatCode, KRTC_STATIONS, lineOf, lineStations, sortStations, TRTC_STATIONS, type KrtcStation, type SystemId } from "@/features/mrt/lib/data";
import { CROSS_PLATFORM, TRTC_TRANSFERS, transferWikiUrl, type TrtcTransfer } from "@/features/mrt/lib/platforms";
import type { Locale } from "@/shared/i18n/config";

// 月台介紹（2026-12-02；12-03 改交通共用版型）：北捷 13 個轉乘站（維基百科各站條目）、高捷全部車站（高捷官網逐站頁）。查不到的寫「請看站內指標」。
// 選路網＋站 → 一句結論、島式／側式示意圖（每條軌道標往哪個方向）、全部車站清單（收在「全部 N 站」裡，可排序）。網址 #platforms/<trtc|krtc|klrt>/<站號>。
type Net = "trtc" | "krtc" | "klrt";
type Row = { system: SystemId; codes: string[]; zh: string; en: string; platform?: string; struct?: string; trtc?: TrtcTransfer; krtc?: KrtcStation };
const NETS: Net[] = ["trtc", "krtc", "klrt"];
const DEFAULT_ST: Record<Net, string> = { trtc: "G09", krtc: "R10", klrt: "C1" };

const rowsOf = (net: Net): Row[] =>
  net === "trtc"
    ? TRTC_TRANSFERS.map((t) => ({ system: "trtc", codes: t.codes, zh: t.zh, en: TRTC_STATIONS.find((s) => s.zh === t.zh)?.en ?? t.en, trtc: t }))
    : KRTC_STATIONS.filter((s) => s.system === net).map((s) => ({ system: s.system, codes: s.codes, zh: s.zh, en: s.en, platform: s.platform, struct: s.struct, krtc: s }));

/** 一條線的兩端（軌道標籤用）；環狀輕軌沒有終點站 */
function ends(system: SystemId, code: string, en: boolean): [string, string] {
  const l = lineOf(system, code);
  if (!l || system === "klrt") return en ? ["one direction", "the other direction"] : ["其中一個行駛方向", "另一個行駛方向"];
  const ls = lineStations(system, l.prefix);
  const f = ls[0]?.station;
  const t = ls.at(-1)?.station;
  if (!f || !t) return en ? ["one direction", "the other direction"] : ["其中一個行駛方向", "另一個行駛方向"];
  return en ? [`Trains to ${f.en}`, `Trains to ${t.en}`] : [`往 ${f.zh} 的列車`, `往 ${t.zh} 的列車`];
}

interface Fig {
  key: string;
  title?: string;
  kind: PlatformKind;
  levels: DiagramLevel[];
  label: string;
}

function figuresOf(r: Row, en: boolean): { figs: Fig[]; unknown: string[] } {
  const figs: Fig[] = [];
  const unknown: string[] = [];
  if (r.trtc) {
    const t = r.trtc;
    const cp = CROSS_PLATFORM.find((c) => c.zh === t.zh);
    if (cp) {
      const lineName = (prefix: string) => {
        const ln = lineOf("trtc", cp.codes.find((c) => lineOf("trtc", c)?.prefix === prefix) ?? cp.codes[0]);
        return (en ? ln?.en : ln?.zh) ?? prefix;
      };
      const lv = (level: "upper" | "lower"): DiagramLevel => {
        const [a, b] = cp.stops.filter((s) => s.level === level);
        const lab = (s: typeof a) => `${lineName(s.line)} ${en ? "to" : "往"} ${en ? s.toEn : s.toZh}`;
        return { title: level === "upper" ? (en ? `Upper level (${a.floorEn})` : `上層（${a.floorZh}）`) : en ? `Lower level (${a.floorEn})` : `下層（${a.floorZh}）`, shape: "island", a: lab(a), b: lab(b) };
      };
      figs.push({ key: "stacked", kind: "island-stacked", levels: [lv("upper"), lv("lower")], label: en ? `${t.en}: two stacked island platforms` : `${t.zh}：上下兩層島式月台` });
    } else {
      t.lines.forEach((l, i) => {
        const code = t.codes[i];
        const ln = lineOf("trtc", code);
        const name = `${ln?.prefix ?? l.prefix} ${en ? ln?.en : ln?.zh}`;
        if (!l.type) return void unknown.push(name);
        const kind: PlatformKind = l.type === "island-stacked" ? "island-stacked" : l.type;
        const [a, b] = ends("trtc", code, en);
        figs.push({ key: code, title: name, kind, levels: [{ shape: kind === "island" ? "island" : "side", a, b }], label: en ? `${name}: ${KIND_LABEL[kind].en}` : `${name}：${KIND_LABEL[kind].zh}` });
      });
    }
  } else if (r.krtc) {
    const kinds = krtcKinds(r.platform ?? "");
    r.codes.forEach((code, i) => {
      const kind = kinds[i] ?? kinds[0];
      const ln = lineOf(r.system, code);
      const name = `${formatCode(r.system, code)} ${en ? ln?.en : ln?.zh}`;
      const [a, b] = ends(r.system, code, en);
      const levels: DiagramLevel[] =
        kind === "island" ? [{ shape: "island", a, b }] : kind === "side" ? [{ shape: "side", a, b }] : [{ title: en ? "Upper level" : "上層", shape: "single", a }, { title: en ? "Lower level" : "下層", shape: "single", a: b }];
      figs.push({ key: code, title: r.codes.length > 1 ? name : undefined, kind, levels, label: en ? `${r.en}, ${name}: ${KIND_LABEL[kind].en}` : `${r.zh} ${name}：${KIND_LABEL[kind].zh}` });
    });
  }
  return { figs, unknown };
}

const CAPTION: Record<PlatformKind, { zh: string; en: string }> = {
  island: { zh: "島式月台：一座月台夾在兩條軌道中間，兩個方向的列車停在月台兩側，站在中間就能搭兩個方向。", en: "Island platform: one platform between the two tracks, so trains for both directions stop on either side of it." },
  side: { zh: "側式月台：兩座月台各在軌道外側，上車前要先確定站對邊。", en: "Side platforms: one platform outside each track, so you must be on the right side before the train comes." },
  "side-stacked": { zh: "側疊式月台：兩座側式月台上下兩層疊在一起，每層一個方向。", en: "Stacked side platforms: two side platforms on two levels, one direction on each." },
  "island-stacked": { zh: "島式疊式月台：上下兩層各一座島式月台，同一座月台的兩側停不同路線——這就是同月台轉乘。", en: "Stacked island platforms: one island platform on each of two levels, with a different line on each side of the island. That is what makes the same-platform interchange." },
};

export default function PlatformGuide({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  const [net, setNet] = useState<Net>("trtc");
  const [code, setCode] = useState(DEFAULT_ST.trtc);
  const [sort, setSort] = useState<{ key: "code" | "name"; desc: boolean }>({ key: "code", desc: false });

  useHashSync("platforms", ([n, c]) => {
    if (!NETS.includes(n as Net)) return;
    const rows = rowsOf(n as Net);
    setNet(n as Net);
    setCode(rows.some((r) => r.codes[0] === c) ? c : DEFAULT_ST[n as Net]);
  });

  const rows = rowsOf(net);
  const row = rows.find((r) => r.codes[0] === code) ?? rows[0];
  const pickList: PickStation[] = rows.map((r, i) => ({ value: i, name: en ? r.en : r.zh, sub: `${r.codes.map((c) => formatCode(r.system, c)).join(" / ")}${en ? "" : `・${r.en}`}`, keys: [...r.codes.map((c) => formatCode(r.system, c)), r.zh, r.en] }));
  const choose = (n: Net, c: string) => {
    setNet(n);
    setCode(c);
    writeHash("platforms", [n, c]);
  };
  const { figs, unknown } = figuresOf(row, en);
  const answer = row.trtc ? trtcPlatformAnswer(en, row.trtc) : krtcPlatformAnswer(en, row.krtc!);
  const cross = row.trtc ? CROSS_PLATFORM.some((c) => c.zh === row.trtc!.zh) : false;
  const kinds = [...new Set(figs.map((f) => f.kind))];
  const sorted = sortStations(rows, "code", "asc", en);
  const list = sort.key === "code" ? (sort.desc ? sorted.toReversed() : sorted) : sortStations(rows, "name", sort.desc ? "desc" : "asc", en);
  const platText = (r: Row) =>
    r.trtc
      ? r.trtc.lines.map((l) => (l.type ? (en ? KIND_LABEL[l.type === "island-stacked" ? "island-stacked" : l.type].en : KIND_LABEL[l.type === "island-stacked" ? "island-stacked" : l.type].zh) : en ? "see station signs" : "看站內指標")).join(" / ")
      : krtcKinds(r.platform ?? "").map((k) => (en ? KIND_LABEL[k].en : KIND_LABEL[k].zh)).join(" / ");
  const netLabel = (n: Net) => (en ? { trtc: "Taipei interchanges", krtc: "Kaohsiung MRT", klrt: "Kaohsiung LRT" }[n] : { trtc: "臺北轉乘站", krtc: "高雄捷運", klrt: "高雄輕軌" }[n]);
  const source = row.trtc ? (
    <a href={transferWikiUrl(row.trtc)} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4 hover:text-(--accent)">
      {en ? "Wikipedia article on the station (in Chinese)" : `維基百科「${row.trtc.wiki}」條目`}
    </a>
  ) : (
    <a href={row.krtc!.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4 hover:text-(--accent)">
      {en ? "Kaohsiung Rapid Transit Corporation, station page" : "高雄捷運官網逐站頁"}
    </a>
  );

  const query = (
    <>
      <ChoiceGroup id="mrt-net" label={en ? "Network" : "路網"} options={NETS.map((n) => ({ value: n, label: netLabel(n) }))} value={net} onChange={(n) => choose(n, DEFAULT_ST[n])} cols={3} />
      <StationPicker id="mrt-plat-q" label={en ? "Station name or code" : "站名或站號"} stations={pickList} value={rows.indexOf(row)} onChange={(i) => choose(net, rows[i].codes[0])} en={en} />
      <p className="flex flex-wrap items-center gap-x-4 text-xs font-light text-(--muted)">
        <span>{en ? "Terms:" : "名詞："}</span>
        <TermHint term={en ? "Island platform" : "島式月台"}>{en ? "One platform between the two tracks: trains for both directions stop on its two sides." : "一座月台夾在兩條軌道中間，兩個方向的列車停在月台兩側。"}</TermHint>
        <TermHint term={en ? "Side platforms" : "側式月台"}>{en ? "Two platforms, one outside each track. Check you are on the side of your direction." : "兩座月台各在軌道外側，要先確定站對邊。"}</TermHint>
      </p>
    </>
  );

  return (
    <QueryLayout query={query} requery={en ? row.en : row.zh} requeryLabel={en ? "Change" : "改查詢"}>
      <div id="mrt-plat-out" aria-live="polite">
        <AnswerLead sub={en ? `${netLabel(net)} · ${row.codes.map((c) => formatCode(row.system, c)).join(" / ")}` : `${netLabel(net)}・${row.codes.map((c) => formatCode(row.system, c)).join(" / ")}`}>{answer}</AnswerLead>

        {figs.length > 0 ? (
          <ChartFigure
            title={en ? "Platform layout (schematic)" : "月台長什麼樣子（示意圖）"}
            caption={
              <>
                {kinds.map((k) => (en ? CAPTION[k].en : CAPTION[k].zh)).join(en ? " " : "")}
                {en ? " The picture shows how platforms sit next to the tracks, not real sizes or compass directions." : "圖只畫月台和軌道的相對位置，不是實際尺寸或方位。"}
              </>
            }
          >
            <div className={figs.length > 1 && figs[0].levels.length === 1 ? "grid gap-6 sm:grid-cols-2" : "space-y-6"}>
              {figs.map((f) => (
                <div key={f.key}>
                  {f.title && <p className="mb-2 text-sm font-light text-(--text)">{f.title}</p>}
                  <PlatformDiagram levels={f.levels} label={f.label} en={en} />
                </div>
              ))}
            </div>
          </ChartFigure>
        ) : null}
        {unknown.length > 0 && (
          <p className="my-6 rounded-sm border border-(--border) px-3 py-3 text-sm font-light leading-relaxed text-(--text)">
            {en ? "No reliable platform data was found for this station, so follow the signs in the station." : "這站沒有查到可靠的月台資料，請看站內指標。"}
          </p>
        )}

        <p className="mb-6 flex flex-wrap items-center gap-x-4 text-sm font-light text-(--muted)">
          <span>
            {en ? "Source: " : "出處："}
            {source}
          </span>
          {row.krtc && <span>{en ? structEn(row.krtc.struct) : row.krtc.struct}</span>}
          {cross && <LinkButton onClick={() => goToHash("cross", [row.codes[0]])}>{en ? "Which direction connects to which →" : "哪個方向轉哪個方向 →"}</LinkButton>}
        </p>

        <details className="group border-y border-(--border)">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 py-3 text-sm text-(--text) [&::-webkit-details-marker]:hidden">
            <span>
              {en ? `All ${rows.length} stations: ${netLabel(net)}` : `${netLabel(net)}全部 ${rows.length} 站的月台`}
              <span className="ml-2 text-xs font-light text-(--muted)">{en ? "sortable" : "可排序"}</span>
            </span>
            <span aria-hidden className="font-mono text-(--muted) transition-transform duration-300 ease-(--ease-ma) group-open:rotate-45">+</span>
          </summary>
          <div id="mrt-plat-list" className="pb-6">
            <SortBar
              en={en}
              options={[{ key: "code", label: en ? "Code" : "站號" }, { key: "name", label: en ? "Name" : "站名" }]}
              sortKey={sort.key}
              desc={sort.desc}
              onChange={(key, desc) => setSort({ key, desc })}
              descLabel={en ? "Z to A / high to low" : "大到小"}
              ascLabel={en ? "A to Z / low to high" : "小到大"}
            />
            <ResultList
              label={en ? "Platforms by station" : "各站月台"}
              rows={list}
              rowKey={(r) => r.codes[0]}
              initial={8}
              moreLabel={(n) => (en ? `Show ${n} more` : `再顯示 ${n} 站`)}
              columns={[
                {
                  key: "code",
                  header: en ? "Code" : "站號",
                  primary: true,
                  width: "7rem",
                  cell: (r) => (
                    <span className="flex flex-wrap gap-x-2">
                      {r.codes.map((c) => (
                        <LineChip key={c} system={r.system} code={c} />
                      ))}
                    </span>
                  ),
                },
                {
                  key: "name",
                  header: en ? "Station" : "站名",
                  bare: true,
                  cell: (r) => (
                    <LinkButton onClick={() => choose(net, r.codes[0])} className={r === row ? "text-(--accent)" : ""}>
                      {en ? r.en : r.zh}
                      <span className="sr-only">{en ? ": show platforms" : "：看這站月台"}</span>
                    </LinkButton>
                  ),
                },
                { key: "plat", header: en ? "Platform" : "月台", bare: true, break: true, cell: (r) => <span className="text-sm font-light text-(--muted)">{platText(r)}</span> },
              ]}
            />
          </div>
        </details>
      </div>
    </QueryLayout>
  );
}
