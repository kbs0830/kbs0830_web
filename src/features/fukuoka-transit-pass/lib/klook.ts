import { KLOOK, klookUrl } from "@/shared/site/klook";
import type { Comparison } from "@/features/fukuoka-transit-pass/lib/compare";

// 福岡交通票券的 Klook 聯盟連結（2026-12-13）：只有結論建議買「地下鐵 1 日乘車券」或「FUKUOKA TOURIST CITY PASS」才出現；
// 單買、觸碰支付封頂、巴士一日券（Klook 沒有對應商品）、單買跟票券同價（建議單買）都不出現。設定檔空＝回 null＝不渲染。
export interface TicketKlook {
  url: string;
  /** 連結文字（不含「可以在 Klook 先買」） */
  name: string;
}

export function transitKlook(c: Comparison, links: Readonly<Record<string, string>> = KLOOK.fukuoka): TicketKlook | null {
  if (c.baseline === 0) return null;
  if (c.best.id === "subway-day") {
    const url = klookUrl(links.subwayDay);
    return url ? { url, name: "地下鐵 1 日乘車券" } : null;
  }
  if (c.best.id === "ftcp") {
    const url = klookUrl(links.touristPass);
    return url ? { url, name: "FUKUOKA TOURIST CITY PASS" } : null;
  }
  return null;
}
