import "server-only";
import { fetchJson, fetchText } from "@/shared/server/live-cache";
import { cachedWithSnapshot, peekSnapshot } from "@/shared/server/snapshot-cache";
import { twDate } from "@scripts/lib/tw-time.js";

// 日圓匯率作品的「線上版」（TODO D2，2026-11-22）。照作品本身（school repo 的「大數據倉儲」期末專題）的做法：
//   - 銀行牌價看「現金賣出」（去銀行換日幣現鈔的價格），最低的是「最佳」
//   - 決策：目標匯率＝台幣預算 ÷ 商品日圓價格；銀行現金賣出 ≤ 目標 → 「✅ 現在就買」，否則「❌ 再等等」（utils.py 的 determine_purchase_decision）
//   - 走勢：Yahoo Finance 的 JPYTWD=X（市場中價，不是銀行牌價），近 90 天
//   - 合理範圍 0.1～0.5（config.py 的 RATE_MIN／MAX_THRESHOLD），超出就當成解析錯誤丟掉
// 作品爬 6 家銀行；2026-11-22 從桌機實測只剩 2 家抓得到（台銀官方 CSV、玉山網頁裡的結構化資料），
// 第一銀行 404、華南要跑 JS、國泰連不上、元大 500——網站版就只放這 2 家，不硬爬。
// 2026-11-29（TODO V5，使用者選「繼續逐家試」）：用瀏覽器把各銀行的匯率頁跑一遍、看它背後打哪支 API，找到三家有穩定 JSON 的：
//   兆豐（GetRateData，現金＋即期）、永豐（ws_exchange.ashx 的 JSONP，現金、即期各一支）、華南（rest/exRate/all，即期＋現鈔）。
//   2026-12-08 查證：華南的接口 DESC_ENG＝"JPY (CASH)"（DESC_CHI＝日圓現鈔）就是現鈔牌價（當天買 0.2002／賣 0.2092），
//   以前誤判成「沒有現鈔」只看了 DESC_ENG＝JPY 那筆。來源 https://www.hncb.com.tw/hncb/rest/exRate/all（華南官網牌價頁用的資料）。
//   現在共 5 家。這三支都是各銀行網頁自己用的接口、沒有公開的使用條款或保證，所以：每家各自快取 10 分鐘、一家壞了不影響其他、
//   格式變了就丟錯（不顯示錯的價格）、頁面註明資料來源跟時間。國泰、中信、台新、富邦的牌價是 JS 算出來的或有防爬，沒找到穩定接口，不放。

interface BankRate {
  id: "bot" | "esun" | "mega" | "sinopac" | "hncb";
  name: string;
  cashBuy: number | null;
  cashSell: number | null;
  spotBuy: number | null;
  spotSell: number | null;
  /** 這家的資料是什麼時候抓的（ms） */
  at: number;
  /** 最近一次重抓失敗，現在給的是上一次成功的（LKG） */
  stale: boolean;
  /** 這家現在抓不到、也沒有上次成功的資料：只是佔位（牌價全 null，at＝0），讓排名與下拉不要憑空少一家（2026-12-13） */
  unavailable?: boolean;
}

export interface JpyRate {
  banks: BankRate[];
  trend: { date: string; rate: number }[];
}

const RATE_MIN = 0.1;
const RATE_MAX = 0.5;
const valid = (n: number | null | undefined): number | null => (typeof n === "number" && Number.isFinite(n) && n >= RATE_MIN && n <= RATE_MAX ? n : null);

type Quote = Pick<BankRate, "cashBuy" | "cashSell" | "spotBuy" | "spotSell">;

