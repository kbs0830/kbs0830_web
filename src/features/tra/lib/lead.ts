import type { AnswerEvent, CrossingAnswer, Name } from "./crossing-answer";
import type { BoardRow, RunningTrain } from "./live-answer";
import type { LiveTrainResp } from "./live-types";
import type { TrainReading } from "./train-numbers";
import { normalizeQuery, type TraStation } from "./station-codes";

// 台鐵四個分頁的「結論句」（2026-12-03，parts/18.md §10.1-1）：結果區最上面那句白話答案，全部從資料用模板組（不寫死）。
// 沒有資料、查不到、沒有即時資料也各有一句。純函式，單元測試在 lead.test.ts。英文句子不能有漢字（e2e/i18n）——站名一律用 Name.en。

export type Tone = "normal" | "empty" | "error";
export interface Lead {
  text: string;
  tone: Tone;
}

/** 分鐘（0 點起，可超過 1440）→ "07:32" */
export const hhmm = (min: number) => {
  const r = Math.round(min);
  return `${String(Math.floor(r / 60) % 24).padStart(2, "0")}:${String(((r % 60) + 60) % 60).padStart(2, "0")}`;
};
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

// ── 狀態：準點、小誤點、大誤點、沒有即時資料 ─────────────────────────────────────────────────
export type DelayTone = "ok" | "limited" | "bad" | "none";
/** 0 分＝準點；1～5 分＝小誤點；超過 5 分＝大誤點；undefined＝沒有即時資料（表定）。分界跟 parts/18.md §10.4 一樣 */
export const delayTone = (d: number | undefined): DelayTone => (d === undefined ? "none" : d === 0 ? "ok" : d <= 5 ? "limited" : "bad");
export const delayLabel = (d: number | undefined, en: boolean) => (d === undefined ? (en ? "Scheduled" : "表定") : d === 0 ? (en ? "On time" : "準點") : en ? `${d} min late` : `晚 ${d} 分`);

/** 誤點分布的四格（全線概況的圖）：準點、1～5、6～15、16 以上 */
export const DELAY_BUCKETS = [
  { key: "ok", min: 0, max: 0, zh: "準點", en: "On time" },
  { key: "small", min: 1, max: 5, zh: "晚 1～5 分", en: "1–5 min late" },
  { key: "mid", min: 6, max: 15, zh: "晚 6～15 分", en: "6–15 min late" },
  { key: "big", min: 16, max: Infinity, zh: "晚 16 分以上", en: "16+ min late" },
] as const;
export type BucketKey = (typeof DELAY_BUCKETS)[number]["key"];
export const bucketOf = (d: number): BucketKey => DELAY_BUCKETS.find((b) => d >= b.min && d <= b.max)!.key;
export const bucketCounts = (trains: readonly { delay: number }[]) => {
  const out: Record<BucketKey, number> = { ok: 0, small: 0, mid: 0, big: 0 };
  for (const t of trains) out[bucketOf(t.delay)]++;
  return out;
};

const STATUS = {
  zh: ["正進入", "停在", "已離開"],
  en: ["is entering", "is at", "has left"],
} as const;
export const statusText = (s: 0 | 1 | 2, at: Name, en: boolean) => (en ? `${STATUS.en[s]} ${at.en}` : `${STATUS.zh[s]}${at.zh}站`);

// ── 即時誤點 ─────────────────────────────────────────────────────────────────────────────
/** 全線概況：幾班在跑、幾班誤點、最晚的是哪一班 */
export function liveListLead(en: boolean, trains: readonly RunningTrain[], live: boolean): Lead {
  if (!live) return { tone: "empty", text: en ? "TDX live data is not available right now (or is older than 10 minutes), so there is no delay list. Try again in a moment." : "TDX 的即時資料現在抓不到（或超過 10 分鐘沒更新），所以沒有誤點清單。等一下再試。" };
  if (trains.length === 0) return { tone: "empty", text: en ? "No trains are on the live board right now (late at night, or the data has not arrived yet)." : "即時看板上現在沒有列車（深夜，或資料還沒進來）。" };
  const late = trains.filter((t) => t.delay > 0);
  const worst = trains.reduce((a, b) => (b.delay > a.delay ? b : a));
  if (late.length === 0) return { tone: "normal", text: en ? `${plural(trains.length, "train")} running on the network right now, all on time.` : `現在全線有 ${trains.length} 班車在跑，全部準點。` };
  const big = trains.filter((t) => t.delay > 5).length;
  return {
    tone: "normal",
    text: en
      ? `${plural(trains.length, "train")} running on the network right now and ${late.length} ${late.length === 1 ? "is" : "are"} late${big ? ` (${big} by more than 5 min)` : ""}. The latest is train ${worst.no}, ${worst.clsName.en} to ${worst.dest.en}, ${worst.delay} min late.`
      : `現在全線有 ${trains.length} 班車在跑，${late.length} 班誤點${big ? `（${big} 班晚超過 5 分）` : ""}；最晚的是 ${worst.no} 次${worst.clsName.zh}（往${worst.dest.zh}），晚 ${worst.delay} 分。`,
  };
}

