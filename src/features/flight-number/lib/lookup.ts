import type { Flight } from "@/features/airports/lib/airport-board";
import { placeEn } from "@/features/airports/lib/airport-en";
import type { DelayStore } from "@/features/airports/lib/airport-delays";
import { boardKeys, flightHistory, type FlightHistory } from "@/features/flight-number/lib/history";
import { flightKey, parseFlightNumber, type ParsedFlight } from "@/features/flight-number/lib/normalize";
import { findScheduled, routeSiblings, scheduledToday, suggestSimilar, type Hit, type Leg, type Suggestion } from "@/features/flight-number/lib/schedule";
import { zoneToday } from "@/features/flight-number/lib/times";

// 班號查詢的核心（2026-12-10）：把訪客輸入的字、今天的看板、小港看板歷史、雷達索引合成一個結果。
// 這支是純函式（沒有讀檔、沒有 Date.now）：資料與「現在」都由 load.ts 傳進來，單元測試可以直接餵。
// 資料來源（全部是站上本來就有的，沒有新增任何外部請求）：
//   - 表定：public/air-schedule/tw-jp.json（交通部 TDX 台日直飛班表，每週更新）→ schedule.ts
//   - 今天的即時狀態：小港、福岡兩座機場的看板（features/airports/lib/airport-board.ts，3 分鐘快取）
//   - 近 28 天在小港看板的準點／延誤：data/airport-delays.json（2026-11-25 起）→ history.ts
//   - 自家雷達：只用「某天有沒有收到這個班號」的日期索引（scripts/lib/radar-callsigns.js），不含時間、位置

export type BoardRow = { board: "KHH" | "FUK"; flight: Flight };
export type BoardAvail = "ok" | "down" | "skip";
export type RadarSeen = { days: number; hits: number; last: string | null };
export type BoardSuggestion = { key: string; airline: string; place: string; dir: "dep" | "arr" };

export type Found = {
  kind: "found";
  input: string;
  /** 訪客查的班號（正規化後） */
  parsed: ParsedFlight;
  /** 表定班次（台日直飛）；沒有＝這班只在小港看板上出現過 */
  hits: Hit[];
  /** 對應 hits：今天（起飛機場的當地日期）有沒有排班 */
  today: ReturnType<typeof scheduledToday>[];
  /** 台灣現在的日期與星期（0＝週一） */
  twToday: { date: string; weekday: number };
  boards: { khh: BoardAvail; fuk: BoardAvail };
  /** 今天在看板上對到的列 */
  rows: BoardRow[];
  history: FlightHistory | null;
  /** 看板上的中文航點名 → 英文（歷史裡只存了中文名；今天的看板有對到才有，英文頁用） */
  placeEn: Record<string, string>;
  radar: RadarSeen | null;
  /** 同一條航線的其他班號（第一個營運班次那條） */
  siblings: { from: string; to: string; legs: Leg[] } | null;
};

export type Lookup =
  | { kind: "empty" }
  | { kind: "invalid"; input: string }
  | { kind: "notfound"; input: string; parsed: ParsedFlight; suggestions: Suggestion[]; boardSuggestions: BoardSuggestion[]; airlineKnown: boolean }
  | Found;

export type LookupContext = {
  now: number;
  khh: Flight[] | null;
  fuk: Flight[] | null;
  delays: DelayStore | null;
  /** 雷達索引：這班哪幾天收到過；沒有索引或不相關回 null */
  radar: (key: string) => RadarSeen | null;
};

const touches = (leg: Leg, airport: string) => leg.from === airport || leg.to === airport;

/** 看板的一列是不是這班：班號（含看板列出的共掛班號）對得上，而且（有表定時）方向與對方機場跟表定的航線一致 */
function matchesBoard(f: Flight, board: "KHH" | "FUK", keys: ReadonlySet<string>, hits: Hit[]): boolean {
  if (!keys.has(flightKey(f.code)) && !f.codeshares.some((c) => keys.has(flightKey(c)))) return false;
  const legs = hits.map((h) => h.leg).filter((l) => touches(l, board));
  if (hits.length === 0 || legs.length === 0) return hits.length === 0; // 沒有表定：只看班號；有表定但這個機場不在航線上：不採用
  return legs.some((l) => (f.dir === "dep" ? l.from === board && l.to === f.placeCode : l.to === board && l.from === f.placeCode));
}

export function buildLookup(input: string, ctx: LookupContext): Lookup {
  const text = input.trim();
  if (!text) return { kind: "empty" };
  const parsed = parseFlightNumber(text);
  if (!parsed) return { kind: "invalid", input: text };

  const hits = findScheduled(parsed.key);
  // 搜尋鍵：查的班號＋表定裡的營運班號（共掛班號查進來，看板上掛的是營運班號）＋共掛班號
  const keys = new Set<string>([parsed.key, ...hits.flatMap((h) => [h.leg.key, ...h.leg.codeshares.map(flightKey)])]);
  const needKhh = hits.length === 0 || hits.some((h) => touches(h.leg, "KHH"));
  const needFuk = hits.length === 0 || hits.some((h) => touches(h.leg, "FUK"));
  const rows: BoardRow[] = [
    ...(needKhh ? (ctx.khh ?? []).filter((f) => matchesBoard(f, "KHH", keys, hits)).map((flight) => ({ board: "KHH" as const, flight })) : []),
    ...(needFuk ? (ctx.fuk ?? []).filter((f) => matchesBoard(f, "FUK", keys, hits)).map((flight) => ({ board: "FUK" as const, flight })) : []),
  ];
  const twToday = zoneToday(ctx.now, "Asia/Taipei");
  const history = flightHistory(ctx.delays, keys, twToday.date);

  if (hits.length === 0 && rows.length === 0 && !history) {
    const bk = boardKeys(ctx.delays);
    const boardSuggestions = [...bk]
      .filter(([k]) => k.startsWith(parsed.airline) && /^\d/.test(k.slice(2)) && k !== parsed.key)
      .map(([k, v]) => ({ n: Math.abs(Number(k.slice(2).replace(/\D/g, "")) - parsed.num), s: { key: k, airline: parsed.airline, place: v.place, dir: v.dir } }))
      .toSorted((a, b) => a.n - b.n || a.s.key.localeCompare(b.s.key))
      .slice(0, 4)
      .map((x) => x.s);
    const suggestions = suggestSimilar(parsed);
    return { kind: "notfound", input: text, parsed, suggestions, boardSuggestions, airlineKnown: suggestions.length > 0 || boardSuggestions.length > 0 };
  }

  const first = hits.find((h) => h.via === null)?.leg ?? hits[0]?.leg;
  const touchesKhh = hits.some((h) => touches(h.leg, "KHH")) || rows.some((r) => r.board === "KHH") || history !== null;
  const radarKey = first?.key ?? parsed.key;
  return {
    kind: "found",
    input: text,
    parsed,
    hits,
    today: hits.map((h) => scheduledToday(h.leg, ctx.now)),
    twToday,
    boards: { khh: !needKhh ? "skip" : ctx.khh ? "ok" : "down", fuk: !needFuk ? "skip" : ctx.fuk ? "ok" : "down" },
    rows,
    history,
    placeEn: Object.fromEntries((ctx.khh ?? []).map((f) => [f.place, placeEn(f)])),
    radar: touchesKhh ? ctx.radar(radarKey) : null,
    siblings: first ? { from: first.from, to: first.to, legs: routeSiblings(first.from, first.to, first.key).slice(0, 8) } : null,
  };
}
