import "server-only";
import { collectDocuments } from "./documents";
import { FtsIndex } from "./fts-index";

// 全站只有一份索引（module 層級，單一 Node process 共用）：第一次查詢時建、之後一直用到 process 結束（＝下一次部署）。
// 建的時候是同步的，同時進來的第二個請求會排在它後面（Node 單執行緒），不會建兩份。
// lastBuildMs：最近一次建索引花的毫秒（API 回應的 tookMs 在第一次查詢時包含它；量測、除錯看這個）。

let index: FtsIndex | null = null;
export let lastBuildMs = 0;

export function getSiteIndex(): FtsIndex {
  if (!index) {
    const t0 = performance.now();
    index = new FtsIndex(collectDocuments());
    lastBuildMs = Math.round((performance.now() - t0) * 10) / 10;
  }
  return index;
}
