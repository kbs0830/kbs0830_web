import { KLOOK, klookUrl } from "@/shared/site/klook";
import type { Compare } from "@/features/jr-pass/lib/calc";

// JR Pass 的 Klook 聯盟連結（2026-12-13）：只有「買 Pass 比單買便宜」才出現；單買最便宜（不建議買 Pass）一律沒有。
// 全國 JR Pass 最划算 → 全國券的連結；地區券組合最划算 → 組合裡第一張「設定檔有填連結」的地區券。設定檔空＝回 null＝不渲染。
export interface PassKlook {
  url: string;
  /** 連結文字（不含「可以在 Klook 買」） */
  name: string;
}

export function jrPassKlook(c: Compare, links: Readonly<Record<string, string>> = KLOOK.jrPass): PassKlook | null {
  if (c.rides === 0 || c.best === "single") return null;
  if (c.best === "jrp") {
    const url = klookUrl(links.nationwide);
    return url ? { url, name: `全國 JR Pass（${c.jrp.days} 日）` } : null;
  }
  for (const p of c.regional?.passes ?? []) {
    const url = klookUrl(links[p.id]);
    if (url) return { url, name: `${p.short}（${p.days} 日）` };
  }
  return null;
}
