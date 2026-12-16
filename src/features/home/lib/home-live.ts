import "server-only";
import type { Locale } from "@/shared/i18n/config";
import { availability, readDeploys, readUptime } from "@/features/ops/lib/status";
import { readSiteFacts } from "@/features/ops/lib/colophon";
import { localizedNodes } from "@/features/ops/lib/colophon-nodes";
import type { DiagramNode } from "@/features/ops/components/ColophonDiagram";
import { radarLive, type RadarLive } from "@/features/radar/lib/radar-api";
import { getJpyBankRates } from "@/features/jpy/lib/jpy-rate";
import { getContributions, type ContribDay } from "@/features/home/lib/github-contrib";
import { dataFile, readJsonFile } from "@/shared/server/data-file";
import { loadLiveQuotes } from "@/features/home/lib/market-live";

// 首頁桌機「02 Live · 仕組み」（2026-12-14 八方討論共識 3）的資料，給 /api/home-live。
// **首頁本身不讀這些**（首頁不能加 connection()：整頁 RSC 會送兩份）——桌機（lg 以上）才 mount 的 client 小島打這支 API；
// 手機不 mount、HTML 也不多。全部是站上已經公開的數字（/radar、/status、/tools/jpy、GitHub 熱圖、/colophon 同一份），
// 每個來源各自 try/catch：一個壞了只有那一格顯示上次的值，不讓整支 API 掛掉。
// 隱私：雷達只有今日／累計／每小時節奏（radarLive 白名單，沒有航班、座標）；部署只有時間與秒數。

export type HomeLiveData = {
  /** 伺服器組這份資料的時間（ms）：client 拿來寫「更新於」 */
  at: number;
  radar: RadarLive | null;
  status: {
    /** 近 30 天可用率 0～1 */
    uptime30: number | null;
    /** 上次成功部署結束的時間（ms）、花了幾秒 */
    deployedAt: number | null;
    deploySeconds: number | null;
    /** 明確出事（跟 /status 的ピコ同一套）：上次部署失敗／自動退回，或今天有中斷。首頁 Live 區的ピコ換出事臉；舊的快取沒有這欄＝平常臉 */
    trouble?: boolean;
  } | null;
  /** 現金賣出最便宜的那家（台幣換日幣最划算） */
  jpy: { bank: string; rate: number; at: number } | null;
  contrib: ContribDay[] | null;
  diagram: DiagramNode[] | null;
  market: MarketMood | null;
};

/** open／at：即時價才有（market-live.ts，Yahoo Finance）。open＝盤中、at＝現價的時間（ms）；排程寫的收盤檔沒有這兩個 */
export type MarketIndex = { id: "taiex" | "nikkei" | "nasdaq"; close: number; changePct: number; date: string; source: string; stale?: boolean; open?: boolean; at?: number };
/** 今日市場氣氛（2026-12-14 第四批）：scripts/market-mood.js 每天寫 data/market-mood.json，這裡挑當前語言的那句 */
/** mood 可能是空字串（排程檔還沒有、只有即時價）：畫面要自己略過那一句 */
export type MarketMood = { indices: MarketIndex[]; mood: string; moodBy: "ai" | "fixed"; fetchedAt: string; /** 即時價的抓取時間（ms）；沒有即時價就沒有這欄 */ quotesAt?: number };

const isIndex = (x: unknown): x is MarketIndex => {
  const i = x as MarketIndex;
  return !!i && ["taiex", "nikkei", "nasdaq"].includes(i.id) && Number.isFinite(i.close) && Number.isFinite(i.changePct) && /^\d{4}-\d{2}-\d{2}$/.test(i.date) && typeof i.source === "string";
};

export function loadMarket(locale: Locale): MarketMood | null {
  const raw = readJsonFile<{ indices?: unknown[]; mood?: Partial<Record<Locale, string>>; moodBy?: string; fetchedAt?: string }>(dataFile("MARKET_MOOD_FILE", "market-mood.json"));
  const indices = (raw?.indices ?? []).filter(isIndex).map(({ id, close, changePct, date, source, stale }) => ({ id, close, changePct, date, source, ...(stale ? { stale: true } : {}) }));
  const mood = raw?.mood?.[locale];
  if (!indices.length || typeof mood !== "string" || !raw?.fetchedAt) return null;
  return { indices, mood, moodBy: raw.moodBy === "ai" ? "ai" : "fixed", fetchedAt: raw.fetchedAt };
}

const ORDER = ["taiex", "nikkei", "nasdaq"] as const;

/**
 * 首頁行情的數字＋那一句：數字用即時價（3 分鐘快取的 Yahoo Finance，抓不到就給上一次的），某個指數完全沒有即時價才退回排程寫的收盤檔；
 * 那一句話照排程（AI 寫的，數字不用等排程）。兩邊都沒有就 null
 */
export async function loadMarketLive(locale: Locale): Promise<MarketMood | null> {
  const file = loadMarket(locale);
  const live = await loadLiveQuotes().catch(() => null);
  if (!live) return file;
  const indices = ORDER.flatMap((id): MarketIndex[] => {
    const q = live.quotes.find((x) => x.id === id);
    if (q) return [{ id, close: q.close, changePct: q.changePct, date: q.date, source: q.source, open: q.open, at: q.at }];
    const f = file?.indices.find((x) => x.id === id);
    return f ? [f] : [];
  });
  return { indices, mood: file?.mood ?? "", moodBy: file?.moodBy ?? "fixed", fetchedAt: file?.fetchedAt ?? new Date(live.at).toISOString(), quotesAt: live.at };
}

function safe<T>(fn: () => T): T | null {
  try {
    return fn();
  } catch {
    return null;
  }
}

function loadStatus(): HomeLiveData["status"] {
  const days = readUptime(30);
  const uptime30 = availability(days);
  const deploys = readDeploys();
  const last = deploys.find((d) => d.result === "ok");
  const lastDone = deploys.find((d) => d.result !== "running");
  const today = days.at(-1);
  const trouble = lastDone?.result === "failed" || lastDone?.result === "rollback" || Boolean(today && today.checks > 0 && today.up < today.checks);
  let deployedAt = last ? new Date(last.start).getTime() + (last.seconds ?? 0) * 1000 : null;
  if (deployedAt !== null && !Number.isFinite(deployedAt)) deployedAt = null;
  if (uptime30 === null && deployedAt === null) return null;
  return { uptime30, deployedAt, deploySeconds: last?.seconds ?? null, trouble };
}

async function loadJpy(): Promise<HomeLiveData["jpy"]> {
  const banks = await getJpyBankRates(2500);
  let best: HomeLiveData["jpy"] = null;
  for (const b of banks) {
    if (b.unavailable || b.cashSell === null) continue;
    if (!best || b.cashSell < best.rate) best = { bank: b.name, rate: b.cashSell, at: b.at };
  }
  return best;
}

export async function loadHomeLive(locale: Locale): Promise<HomeLiveData> {
  const now = Date.now();
  const [jpy, contrib, market] = await Promise.all([loadJpy().catch(() => null), getContributions("kbs0830").catch(() => null), loadMarketLive(locale).catch(() => null)]);
  return {
    at: now,
    radar: safe(() => radarLive(now)),
    status: safe(loadStatus),
    jpy,
    contrib,
    diagram: safe(() => localizedNodes(readSiteFacts(now), locale).map(({ id, x, y, title, live }) => ({ id, x, y, title, live }))),
    market,
  };
}