/** 台銀 https://rate.bot.com.tw/xrt/flcsv/0/day：JPY,本行買入,現金,即期,遠期×7,本行賣出,現金,即期,… */
export function parseBotCsv(csv: string): Quote {
  const line = csv.split(/\r?\n/).find((l) => l.startsWith("JPY,"));
  if (!line) throw new Error("台銀 CSV 找不到 JPY");
  const c = line.split(",");
  const sellAt = c.indexOf("本行賣出");
  if (c[1] !== "本行買入" || sellAt < 0) throw new Error("台銀 CSV 欄位跟以前不一樣");
  const q = { cashBuy: valid(+c[2]), spotBuy: valid(+c[3]), cashSell: valid(+c[sellAt + 1]), spotSell: valid(+c[sellAt + 2]) };
  if (q.cashSell === null) throw new Error("台銀 CSV 的現金賣出不合理");
  return q;
}

/** 玉山外匯頁裡的 JSON-LD：{"name":"日圓 現金匯率 銀行賣出", … "price":"0.2122"} */
export function parseEsun(html: string): Quote {
  const get = (kind: "現金" | "即期", side: "買入" | "賣出") => {
    const m = html.match(new RegExp(`"name":"日圓 ${kind}匯率 銀行${side}"[^}]*?"price":"([\\d.]+)"`));
    return valid(m ? Number(m[1]) : null);
  };
  const q = { cashBuy: get("現金", "買入"), cashSell: get("現金", "賣出"), spotBuy: get("即期", "買入"), spotSell: get("即期", "賣出") };
  if (q.cashSell === null) throw new Error("玉山頁面找不到日圓現金賣出");
  return q;
}

/** 兆豐 GetRateData：rates[] 裡 currKey 以 JPY 開頭那筆；bid＝銀行買入、ask＝銀行賣出 */
export function parseMega(raw: unknown): Quote {
  const row = (raw as { rates?: { currKey?: string; cash?: { bid?: string; ask?: string }; spot?: { bid?: string; ask?: string } }[] })?.rates?.find((r) => r.currKey?.startsWith("JPY"));
  if (!row) throw new Error("兆豐資料找不到 JPY");
  const q = { cashBuy: valid(Number(row.cash?.bid)), cashSell: valid(Number(row.cash?.ask)), spotBuy: valid(Number(row.spot?.bid)), spotSell: valid(Number(row.spot?.ask)) };
  if (q.cashSell === null) throw new Error("兆豐的日圓現金賣出不合理");
  return q;
}

/** 永豐 ws_exchange.ashx 的 JSONP（callback(...)）：SubInfo 裡 DataValue4＝JPY 那筆，DataValue2 銀行買進、DataValue3 銀行賣出 */
export function parseSinopacJsonp(text: string): { buy: number | null; sell: number | null } {
  const body = text.trim().replace(/^[\w$]+\(/, "").replace(/\)\s*;?\s*$/, "");
  const sub = (JSON.parse(body) as { SubInfo?: { DataValue2?: string; DataValue3?: string; DataValue4?: string }[] }[])?.[0]?.SubInfo;
  const jpy = sub?.find((x) => x.DataValue4 === "JPY");
  if (!jpy) throw new Error("永豐資料找不到 JPY");
  return { buy: valid(Number(jpy.DataValue2)), sell: valid(Number(jpy.DataValue3)) };
}

/** 華南 exRate/all：DESC_ENG＝JPY 且 TYPE 是空字串的那筆是即期（遠期的 TYPE 是 forward）；DESC_ENG＝"JPY (CASH)" 是日圓現鈔 */
export function parseHncb(raw: unknown): Quote {
  const rows = raw as { DESC_ENG?: string; TYPE?: string; BUY_AMT_BOARD?: string; SELL_AMT_BOARD?: string }[];
  const spot = rows?.find((r) => r.DESC_ENG === "JPY" && !r.TYPE);
  const cash = rows?.find((r) => r.DESC_ENG === "JPY (CASH)" && !r.TYPE);
  if (!spot) throw new Error("華南資料找不到即期 JPY");
  if (!cash) throw new Error("華南資料找不到日圓現鈔");
  const q = { cashBuy: valid(Number(cash.BUY_AMT_BOARD)), cashSell: valid(Number(cash.SELL_AMT_BOARD)), spotBuy: valid(Number(spot.BUY_AMT_BOARD)), spotSell: valid(Number(spot.SELL_AMT_BOARD)) };
  if (q.cashSell === null) throw new Error("華南的日圓現鈔賣出不合理");
  return q;
}

