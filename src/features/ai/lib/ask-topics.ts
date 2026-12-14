import "server-only";
import { dot, embed } from "./ollama";
import type { AskEntry } from "./ask-log";

// 後台「問我紀錄」的主題分群（2026-11-30）：把訪客問過的問題用 embedding 分成幾群，看他們最常問什麼、哪些群常常找不到對應內容。
// 只用 embedding 模型（不碰聊天模型）：分群是確定性的、很快、不跟訪客搶 GPU；群的名字直接用「最有代表性的那個問題」，不讓模型編標題。

export interface AskTopic {
  /** 群裡最像其他問題的那一題（medoid） */
  label: string;
  count: number;
  /** 群裡檢索沒找到對應內容的次數 */
  miss: number;
  /** 群裡其他問法（不含 label，最多 3 個） */
  others: string[];
}

/**
 * 兩題的餘弦相似度到這個以上就算同一群。2026-11-30 用 12 題手工分組實測 embeddinggemma：
 * 前綴用 `task: sentence similarity`（第一版用 `task: clustering`，所有問題互相 0.78～0.94，全部擠成一群，完全分不開）；
 * 這個前綴下同一件事的不同問法 0.57～0.84、不同主題 0.33～0.52（只有「哪裡人」跟「去過哪些國家」0.71，兩題本來就沾邊）。樣本小，門檻抓在中間。
 */
export const SAME_TOPIC = 0.55;

/** 貪婪分群：依序放進第一個「跟群首夠像」的群，沒有就開新群。回傳每群的索引。向量要已正規化（內積＝餘弦） */
export function clusterVectors(vecs: number[][], threshold = SAME_TOPIC): number[][] {
  const groups: number[][] = [];
  for (let i = 0; i < vecs.length; i++) {
    const g = groups.find((members) => dot(vecs[members[0]], vecs[i]) >= threshold);
    if (g) g.push(i);
    else groups.push([i]);
  }
  return groups;
}

/** 群裡跟其他成員總相似度最高的那個（只有一個就是它） */
export function medoid(vecs: number[][], members: number[]): number {
  let best = members[0];
  let bestScore = -Infinity;
  for (const i of members) {
    const score = members.reduce((s, j) => s + (i === j ? 0 : dot(vecs[i], vecs[j])), 0);
    if (score > bestScore) {
      best = i;
      bestScore = score;
    }
  }
  return best;
}

/** 純函式：問題＋向量＋有沒有找到 → 主題清單（次數多的在前）。相同文字的問題先合併再算，次數照實算 */
export function buildTopics(items: { q: string; miss: boolean }[], vecs: number[][]): AskTopic[] {
  return clusterVectors(vecs)
    .map((members) => {
      const center = medoid(vecs, members);
      return {
        label: items[center].q,
        count: members.length,
        miss: members.filter((i) => items[i].miss).length,
        others: members.filter((i) => i !== center).map((i) => items[i].q).filter((q, k, all) => q !== items[center].q && all.indexOf(q) === k).slice(0, 3),
      };
    })
    .toSorted((a, b) => b.count - a.count || b.miss - a.miss);
}

/**
 * 亂碼提問（2026-12-14，使用者決定「照建議」：資料不刪，分群時略過）：ask-log 裡有幾筆是 Big5 主控台送來的測試，存下來已經是「�A�n�A…」，
 * 當主題標題會讓「常被問的主題」第一列變亂碼。規則刻意只認兩種一定不是人打的字，不猜語言、不看字數：
 *   ① 有 U+FFFD（替換字元＝解碼失敗才會出現，正常輸入法打不出來）
 *   ② 控制字元（換行、Tab 以外）、私用區、未指派碼位佔了三成以上
 */
const UNREADABLE = /[\p{Cc}\p{Co}\p{Cn}]/u;
export function isGarbled(q: string): boolean {
  if (q.includes("\uFFFD")) return true;
  const chars = [...q.replace(/[\t\n\r]/g, "")];
  if (chars.length === 0) return false;
  return chars.filter((c) => UNREADABLE.test(c)).length / chars.length >= 0.3;
}

/** 用 Ollama 的 embedding 分群；Ollama 沒開、逾時就回 null（頁面照常顯示，只是沒有分群那一塊） */
export async function topicsOf(entries: AskEntry[], signal: AbortSignal = AbortSignal.timeout(15_000)): Promise<AskTopic[] | null> {
  const items = entries.map((e) => ({ q: e.q, miss: e.miss === true })).filter((x) => x.q.trim() && !isGarbled(x.q));
  if (items.length < 2) return null;
  try {
    const vecs: number[][] = [];
    for (let i = 0; i < items.length; i += 32) vecs.push(...(await embed(items.slice(i, i + 32).map((x) => `task: sentence similarity | query: ${x.q}`), signal)));
    return buildTopics(items, vecs);
  } catch {
    return null;
  }
}
