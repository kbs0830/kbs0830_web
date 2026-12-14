"use client";

import { useLastGood } from "@/features/home/lib/use-last-good";
import HomeMarket from "@/features/home/components/HomeMarket";
import type { MarketMood } from "@/features/home/lib/home-live";

// HomeMarketJa.tsx の中身（lg 以上だけ lazy 読み込み）。3 分ごとに再取得（裏タブでは取らない）、取れなければ前回分
type Res = { at: number; market: MarketMood | null };
const isRes = (x: unknown): x is Res => typeof x === "object" && x !== null && typeof (x as Res).at === "number" && "market" in x;

export default function HomeMarketJaPanel() {
  const d = useLastGood("/api/home-live?lang=ja&part=market", "home-market:ja", isRes);
  return <HomeMarket market={d?.market} locale="ja" />;
}