/** 一班車：現在在哪、晚幾分、下一站幾點到 */
export function liveTrainLead(en: boolean, r: LiveTrainResp): Lead {
  const t = r.train;
  const head = en ? `Train ${t.no} (${t.clsName.en})` : `${t.no} 次${t.clsName.zh}`;
  if (!r.running) {
    return {
      tone: "empty",
      text: en
        ? `${head}, ${t.origin.en} to ${t.dest.en}, is not on the live board right now: it may not have left yet, may have finished its run, or may not run today. The scheduled times are below.`
        : `${head}（${t.origin.zh} → ${t.dest.zh}）現在不在即時看板上：可能還沒發車、已到終點，或今天沒開。下面是表定時刻。`,
    };
  }
  const run = r.running;
  const delay = run.delay === 0 ? (en ? "on time" : "準點") : en ? `${run.delay} min late` : `晚 ${run.delay} 分`;
  const next = run.next ? (en ? `; next stop ${run.next.name.en}, due about ${hhmm(run.next.eta)}` : `；下一站${run.next.name.zh}預計 ${hhmm(run.next.eta)} 到`) : en ? "; it has reached its last stop" : "；已到終點";
  return { tone: "normal", text: en ? `${head} ${statusText(run.status, run.at, true)}, ${delay}${next}.` : `${head}${statusText(run.status, run.at, false)}，${delay}${next}。` };
}

/** 一個車站：接下來 90 分鐘的車 */
export function liveStationLead(en: boolean, station: Name, rows: readonly BoardRow[], live: boolean): Lead {
  const st = en ? station.en : `${station.zh}站`;
  if (rows.length === 0) return { tone: "empty", text: en ? `No trains are due at ${st} in the next 90 minutes.` : `${st}接下來 90 分鐘沒有列車停靠。` };
  const first = rows[0];
  const late = rows.filter((r) => (r.delay ?? 0) > 0).length;
  const delay = first.delay && first.delay > 0 ? (en ? `, ${first.delay} min late` : `，晚 ${first.delay} 分`) : "";
  const tail = first.terminal ? (en ? " (it ends here)" : "（終點，只下車）") : en ? ` to ${first.dest.en}` : `往${first.dest.zh}`;
  const sched = live ? "" : en ? " Live data is unavailable, so these are scheduled times." : "即時資料抓不到，這些是表定時間。";
  return {
    tone: "normal",
    text: en
      ? `${plural(rows.length, "train")} due at ${st} in the next 90 minutes${late ? `, ${late} of them late` : ""}. The next is train ${first.no} (${first.clsName.en}${tail}) at ${hhmm(first.est)}${delay}.${sched}`
      : `${st}接下來 90 分鐘有 ${rows.length} 班車停靠${late ? `，其中 ${late} 班晚點` : ""}；最近一班是 ${hhmm(first.est)} 的 ${first.no} 次${first.clsName.zh}${tail}${delay}。${sched}`,
  };
}

// ── 交會 ─────────────────────────────────────────────────────────────────────────────────
const whereOf = (e: AnswerEvent, en: boolean) => {
  if (e.at) return en ? `at ${e.at.en}` : `在${e.at.zh}站`;
  const [a, b] = e.between!;
  return en ? `between ${a.en} and ${b.en}` : `在${a.zh}～${b.zh}之間`;
};
export const eventCounts = (events: readonly AnswerEvent[]) => ({
  cross: events.filter((e) => e.kind === "cross").length,
  overtaken: events.filter((e) => e.kind === "overtaken").length,
  overtakes: events.filter((e) => e.kind === "overtakes").length,
});

export function crossingLead(en: boolean, a: CrossingAnswer): Lead {
  const t = a.train;
  const head = en ? `Train ${t.no}` : `${t.no} 次`;
  if (a.events.length === 0) return { tone: "normal", text: en ? `${head} does not cross or get passed by any other train on its run.` : `${head}沿途沒有跟其他列車交會或超車。` };
  const c = eventCounts(a.events);
  const first = a.events.find((e) => e.kind === "cross") ?? a.events[0];
  const parts = en
    ? [c.cross ? `crosses ${plural(c.cross, "oncoming train")}` : "", c.overtaken ? `is passed ${plural(c.overtaken, "time")} (waiting for a faster train)` : "", c.overtakes ? `passes ${plural(c.overtakes, "train")}` : ""]
    : [c.cross ? `會跟 ${c.cross} 班對向車交會` : "", c.overtaken ? `被超車（待避）${c.overtaken} 次` : "", c.overtakes ? `超過 ${c.overtakes} 班車` : ""];
  const list = parts.filter(Boolean);
  const firstText = en
    ? `The first ${first.kind === "cross" ? "crossing" : "event"} is train ${first.other.no} (${first.other.clsName.en}) at about ${hhmm(first.time)}, ${whereOf(first, true)}.`
    : `第一個是約 ${hhmm(first.time)} ${whereOf(first, false)}的 ${first.other.no} 次${first.other.clsName.zh}。`;
  const body = en ? `${head} ${list.join(", ").replace(/, ([^,]*)$/, " and $1")}.` : `${head}沿途${list.join("、")}。`;
  return { tone: "normal", text: `${body}${en ? " " : ""}${firstText}` };
}