/** Yahoo chart API → 每天一筆（台灣日期），去掉沒有收盤價的日子 */
export function parseYahoo(raw: unknown): { date: string; rate: number }[] {
  const r = (raw as { chart?: { result?: { timestamp?: number[]; indicators?: { quote?: { close?: (number | null)[] }[] } }[] } })?.chart?.result?.[0];
  const ts = r?.timestamp ?? [];
  const close = r?.indicators?.quote?.[0]?.close ?? [];
  const byDate = new Map<string, number>();
  ts.forEach((t, i) => {
    const v = valid(close[i]);
    if (v !== null) byDate.set(twDate(t * 1000), Math.round(v * 10000) / 10000);
  });
  const out = [...byDate].map(([date, rate]) => ({ date, rate })).sort((a, b) => a.date.localeCompare(b.date));
  if (out.length < 10) throw new Error("Yahoo 走勢資料太少");
  return out;
}

/** 作品的決策引擎：目標匯率＝預算 ÷ 日圓價格，現金賣出 ≤ 目標 → 現在就買 */
export function purchaseDecision(cashSell: number, budgetTwd: number, priceJpy: number): "buy" | "wait" | null {
  if (!(budgetTwd > 0) || !(priceJpy > 0)) return null;
  return cashSell <= budgetTwd / priceJpy ? "buy" : "wait";
}

// 單家逾時 4 秒（原本 10 秒：華南 connect-timeout 時整頁卡 10 秒，2026-12-13 健檢 3 天約 50 次）
const BANK_TIMEOUT_MS = 4_000;
/** 頁面與 /api/jpy-rate 每家最多等多久：慢的先給磁碟快照／上次成功的資料，背景照樣抓完 */
export const BANK_WAIT_MS = 2_500;
const text = (url: string) => fetchText(url, BANK_TIMEOUT_MS);
const json = (url: string) => fetchJson(url, BANK_TIMEOUT_MS);
const snapFile = (id: string) => ({ env: `JPY_${id.toUpperCase()}_FILE`, name: `jpy-${id}.json` });
const YAHOO_FILE = { env: "JPY_YAHOO_FILE", name: "jpy-yahoo.json" };
const BANK_TTL = 10 * 60_000;

const BANKS = [
  { id: "bot" as const, name: "台灣銀行", load: async () => parseBotCsv(await text("https://rate.bot.com.tw/xrt/flcsv/0/day")) },
  {
    id: "esun" as const,
    name: "玉山銀行",
    load: async () => parseEsun(await text("https://www.esunbank.com.tw/bank/personal/deposit/rate/forex/foreign-exchange-rates")),
  },
  {
    id: "mega" as const,
    name: "兆豐銀行",
    load: async () => parseMega(await json("https://www.megabank.com.tw/api/client/ExchangeRate/GetRateData?sc_lang=zh-TW&sc_site=bank-zh-tw&dic_lang=zh-TW")),
  },
  {
    id: "sinopac" as const,
    name: "永豐銀行",
    load: async () => {
      const [cash, spot] = await Promise.all(
        (["CASH", "REMIT"] as const).map(async (type) =>
          parseSinopacJsonp(await text(`https://mma.sinopac.com/ws/share/rate/ws_exchange.ashx?exchangeType=${type}&Cross=gen${type}Result&callback=gen${type}Result`)),
        ),
      );
      if (cash.sell === null) throw new Error("永豐的日圓現金賣出不合理");
      return { cashBuy: cash.buy, cashSell: cash.sell, spotBuy: spot.buy, spotSell: spot.sell };
    },
  },
  {
    id: "hncb" as const,
    name: "華南銀行",
    load: async () => parseHncb(await json("https://www.hncb.com.tw/hncb/rest/exRate/all")),
  },
];

