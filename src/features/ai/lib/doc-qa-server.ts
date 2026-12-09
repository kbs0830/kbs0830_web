import "server-only";
import { search, type Chunk } from "./knowledge";
import { dot, embed } from "./ollama";

// 私有文件問答（H8）的檢索：只在這次請求的記憶體裡做，文件不存檔、不進任何紀錄。
//
// 只用語意相似度挑段落（embeddinggemma），門檻 0.47。2026-11-30 用虛構的咖啡豆店文件、10 題手工標答案實測：
//   答案在文件裡的題目，正確那段 0.48～0.66；文件裡沒有的題目（「有賣咖啡機嗎」0.46、天氣 0.15、執行長 0.14）最高 0.46。
//   所以門檻抓在 0.47：邊界只有 0.02，樣本也只有 10 題——換一份很不一樣的文件可能要重抓，這是示範版。
// 為什麼不像「問我」那樣再混關鍵字排名：「問我」的關鍵字檢索是為大約幾百段的網站設計的（只中一個「不常見的字」就算命中），
//   套到只有幾段的文件上，任何一個「咖啡」都算罕見字，會把本來該回「文件裡沒有」的問題也放行。關鍵字只在 embedding 掛掉時當後備。
export const DOC_MIN_SIMILARITY = 0.47;

/** 回傳依相關度排序的段落索引（0-based，最多 limit 個）；一個都沒有＝文件裡沒有這個問題的答案 */
export async function pickPassages(chunks: string[], question: string, limit = 3, signal?: AbortSignal): Promise<number[]> {
  try {
    const vecs = await embed(chunks.map((c) => `title: none | text: ${c}`), signal);
    const [q] = await embed([`task: search result | query: ${question}`], signal);
    return vecs
      .map((v, i) => ({ i, score: dot(q, v) }))
      .filter((x) => x.score >= DOC_MIN_SIMILARITY)
      .toSorted((a, b) => b.score - a.score)
      .slice(0, limit)
      .map((x) => x.i);
  } catch {
    // Ollama 的 embedding 沒開：退回關鍵字（比較不準，但至少能用）
    const items: Chunk[] = chunks.map((text, i) => ({ id: String(i), title: `段落 ${i + 1}`, href: "", text }));
    return search(question, items, limit).map((c) => Number(c.id));
  }
}
