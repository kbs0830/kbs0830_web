"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { DESTINATIONS, VOLT_LABELS, checkFrequency, checkPlug, checkVoltage, destShort, worst, type HzLabel, type Level, type Plug, type VoltLabelId } from "@/features/plug-check/lib/plug-check";
import type { Locale } from "@/shared/i18n/config";
import PlugAppliances from "@/features/plug-check/components/PlugAppliances";
import { APPLIANCES } from "@/features/plug-check/lib/plug-appliances";
import AnswerBar from "@/shared/tool-kit/AnswerBar";

// 出國電器相容檢查：電壓、頻率、插頭三項分開看。全部在瀏覽器算；網址 ?to=&v=&hz=&plug= 可以分享
const PLUGS: { id: Plug; label: string; en: string; ja: string }[] = [
  { id: "A", label: "A 型：兩片扁（台灣、日本、美國常見）", en: "Type A: two flat pins (Taiwan, Japan, US)", ja: "A型：平行2ピン（日本・台湾・アメリカなど）" },
  { id: "B", label: "B 型：兩片扁＋圓孔接地（三孔）", en: "Type B: two flat pins plus a round ground pin (three-pin)", ja: "B型：平行2ピン＋丸いアースピン（3本足）" },
  { id: "C", label: "C 型：兩根圓（歐洲、韓國）", en: "Type C: two round pins (Europe, Korea)", ja: "C型：丸2ピン（ヨーロッパ・韓国など）" },
  { id: "G", label: "G 型：英式三方（英國、香港、新加坡）", en: "Type G: British three-pin (UK, Hong Kong, Singapore)", ja: "G型：英国式の3本足（イギリス・香港・シンガポール）" },
];
const HZ: { id: HzLabel; label: string; en: string; ja: string }[] = [
  { id: "both", label: "50／60Hz 都有標，或充電器類", en: "Marked 50/60Hz, or a charger-type device", ja: "50/60Hz 両方の表示、または充電器タイプ" },
  { id: "60", label: "只標 60Hz", en: "Marked 60Hz only", ja: "60Hz のみの表示" },
  { id: "50", label: "只標 50Hz", en: "Marked 50Hz only", ja: "50Hz のみの表示" },
];
const MARK: Record<Level, { sym: string; word: string; wordEn: string; wordJa: string; cls: string }> = {
  ok: { sym: "✓", word: "可以", wordEn: "OK", wordJa: "使える", cls: "text-(--accent)" },
  warn: { sym: "△", word: "注意", wordEn: "Caution", wordJa: "注意", cls: "text-(--text)" },
  no: { sym: "✕", word: "不行", wordEn: "No", wordJa: "使えない", cls: "text-(--warn)" },
};
// min-w-0／w-full：選項文字很長，手機上不加會把整頁撐寬（406px > 375px，2026-11-30 實測）
const field = "w-full min-w-0 bg-transparent border border-(--border) rounded-sm px-3 py-2 text-base text-(--text) focus:outline-hidden focus:border-(--accent)";
const lbl = "flex min-w-0 flex-col gap-2 text-[11px] text-(--muted) font-mono tracking-wide";
const pick = <T extends string>(v: string | null, ok: readonly { id: T }[], d: T): T => ok.find((x) => x.id === v)?.id ?? d;