/** 銀行各自快取 10 分鐘（key 跟 getJpyRate 共用，不會多打一次），成功的結果寫磁碟快照（data/jpy-<id>.json）：重啟後未過期不重抓、抓失敗給快照的舊資料。withMissing＝抓不到又沒有舊資料的也留一列佔位。maxWaitMs＝每家各自最多等多久（同時等，總共不超過這個數字） */
export async function loadBanks(maxWaitMs?: number, withMissing = false, loaders: readonly Pick<(typeof BANKS)[number], "id" | "name" | "load">[] = BANKS): Promise<BankRate[]> {
  const rows = await Promise.all(
    loaders.map(async (b) => ({ b, c: await cachedWithSnapshot<Quote>(`jpy:${b.id}`, snapFile(b.id), BANK_TTL, b.load, { failRetryMs: 5 * 60_000, maxWaitMs, offlineAware: false }) })),
  );
  return rows.flatMap(({ b, c }): BankRate[] =>
    c
      ? [{ id: b.id, name: b.name, ...c.value, at: c.at, stale: c.stale }]
      : withMissing
        ? [{ id: b.id, name: b.name, cashBuy: null, cashSell: null, spotBuy: null, spotSell: null, at: 0, stale: true, unavailable: true }]
        : [],
  );
}

/**
 * 只要銀行牌價、不等 Yahoo 走勢（航線頁的日幣卡用）：每家最多等 maxWaitMs，慢的那家先給上次成功的（LKG），沒有 LKG 就跳過它、背景照樣抓完。
 * 一家都沒有就回空陣列（呼叫端自己決定要丟錯還是隱藏）。
 */
export async function getJpyBankRates(maxWaitMs: number): Promise<BankRate[]> {
  return loadBanks(maxWaitMs);
}

/** 牌價 10 分鐘抓一次（作品是 5 分鐘），走勢 6 小時一次。每家各自快取：一家壞了另一家照常、壞的那家給上次的 */
export async function getJpyRate(): Promise<JpyRate | null> {
  const [got, trend] = await Promise.all([
    loadBanks(BANK_WAIT_MS, true),
    cachedWithSnapshot<{ date: string; rate: number }[]>(
      "jpy:yahoo",
      YAHOO_FILE,
      6 * 3600_000,
      async () => parseYahoo(await json("https://query1.finance.yahoo.com/v8/finance/chart/JPYTWD=X?range=90d&interval=1d")),
      { failRetryMs: 10 * 60_000, maxWaitMs: BANK_WAIT_MS, offlineAware: false },
    ),
  ]);
  // 全部都抓不到（只剩佔位）又沒有走勢＝這次整體沒資料，照舊回 null；有任何一家有資料才把抓不到的列在最後
  const list = got.some((b) => !b.unavailable) ? got : [];
  if (!list.length && !trend) return null;
  // Yahoo 的 range=90d 實際回傳約 4 個月（2026-11-22 看到從 7/20 開始），自己切最近 90 天
  const since = twDate(Date.now() - 90 * 86400_000);
  return { banks: list, trend: (trend?.value ?? []).filter((p) => p.date >= since) };
}

/** 只讀記憶體快取跟磁碟快照（取比較新的）、不連任何銀行或 Yahoo（MCP 用）：每家有就給、沒有就跳過；重啟後也讀得到快照。at＝最新那家的抓取時間 */
export function peekJpyRates(): { banks: BankRate[]; latestMid: { date: string; rate: number } | null; at: number } | null {
  const banks = BANKS.flatMap((b) => {
    const c = peekSnapshot<Quote>(`jpy:${b.id}`, snapFile(b.id));
    return c ? [{ id: b.id, name: b.name, ...c.value, at: c.at, stale: c.stale }] : [];
  });
  const trend = peekSnapshot<{ date: string; rate: number }[]>("jpy:yahoo", YAHOO_FILE);
  if (!banks.length) return null;
  return { banks, latestMid: trend?.value.at(-1) ?? null, at: Math.max(...banks.map((b) => b.at)) };
}
