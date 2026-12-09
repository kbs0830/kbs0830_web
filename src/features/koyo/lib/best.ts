import { STATIONS, type Phenomenon, type Station } from "@/features/koyo/lib/data";
import { KINDS, spanOf } from "@/features/koyo/lib/status";

// 「這天哪些城市剛好」：另一支檔案，因為它要整份 STATIONS（約 15 KB）；只要判斷單一城市的 client 元件（/tools/sakura 的 SakuraDateCheck）不該把整份資料帶進去。
/** 這個日期，哪些城市剛好在「最好看」的區間（本站粗估）；每組由最靠近區間正中央的排起 */
export function citiesAtBest(day: number, kinds: Phenomenon[] = KINDS): { kind: Phenomenon; stations: Station[] }[] {
  return kinds.map((kind) => {
    const hit = STATIONS.flatMap((s) => {
      const sp = spanOf(s, kind);
      return sp && day >= sp.best[0] && day <= sp.best[1] ? [{ s, off: Math.abs(day - (sp.best[0] + sp.best[1]) / 2) }] : [];
    });
    return { kind, stations: hit.toSorted((a, b) => a.off - b.off).map((x) => x.s) };
  }).filter((g) => g.stations.length);
}