export const CROSSING_ERROR: Record<string, { zh: string; en: string }> = {
  "bad-train": { zh: "車次要 1～4 位數字。", en: "A train number is 1 to 4 digits." },
  "bad-date": { zh: "日期格式不對。", en: "That date is not valid." },
  "no-train": { zh: "這一天的時刻表裡沒有這班車（沒開、車次打錯，或當天沒有這個車次）。", en: "That train is not in the timetable for this date (not running, a typo, or a different number that day)." },
  unavailable: { zh: "這天的班表抓不到：可能超過台鐵公布的 60 天範圍，或台鐵開放資料暫時連不上。換一天或稍後再試。", en: "The timetable for that date could not be loaded: it may be beyond the 60 days TRA publishes, or TRA's open-data server is down. Try another date or later." },
  network: { zh: "連不上伺服器，稍後再試。", en: "Could not reach the server. Try again shortly." },
};
export const crossingErrorLead = (en: boolean, code: string): Lead => {
  const e = CROSSING_ERROR[code] ?? CROSSING_ERROR.network;
  return { tone: code === "no-train" || code === "bad-train" ? "empty" : "error", text: en ? e.en : e.zh };
};

// ── 車次解讀 ─────────────────────────────────────────────────────────────────────────────
export function numberLead(en: boolean, r: TrainReading | { error: "empty" | "format" | "range" }): Lead {
  if ("error" in r) {
    const m = { empty: ["輸入 1～4 位數的車次，例如 111。", "Type a train number of 1 to 4 digits, for example 111."], format: ["只能輸入 1～4 位的數字。", "Only digits, 1 to 4 of them."], range: ["車次從 1 開始。", "Train numbers start at 1."] }[r.error];
    return { tone: "empty", text: en ? m[1] : m[0] };
  }
  const dir = en ? r.direction.en : r.direction.zh;
  if (r.cls === "unknown") return { tone: "empty", text: en ? `Train ${r.number}: ${r.title}. The numbering plan cannot tell what it is; check the TRA timetable.` : `${r.number} 次：${r.title}。編號原則看不出是什麼車，請查台鐵時刻表。` };
  const scope = r.scope ? (en ? `: ${r.scope}` : `：${r.scope}`) : "";
  return { tone: "normal", text: en ? `Train ${r.number} is ${/^[AEIOU]/i.test(r.title) ? "an" : "a"} ${r.title} (${dir})${scope}.` : `${r.number} 次是${r.title}（${dir}）${scope}。` };
}

// ── 注音略號 ─────────────────────────────────────────────────────────────────────────────
/** 結論句的片段：字串照印、{zh} 是站名或注音（英文頁要包 lang="zh-Hant"，所以分開傳） */
export type Seg = string | { zh: string };
export interface SegLead {
  segs: Seg[];
  tone: Tone;
}
export const flatten = (segs: readonly Seg[]) => segs.map((s) => (typeof s === "string" ? s : s.zh)).join("");

export function codeLead(en: boolean, query: string, hits: readonly TraStation[], byCode: boolean): SegLead {
  if (query === "") return { tone: "empty", segs: [en ? "Type a station name in Chinese, or a Bopomofo code." : "輸入站名或注音略號。"] };
  if (hits.length === 0) return { tone: "empty", segs: [en ? "No match. Try a shorter name, or a Bopomofo code." : byCode ? "沒有這個略號。注音請用標準符號，「ㄧ」可以打「丨」。" : "沒有這個站名。試試少打幾個字。"] };
  if (byCode) {
    const exact = hits.filter((h) => h.code === normalizeQuery(query));
    const names = [...new Set((exact.length > 0 ? exact : hits).map((h) => h.name))].slice(0, 4);
    const segs: Seg[] = [];
    names.forEach((n, i) => segs.push(...(i ? [en ? ", " : "、"] : []), { zh: n }));
    return { tone: "normal", segs: [en ? "The code " : "略號 ", { zh: query }, en ? (names.length > 1 ? " matches the stations " : " is the code of ") : names.length > 1 ? " 對應的站有 " : " 是 ", ...segs, en ? "." : names.length > 1 ? "。" : " 的注音略號。"] };
  }
  const h = hits[0];
  if (h.code === null) return { tone: "normal", segs: [{ zh: h.name }, en ? " station has no Bopomofo code in the source table." : "站在來源表上沒有注音略號。"] };
  return { tone: "normal", segs: en ? ["The Bopomofo code of ", { zh: h.name }, " station is ", { zh: h.code }, "."] : [{ zh: h.name }, "站的注音略號是 ", { zh: h.code }, "。"] };
}
