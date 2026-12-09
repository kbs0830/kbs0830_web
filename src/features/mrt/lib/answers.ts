import { formatCode, lineLength, lineOf, lookup, ordinalOf, SYSTEMS, type KrtcStation, type Station } from "./data";
import { CROSS_PLATFORM, transferKind, type CrossPlatformStation, type CrossPlatformStop, type PlatformType, type TrtcTransfer } from "./platforms";

// 捷運三個分頁的「結論句」（2026-12-03，parts/18.md §10.1-1）：結果區最上面那句白話答案，從資料用模板組，不寫死。
// 純函式，單元測試在 answers.test.ts。英文句子不能有漢字（e2e/i18n）。

const list = (xs: string[], en: boolean) => (en ? (xs.length <= 2 ? xs.join(" and ") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`) : xs.join("、"));
const nameOf = (s: { zh: string; en: string }, en: boolean) => (en ? s.en : s.zh);

/** 月台形狀（畫圖用）：island 島式、side 側式、side-stacked 側疊式（兩層各一座側式）、island-stacked 島式疊式（兩層各一座島式） */
export type PlatformKind = "island" | "side" | "side-stacked" | "island-stacked";

/** 高捷官網的月台欄位 → 形狀（兩條線的轉乘站「島式月台 / 側式月台」＝依序對應各線） */
export function krtcKinds(platform: string): PlatformKind[] {
  return platform.split("/").map((p) => {
    const t = p.trim();
    return t.includes("疊") ? "side-stacked" : t.includes("島") ? "island" : "side";
  });
}

export const KIND_LABEL: Record<PlatformKind, { zh: string; en: string }> = {
  island: { zh: "島式月台", en: "island platform" },
  side: { zh: "側式月台", en: "side platforms" },
  "side-stacked": { zh: "側疊式月台", en: "stacked side platforms" },
  "island-stacked": { zh: "島式疊式月台", en: "stacked island platforms" },
};
const kindText = (k: PlatformKind, en: boolean) => (en ? KIND_LABEL[k].en : KIND_LABEL[k].zh);
const trtcKind = (t: PlatformType): PlatformKind => (t === "island-stacked" ? "island-stacked" : t);

export const structEn = (s: string) => s.replace("地下車站", "underground station").replace("高架車站", "elevated station").replace("平面車站", "at-grade station").replace("地面車站", "at-grade station");

/** 這座北捷車站是不是 4 座同月台平行轉乘站之一 */
export const crossStationOf = (st: Station): CrossPlatformStation | undefined => (st.system === "trtc" ? CROSS_PLATFORM.find((c) => c.zh === st.zh) : undefined);

/** 站號查詢：一句話講「這個站號是哪一站、第幾站、能轉乘哪裡」＋一行條件 */
export function codeAnswer(en: boolean, st: Station, code: string): { text: string; sub: string } {
  const sys = SYSTEMS[st.system];
  const line = lineOf(st.system, code);
  const ord = ordinalOf(st, code);
  const total = lineLength(st.system, code);
  const c = formatCode(st.system, code);
  const others = st.codes.filter((x) => x !== code);
  const otherLines = others.map((x) => `${formatCode(st.system, x)} ${nameOf(lineOf(st.system, x) ?? { zh: "", en: "" }, en)}`);
  const cross = crossStationOf(st);
  const where = ord && total ? (en ? `, station ${ord} of ${total}` : `，第 ${ord} 站（全線 ${total} 站）`) : en ? ", on a branch" : "，在支線上";
  const change = others.length
    ? en
      ? ` You can change here to ${list(otherLines, en)}${cross ? ", and it is a same-platform interchange" : ""}.`
      : `這站也能轉乘 ${list(otherLines, en)}${cross ? "，而且是同月台轉乘" : ""}。`
    : en
      ? " No other line stops here."
      : "這站沒有轉乘其他線。";
  const text = en
    ? `${c} is ${st.en} on the ${nameOf(sys, en)} ${line?.en ?? ""}${where}.${change}`
    : `${c} 是${sys.zh}${line?.zh ?? ""}的「${st.zh}」${where}。${change}`;
  // 同一個站號另一個城市也有（R10、O5…）
  const twin = lookup(c).find((h) => h.station.system !== st.system);
  const note = twin ? (en ? ` ${c} is also ${twin.station.en} in ${SYSTEMS[twin.station.system].en}.` : `${c} 在${SYSTEMS[twin.station.system].zh}是「${twin.station.zh}」。`) : "";
  const sub = `${nameOf(sys, en)}${note ? (en ? " · " : "・") + note.trim() : ""}`;
  return { text, sub };
}

/** 北捷轉乘站的月台句子片段：「文湖線是側式月台、板南線是島式月台」 */
function trtcPart(t: TrtcTransfer, en: boolean): string {
  const lineName = (prefix: string) => {
    const code = t.codes.find((c) => lineOf("trtc", c)?.prefix === prefix) ?? t.codes[0];
    return nameOf(lineOf("trtc", code) ?? { zh: prefix, en: prefix }, en);
  };
  const known = t.lines.filter((l) => l.type);
  if (known.length === 0) return "";
  const kinds = new Set(known.map((l) => l.type));
  if (known.length === t.lines.length && kinds.size === 1) {
    const k = trtcKind(known[0].type!);
    return en ? `both lines use ${kindText(k, en)}` : `兩條線都是${kindText(k, en)}`;
  }
  return list(
    t.lines.map((l) => (l.type ? (en ? `the ${lineName(l.prefix)} has ${kindText(trtcKind(l.type), en)}` : `${lineName(l.prefix)}是${kindText(trtcKind(l.type), en)}`) : en ? `the ${lineName(l.prefix)} is not confirmed here` : `${lineName(l.prefix)}沒有查到可靠資料`)),
    en,
  );
}

/** 月台介紹：北捷轉乘站 */
export function trtcPlatformAnswer(en: boolean, t: TrtcTransfer): string {
  const name = en ? t.en : t.zh;
  const part = trtcPart(t, en);
  if (!part) return en ? `${name}: no reliable platform data was found, so follow the signs in the station.` : `${name}：這裡沒有查到可靠的月台資料，請看站內指標。`;
  const stacked = t.lines.every((l) => l.type === "island-stacked");
  const tail = stacked ? (en ? " You change lines across the same platform." : "，換線可以走到同一座月台的對面。") : "";
  return en ? `${name}: ${part}.${tail}` : `${name}：${part}${stacked ? tail : "。"}`;
}

/** 月台介紹：高捷（含輕軌） */
export function krtcPlatformAnswer(en: boolean, s: KrtcStation): string {
  const kinds = krtcKinds(s.platform);
  const name = nameOf(s, en);
  const struct = en ? structEn(s.struct) : s.struct;
  if (kinds.length === 1) return en ? `${name}: ${kindText(kinds[0], en)}, ${struct}.` : `${name}：${kindText(kinds[0], en)}，${struct}。`;
  const parts = s.codes.map((c, i) => {
    const ln = lineOf(s.system, c);
    const k = kinds[i] ?? kinds[0];
    return en ? `the ${ln?.en ?? c} has ${kindText(k, en)}` : `${ln?.zh ?? c}是${kindText(k, en)}`;
  });
  return en ? `${name}: ${list(parts, en)}; ${struct}.` : `${name}：${list(parts, en)}；${struct}。`;
}

const floorOf = (s: CrossPlatformStop, en: boolean) => (en ? s.floorEn : s.floorZh);
const dirOf = (s: CrossPlatformStop, en: boolean) => (en ? s.toEn : s.toZh);

/** 平行轉乘：你搭 from，轉另一條線的兩個方向各要不要換月台 */
export function crossAnswer(en: boolean, st: CrossPlatformStation, from: CrossPlatformStop, lineName: (line: string) => string): string {
  const name = en ? st.en : st.zh;
  const targets = st.stops.filter((s) => s.line !== from.line);
  const parts = targets.map((t) => {
    const k = transferKind(from, t);
    if (en) return k === "same" ? `to ${lineName(t.line)} toward ${dirOf(t, en)} it is the same platform: just cross to the other side` : `to ${lineName(t.line)} toward ${dirOf(t, en)} you change level: go ${k} to ${floorOf(t, en)}`;
    return k === "same" ? `轉${lineName(t.line)}往${dirOf(t, en)}是同月台，走到月台對面就好` : `轉${lineName(t.line)}往${dirOf(t, en)}要換層，${k === "up" ? "往上" : "往下"}到${floorOf(t, en)}`;
  });
  return en ? `At ${name} on the ${lineName(from.line)} toward ${dirOf(from, en)}: ${parts.join("; ")}.` : `在${name}搭${lineName(from.line)}往${dirOf(from, en)}：${parts.join("；")}。`;
}

/** 平行轉乘：不是同月台的轉乘站 */
export function otherTransferAnswer(en: boolean, name: string, cross: boolean): string {
  if (cross) return en ? `${name} is not a same-platform interchange: the two lines cross one above the other, so you go up or down between platforms without leaving the fare gates.` : `${name}不是同月台轉乘：兩條線上下交疊，要在月台之間上下樓，不用出站。`;
  return en ? `${name} is not a same-platform interchange: you change platforms by stairs, escalators or a passage.` : `${name}不是同月台轉乘：要換月台，走樓梯、電扶梯或通道。`;
}
