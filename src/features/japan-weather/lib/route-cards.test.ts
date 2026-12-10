import { beforeEach, describe, expect, it, vi } from "vitest";

// 航線頁日幣卡（2026-12-11）：全部銀行都抓不到 → loadYenToday 丟錯（不回 null，才不會被 "use cache" 存起來）、整張卡不顯示。
vi.mock("server-only", () => ({}));
const cacheLife = vi.fn();
vi.mock("next/cache", () => ({ cacheLife }));
vi.mock("@/features/japan-weather/lib/weather", () => ({ getWeather: vi.fn(async () => null) }));
const getJpyBankRates = vi.fn();
vi.mock("@/features/jpy/lib/jpy-rate", () => ({ getJpyBankRates }));

const bank = (id: string, cashSell: number | null, cashBuy: number | null) => ({ id, name: id, cashSell, cashBuy, spotSell: null, spotBuy: null, at: 1, stale: false });
const FIVE = [bank("bot", 0.2114, 0.1986), bank("esun", 0.2122, 0.2052), bank("mega", 0.2118, 0.2), bank("sinopac", 0.2125, 0.2011), bank("hncb", 0.2092, 0.2002)];

beforeEach(() => {
  getJpyBankRates.mockReset();
  cacheLife.mockReset();
});

describe("loadYenToday", () => {
  it("5 家都有：挑現金賣出最低、現金買入最高，快取 30 分鐘", async () => {
    getJpyBankRates.mockResolvedValue(FIVE);
    const { loadYenToday } = await import("@/features/japan-weather/lib/route-cards");
    const y = await loadYenToday();
    expect(y).toEqual({ sell: { rate: 0.2092, bank: "hncb" }, buy: { rate: 0.2052, bank: "esun" }, count: 5 });
    expect(cacheLife).toHaveBeenCalledWith({ stale: 300, revalidate: 1800, expire: 86400 });
  });

  it("只抓到幾家：照實給、家數寫實際的，只快取 5 分鐘（下次重算多半補齊）", async () => {
    getJpyBankRates.mockResolvedValue(FIVE.slice(0, 2));
    const { loadYenToday } = await import("@/features/japan-weather/lib/route-cards");
    const y = await loadYenToday();
    expect(y.count).toBe(2);
    expect(cacheLife).toHaveBeenCalledWith({ stale: 60, revalidate: 300, expire: 3600 });
  });

  it("全部銀行都沒抓到：丟錯、不回 null", async () => {
    getJpyBankRates.mockResolvedValue([]);
    const { loadYenToday } = await import("@/features/japan-weather/lib/route-cards");
    await expect(loadYenToday()).rejects.toThrow();
  });

  it("銀行有列但現金牌價都是空的：也當作讀不到", async () => {
    getJpyBankRates.mockResolvedValue([bank("bot", null, null)]);
    const { loadYenToday } = await import("@/features/japan-weather/lib/route-cards");
    await expect(loadYenToday()).rejects.toThrow();
  });
});

describe("RouteCards 的日幣卡", () => {
  // 回程航線（inbound）不放天氣卡，只剩日幣卡；RouteCards 回傳 <><WeatherCard/><YenCard/></>，直接把 YenCard 當 async 函式跑
  async function runYenCard(locale: "zh" | "en" | "ja") {
    const { default: RouteCards } = await import("@/features/japan-weather/components/route-weather/RouteCards");
    const tree = RouteCards({ r: { inbound: true } as never, locale: locale as never }) as { props: { children: { type: (p: unknown) => Promise<unknown>; props: unknown }[] } };
    const yen = tree.props.children[1];
    return yen.type(yen.props);
  }

  it.each(["zh", "en", "ja"] as const)("%s：全部銀行失敗 → 整張卡不顯示（回 null，沒有錯誤句）", async (locale) => {
    getJpyBankRates.mockResolvedValue([]);
    expect(await runYenCard(locale)).toBeNull();
  });

  it.each(["zh", "en", "ja"] as const)("%s：讀得到 → 卡片還在", async (locale) => {
    getJpyBankRates.mockResolvedValue(FIVE);
    expect(await runYenCard(locale)).not.toBeNull();
  });
});
