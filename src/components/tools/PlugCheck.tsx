"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { DESTINATIONS, VOLT_LABELS, checkFrequency, checkPlug, checkVoltage, worst, type HzLabel, type Level, type Plug, type VoltLabelId } from "@/lib/tools/plug-check";

// 出國電器相容檢查：電壓、頻率、插頭三項分開看。全部在瀏覽器算；網址 ?to=&v=&hz=&plug= 可以分享
const PLUGS: { id: Plug; label: string }[] = [
  { id: "A", label: "A 型：兩片扁（台灣、日本、美國常見）" },
  { id: "B", label: "B 型：兩片扁＋圓孔接地（三孔）" },
  { id: "C", label: "C 型：兩根圓（歐洲、韓國）" },
  { id: "G", label: "G 型：英式三方（英國、香港、新加坡）" },
];
const HZ: { id: HzLabel; label: string }[] = [
  { id: "both", label: "50／60Hz 都有標，或充電器類" },
  { id: "60", label: "只標 60Hz" },
  { id: "50", label: "只標 50Hz" },
];
const MARK: Record<Level, { sym: string; word: string; cls: string }> = {
  ok: { sym: "✓", word: "可以", cls: "text-(--accent)" },
  warn: { sym: "△", word: "注意", cls: "text-(--text)" },
  no: { sym: "✕", word: "不行", cls: "text-(--warn)" },
};
// min-w-0／w-full：選項文字很長，手機上不加會把整頁撐寬（406px > 375px，2026-11-30 實測）
const field = "w-full min-w-0 bg-transparent border border-(--border) rounded-sm px-3 py-2 text-base text-(--text) focus:outline-none focus:border-(--accent)";
const lbl = "flex min-w-0 flex-col gap-2 text-[11px] text-(--muted) font-mono tracking-wide";
const pick = <T extends string>(v: string | null, ok: readonly { id: T }[], d: T): T => ok.find((x) => x.id === v)?.id ?? d;

export default function PlugCheck() {
  const p = useSearchParams();
  const [to, setTo] = useState(() => pick(p.get("to"), DESTINATIONS, "jp-west"));
  const [volt, setVolt] = useState<VoltLabelId>(() => pick(p.get("v"), VOLT_LABELS, "110"));
  const [hz, setHz] = useState<HzLabel>(() => pick(p.get("hz"), HZ, "both"));
  const [plug, setPlug] = useState<Plug>(() => pick(p.get("plug"), PLUGS, "A"));

  const sync = (n: Record<string, string>) => history.replaceState(null, "", `?${new URLSearchParams({ to, v: volt, hz, plug, ...n })}`);
  const dest = DESTINATIONS.find((d) => d.id === to)!;
  const rows = [
    { name: "電壓", v: checkVoltage(volt, dest) },
    { name: "頻率", v: checkFrequency(hz, dest) },
    { name: "插頭", v: checkPlug(plug, dest) },
  ];
  const overall = worst(...rows.map((r) => r.v));
  const summary = { ok: "三項都可以，直接帶去用。", warn: "能用，但有要注意的地方（看下面）。", no: "有一項不行，要另外準備變壓器或轉接頭。" }[overall];

  return (
    <div className="space-y-8 min-h-[420px]">
      <div className="grid sm:grid-cols-2 gap-6">
        <label className={lbl}>
          要去（插座在）
          <select
            value={to}
            onChange={(e) => {
              setTo(e.target.value);
              sync({ to: e.target.value });
            }}
            className={field}
          >
            {DESTINATIONS.map((d) => (
              <option key={d.id} value={d.id}>
                {d.label}
              </option>
            ))}
          </select>
        </label>
        <label className={lbl}>
          電器標示的電壓（看變壓器或機身背面 INPUT）
          <select
            value={volt}
            onChange={(e) => {
              setVolt(e.target.value as VoltLabelId);
              sync({ v: e.target.value });
            }}
            className={field}
          >
            {VOLT_LABELS.map((v) => (
              <option key={v.id} value={v.id}>
                {v.label}
              </option>
            ))}
          </select>
        </label>
        <label className={lbl}>
          電器標示的頻率
          <select
            value={hz}
            onChange={(e) => {
              setHz(e.target.value as HzLabel);
              sync({ hz: e.target.value });
            }}
            className={field}
          >
            {HZ.map((h) => (
              <option key={h.id} value={h.id}>
                {h.label}
              </option>
            ))}
          </select>
        </label>
        <label className={lbl}>
          你的插頭
          <select
            value={plug}
            onChange={(e) => {
              setPlug(e.target.value as Plug);
              sync({ plug: e.target.value });
            }}
            className={field}
          >
            {PLUGS.map((x) => (
              <option key={x.id} value={x.id}>
                {x.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="space-y-4" aria-live="polite">
        <p className={`text-lg font-light ${MARK[overall].cls}`}>
          {MARK[overall].sym} {summary}
        </p>
        <ul className="divide-y divide-(--border) border-y border-(--border)">
          {rows.map(({ name, v }) => (
            <li key={name} className="flex gap-4 py-3">
              <span className={`w-16 shrink-0 text-sm font-mono ${MARK[v.level].cls}`}>
                {MARK[v.level].sym} {MARK[v.level].word}
              </span>
              <span className="text-[11px] text-(--muted) font-mono w-10 shrink-0 pt-0.5">{name}</span>
              <span className="text-sm font-light text-(--text) leading-relaxed">{v.text}</span>
            </li>
          ))}
        </ul>
      </div>

      <section aria-labelledby="plug-ref" className="space-y-3">
        <h2 id="plug-ref" className="text-[11px] text-(--muted) font-mono tracking-wide">
          各地一覽
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm font-light border-collapse">
            <thead>
              <tr className="text-left text-[11px] text-(--muted) font-mono">
                <th scope="col" className="py-2 pr-4 font-normal">地方</th>
                <th scope="col" className="py-2 pr-4 font-normal">電壓</th>
                <th scope="col" className="py-2 pr-4 font-normal">頻率</th>
                <th scope="col" className="py-2 font-normal">插座</th>
              </tr>
            </thead>
            <tbody>
              {DESTINATIONS.map((d) => (
                <tr key={d.id} className="border-t border-(--border)">
                  <th scope="row" className="py-2 pr-4 font-light text-left">{d.label.split("（")[0]}{d.id.startsWith("jp") ? `（${d.id === "jp-east" ? "東" : "西"}）` : ""}</th>
                  <td className="py-2 pr-4 font-mono">{d.volts}V</td>
                  <td className="py-2 pr-4 font-mono">{d.hz.join("／")}Hz</td>
                  <td className="py-2 font-mono">{d.sockets.join("、")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