export default function PlugCheck({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  const ja = locale === "ja";
  const p = useSearchParams();
  // 日本語版の初期値：日本の家電（100V）を台湾へ持っていく場合。中文・英文版は台湾の家電を日本へ持っていく場合
  const [to, setTo] = useState(() => pick(p.get("to"), DESTINATIONS, ja ? "tw" : "jp-west"));
  const [volt, setVolt] = useState<VoltLabelId>(() => pick(p.get("v"), VOLT_LABELS, ja ? "100" : "110"));
  const [hz, setHz] = useState<HzLabel>(() => pick(p.get("hz"), HZ, "both"));
  const [plug, setPlug] = useState<Plug>(() => pick(p.get("plug"), PLUGS, "A"));

  // 單一結論（A-12）：quick＝上面的電器快速答案（台灣電器去日本，網址 ?a=）、custom＝下面自訂判斷（網址 ?to=&v=&hz=&plug=）。
  // 同一時間只有一邊顯示結論，另一邊收成一句提示；網址只寫目前這一邊的參數，重新整理能還原
  const [appliance, setAppliance] = useState(() => APPLIANCES.find((a) => a.id === p.get("a"))?.id ?? APPLIANCES[0].id);
  const [mode, setMode] = useState<"quick" | "custom">(() => (!APPLIANCES.some((a) => a.id === p.get("a")) && ["to", "v", "hz", "plug"].some((k) => p.has(k)) ? "custom" : "quick"));
  const pickAppliance = (id: string) => {
    setAppliance(id);
    setMode("quick");
    history.replaceState(null, "", `?a=${id}`);
  };
  const sync = (n: Record<string, string>) => {
    setMode("custom");
    history.replaceState(null, "", `?${new URLSearchParams({ to, v: volt, hz, plug, ...n })}`);
  };
  const dest = DESTINATIONS.find((d) => d.id === to)!;
  const rows = [
    { name: ja ? "電圧" : en ? "Voltage" : "電壓", v: checkVoltage(volt, dest, locale) },
    { name: ja ? "周波数" : en ? "Frequency" : "頻率", v: checkFrequency(hz, dest, locale) },
    { name: ja ? "プラグ" : en ? "Plug" : "插頭", v: checkPlug(plug, dest, locale) },
  ];
  const overall = worst(...rows.map((r) => r.v));
  const summary = (ja
    ? { ok: "3項目とも問題ありません。そのまま持っていけます。", warn: "使えますが、注意が必要な点があります（下をご覧ください）。", no: "1項目が使えません。変圧器か変換プラグを別に用意してください。" }
    : en
    ? { ok: "All three are fine. Just bring it.", warn: "It works, but there are things to watch out for (see below).", no: "One of the three fails: you will need a transformer or adapter." }
    : { ok: "三項都可以，直接帶去用。", warn: "能用，但有要注意的地方（看下面）。", no: "有一項不行，要另外準備變壓器或轉接頭。" })[overall];

  const word = (l: Level) => (ja ? MARK[l].wordJa : en ? MARK[l].wordEn : MARK[l].word);
  const bad = rows.filter((r) => r.v.level !== "ok");
  const barSub = bad.length
    ? bad.map((r) => `${r.name}${en ? " " : ""}${word(r.v.level)}`).join(ja ? "・" : en ? ", " : "、")
    : ja ? "電圧・周波数・プラグとも問題なし" : en ? "voltage, frequency and plug all fine" : "電壓、頻率、插頭都沒問題";

  return (
    <div className="space-y-10 min-h-[420px]">
      <PlugAppliances
        locale={locale}
        id={appliance}
        active={mode === "quick"}
        onPick={pickAppliance}
        customNote={
          ja
            ? `下の「自分の機器で詳しく判定」の結果を表示中です（行き先：${destShort(dest, locale)}）。家電を選ぶと、ここが「日本の家電を台湾で」の答えに戻ります。`
            : en
            ? `Showing your custom result below (going to: ${destShort(dest, locale)}). Pick an appliance to switch back to the quick answer for Taiwan-to-Japan.`
            : `目前顯示下方「用你的電器標示詳細判斷」的結果（目的地：${destShort(dest, locale)}）。點上面任一電器，這裡就回到「台灣電器去日本」的快速答案。`
        }
      />
      <div className="space-y-1">
        <h2 className="text-base font-normal text-(--text) tracking-wide">
          {ja ? "自分の機器で詳しく判定する（行き先を選べます）" : en ? "Check your own appliance in detail (any destination)" : "用你的電器標示詳細判斷（可選其他國家）"}
        </h2>
        <p className="text-xs text-(--muted) font-light leading-relaxed">
          {ja
            ? "上の家電リストは「日本の家電を台湾で使う」場合に固定です。ここで行き先や表示を変えると、答えはこちらに切り替わり、上の結論は閉じます（結論は常に1つだけ）。"
            : en
            ? "The appliance list above is fixed to Taiwan-to-Japan. Change anything here and the answer switches to this part while the one above closes (only one conclusion at a time)."
            : "上面的電器清單固定是「台灣電器帶去日本」。這一段改任何一欄，答案就換成這裡的結果、上面的結論會收起來（同一時間只有一個結論）。"}
        </p>
      </div>
      <div id="plug-custom-inputs" className="grid sm:grid-cols-2 gap-6">
        <label className={lbl}>
          {ja ? "行き先（コンセントのある場所）" : en ? "Going to (where the socket is)" : "要去（插座在）"}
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
                {ja ? d.labelJa : en ? d.labelEn : d.label}
              </option>
            ))}
          </select>
        </label>
        <label className={lbl}>
          {ja ? "機器に表示された電圧（ACアダプタや本体裏の INPUT を見てください）" : en ? "Voltage printed on the appliance (see the INPUT line on the adapter or back)" : "電器標示的電壓（看變壓器或機身背面 INPUT）"}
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
                {ja ? v.labelJa : en ? v.labelEn : v.label}
              </option>
            ))}
          </select>
        </label>
        <label className={lbl}>
          {ja ? "機器に表示された周波数" : en ? "Frequency printed on the appliance" : "電器標示的頻率"}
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
                {ja ? h.ja : en ? h.en : h.label}
              </option>
            ))}
          </select>
        </label>
        <label className={lbl}>
          {ja ? "お持ちのプラグ" : en ? "Your plug" : "你的插頭"}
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
                {ja ? x.ja : en ? x.en : x.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div id="plug-custom-result" className="scroll-mt-24 space-y-4" aria-live="polite" data-testid="plug-custom-result">
        {mode !== "custom" ? (
          <p className="text-sm font-light leading-relaxed text-(--muted)">
            {ja ? "上の家電の答えを表示中です。ここの項目を変えると、あなたの機器の判定に切り替わります。" : en ? "The appliance answer above is showing. Change any field here to switch to your own check." : "目前顯示上面的電器答案。改上方選單的任一欄，就會換成你自己電器的判斷結果。"}
          </p>
        ) : (
          <>
        <p className={`text-lg font-light ${MARK[overall].cls}`}>
          {MARK[overall].sym} {summary}
        </p>
        <ul className="divide-y divide-(--border) border-y border-(--border)">
          {rows.map(({ name, v }) => (
            <li key={name} className="flex gap-4 py-3">
              <span className={`${en ? "w-24" : ja ? "w-20" : "w-16"} shrink-0 text-sm font-mono ${MARK[v.level].cls}`}>
                {MARK[v.level].sym} {ja ? MARK[v.level].wordJa : en ? MARK[v.level].wordEn : MARK[v.level].word}
              </span>
              <span className={`text-[11px] text-(--muted) font-mono ${en ? "w-16" : ja ? "w-14" : "w-10"} shrink-0 pt-0.5`}>{name}</span>
              <span className="text-sm font-light text-(--text) leading-relaxed">{v.text}</span>
            </li>
          ))}
        </ul>
          </>
        )}
      </div>

      <section aria-labelledby="plug-ref" className="space-y-3">
        <h2 id="plug-ref" className="text-[11px] text-(--muted) font-mono tracking-wide">
          {ja ? "各地の電圧とコンセント" : en ? "Voltage and sockets by place" : "各地一覽"}
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm font-light border-collapse">
            <thead>
              <tr className="text-left text-[11px] text-(--muted) font-mono">
                <th scope="col" className="py-2 pr-4 font-normal">{ja ? "場所" : en ? "Place" : "地方"}</th>
                <th scope="col" className="py-2 pr-4 font-normal">{ja ? "電圧" : en ? "Voltage" : "電壓"}</th>
                <th scope="col" className="py-2 pr-4 font-normal">{ja ? "周波数" : en ? "Frequency" : "頻率"}</th>
                <th scope="col" className="py-2 font-normal">{ja ? "コンセント" : en ? "Sockets" : "插座"}</th>
              </tr>
            </thead>
            <tbody>
              {DESTINATIONS.map((d) => (
                <tr key={d.id} className="border-t border-(--border)">
                  <th scope="row" className="py-2 pr-4 font-light text-left">{destShort(d, locale)}</th>
                  <td className="py-2 pr-4 font-mono">{d.volts}V</td>
                  <td className="py-2 pr-4 font-mono">{d.hz.join(en || ja ? "/" : "／")}Hz</td>
                  <td className="py-2 font-mono">{d.sockets.join(en ? ", " : ja ? "・" : "、")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      {/* 手機上 4 個選單一欄排，改第一個時結果在最後一個選單下面、畫面外：選單在畫面內、結果不在時底部浮一行。
          條上只寫「✕ 不行 · 插頭不行」這種短字，不重複結論句（A-12：畫面上同一時間只有一個結論句，e2e tools-ext-2026-12 會數） */}
      <AnswerBar
        name="plug"
        targetId="plug-custom-result"
        watchId="plug-custom-inputs"
        armed={mode === "custom"}
        tone="text"
        valueClass={MARK[overall].cls}
        label={ja ? `あなたの機器 · ${destShort(dest, locale)}` : en ? `Your appliance · ${destShort(dest, locale)}` : `你的電器 · ${destShort(dest, locale)}`}
        value={`${MARK[overall].sym} ${word(overall)}`}
        sub={barSub}
        spoken={`${destShort(dest, locale)}${ja ? "：" : en ? ": " : "："}${word(overall)}${ja ? "。" : en ? ". " : "，"}${barSub}`}
        go={ja ? "結果を見る" : en ? "See result" : "看結果"}
      />
    </div>
  );
}
