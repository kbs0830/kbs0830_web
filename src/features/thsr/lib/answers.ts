import type { CrossEvent } from "./crossing";
import { fmtMin, type Train, type Wait } from "./overtaking";
import type { SeatRow } from "./seats";
import { DAYS_EN, DAYS_ZH, DIR_LABEL, STATIONS } from "./timetable";

// 高鐵四個分頁的「結論句」（2026-12-03，parts/18.md §10.1-1）：結果區最上面那句白話答案，全部從資料用模板組（不寫死），
// 0 筆、錯誤、查不到也各有一句。純函式，單元測試在 answers.test.ts。英文句子不能有漢字（e2e/i18n）。

const st = (i: number, en: boolean) => (en ? STATIONS[i].en : STATIONS[i].zh);
const list = (xs: string[], en: boolean) => (en ? (xs.length <= 2 ? xs.join(" and ") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`) : xs.join("、"));
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;
const route = (t: Train, en: boolean) => `${st(t.stops[0][0], en)} ${fmtMin(t.stops[0][1])} → ${st(t.stops.at(-1)![0], en)} ${fmtMin(t.stops.at(-1)![1])}`;

/** 剩餘座位 */
export function seatsAnswer(en: boolean, from: number, to: number, state: "same" | "error" | "ok", rows: readonly SeatRow[] = []): string {
  if (state === "same") return en ? "Departure and arrival are the same station. Pick another one." : "起站和訖站是同一站，換一站再查。";
  if (state === "error") return en ? "Seat data from TDX is not available right now. Try again in a moment." : "現在抓不到 TDX 的座位資料，等一下再按重試。";
  const leg = en ? `${st(from, en)} → ${st(to, en)}` : `${st(from, en)} → ${st(to, en)}`;
  if (rows.length === 0) return en ? `TDX reports no train open for booking on ${leg} right now.` : `${leg} 目前官方沒有回報開放訂位的班次。`;
  const byTime = rows.toSorted((a, b) => a.dep.localeCompare(b.dep));
  const std = byTime.find((r) => r.std === "O") ?? byTime.find((r) => r.std === "L");
  if (!std) {
    const biz = byTime.filter((r) => r.biz !== "X").length;
    return en
      ? `${leg}: ${plural(rows.length, "train")} reported and standard cars are full on all of them${biz ? `; business class still has seats on ${biz}` : ""}.`
      : `${leg} 官方回報 ${rows.length} 班，標準車廂全部沒位了${biz ? `；商務車廂還有 ${biz} 班有位` : ""}。`;
  }
  const limited = std.std === "L";
  return en
    ? `${leg}: ${plural(rows.length, "train")} reported. The earliest with standard seats${limited ? " (limited)" : ""} is train ${std.no} at ${std.dep}.`
    : `${leg} 官方回報 ${rows.length} 班，標準車廂${limited ? "還剩少量座位" : "還有座位"}的最早一班是 ${std.dep} 的 ${std.no} 次。`;
}

/** 待避 */
export function overtakingAnswer(en: boolean, t: Train, waits: readonly Wait[]): string {
  const head = en ? `Train ${t.no} (${route(t, en)})` : `${t.no} 次（${route(t, en)}）`;
  if (waits.length === 0) return en ? `${head} is not passed by any train in the timetable: it never waits for a faster one.` : `${head}照表定沒有被任何班次超過，一路不用停下來等快車。`;
  const n = waits.reduce((a, w) => a + w.passedBy.length, 0);
  const places = list(waits.map((w) => st(w.station, en)), en);
  const extra = Math.max(...waits.map((w) => w.extraMin));
  return en
    ? `${head} waits at ${places} and lets ${plural(n, "faster train")} go ahead${extra > 0 ? `, taking up to about ${extra} min longer than the fastest train there` : ""}.`
    : `${head}在${places}停下來讓 ${n} 班快車先走${extra > 0 ? `，最多比最快的班次多花約 ${extra} 分` : ""}。`;
}

/** 交會：train 不存在（undefined）、不行駛、0 筆都有句子 */
export function crossingAnswer(en: boolean, input: string, t: Train | undefined, day: number, runs: boolean, events: readonly CrossEvent[], suggest: number[] = []): { text: string; tone: "normal" | "empty" } {
  const tryNo = suggest.length ? (en ? ` Try ${list(suggest.map(String), en).replace(" and ", " or ")}.` : `試試 ${suggest.join(" 或 ")}。`) : "";
  if (input === "") return { text: en ? "Enter the train number on your ticket, for example 803." : "輸入車票上的車次，例如 803。", tone: "empty" };
  if (!t) return { text: en ? `Train ${input} is not in the timetable.${tryNo}` : `時刻表裡沒有 ${input} 次。${tryNo}`, tone: "empty" };
  if (!runs) return { text: en ? `Train ${t.no} does not run on ${DAYS_EN[day]}.${tryNo}` : `${t.no} 次星期${DAYS_ZH[day]}沒有開。${tryNo}`, tone: "empty" };
  if (events.length === 0) return { text: en ? `Train ${t.no} meets no other train on the way.` : `${t.no} 次沿途沒有跟其他班次交會或超車。`, tone: "normal" };
  const cross = events.filter((e) => e.kind === "cross").toSorted((a, b) => a.time - b.time);
  const passed = events.filter((e) => e.kind === "passedBy").length;
  const passes = events.filter((e) => e.kind === "passes").length;
  const firstC = cross[0];
  const where = (e: CrossEvent) =>
    e.station !== undefined ? (en ? `at ${st(e.station, en)}` : `在${st(e.station, en)}站`) : e.between ? (en ? `between ${st(e.between[0], en)} and ${st(e.between[1], en)}` : `在${st(e.between[0], en)}～${st(e.between[1], en)}之間`) : "";
  const extras = en
    ? [passed ? `is passed ${plural(passed, "time")}` : "", passes ? `passes ${plural(passes, "train")}` : ""].filter(Boolean).join(" and ")
    : [passed ? `被超車 ${passed} 次` : "", passes ? `超車 ${passes} 次` : ""].filter(Boolean).join("、");
  if (!firstC) return { text: en ? `Train ${t.no} crosses no oncoming train; it ${extras}.` : `${t.no} 次沿途沒有對向交會，${extras}。`, tone: "normal" };
  return {
    text: en
      ? `Train ${t.no} crosses ${plural(cross.length, "oncoming train")}${extras ? ` and ${extras}` : ""}. The first is train ${firstC.other.no} at about ${fmtMin(Math.round(firstC.time))}, ${where(firstC)}.`
      : `${t.no} 次沿途會跟 ${cross.length} 班對向車交會${extras ? `、${extras}` : ""}；第一班是約 ${fmtMin(Math.round(firstC.time))} ${where(firstC)}的 ${firstC.other.no} 次。`,
    tone: "normal",
  };
}

/** 車次編號 */
export function numberAnswer(en: boolean, t: Train): string {
  const dir = DIR_LABEL[t.dir];
  const all = t.stops.length === 12;
  return en
    ? `Train ${t.no} is ${dir.en.toLowerCase()} (${t.no % 2 ? "odd" : "even"} number) and stops at ${t.stops.length} of 12 stations${all ? ", every station" : ""}: ${route(t, en)}.`
    : `${t.no} 次是${dir.zh}（${t.no % 2 ? "單數" : "雙數"}）、12 站停 ${t.stops.length} 站${all ? "的各站停車" : ""}的班次：${route(t, en)}。`;
}
