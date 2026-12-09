import "server-only";
import { BLOG_TOPICS } from "@/features/blog/lib/blog-topics";
import { OLLAMA_URL } from "@/features/ai/lib/ollama";

// 部落格草稿發布前檢查（2026-11-30）：/admin/blog 每篇草稿的「檢查」按鈕。兩層：
//   1. 規則檢查（ruleChecks，確定性、不用模型）：本名、tags 不在 11 個主題裡、金鑰／email／雷達座標、本機路徑、描述長度、殘留的 TODO。
//   2. AI 檢查（aiReview，本機 Ollama）：找「沒說怎麼量的數字」「誇大」「前後矛盾」。模型會誤報也會漏，所以畫面上標明「AI 推測」，只當提醒，不擋發布。
// 為什麼不讓模型當唯一把關：能用規則抓到的（本名、金鑰、座標）一律規則抓，模型只管需要讀懂句子的事。

export type Issue = { level: "error" | "warn"; text: string };
type DraftLike = { title: string; description: string; tags: string[]; body: string };

const REAL_NAME = "李秉威"; // 頁面可見內容不能出現（CLAUDE.md Key Constraints 第 1 條）

export function ruleChecks(d: DraftLike): Issue[] {
  const out: Issue[] = [];
  const all = `${d.title}\n${d.description}\n${d.body}`;
  if (all.includes(REAL_NAME)) out.push({ level: "error", text: "文章裡有中文本名（頁面可見內容只能寫 PINGWEI LI）" });
  const bad = d.tags.filter((t) => !(BLOG_TOPICS as readonly string[]).includes(t));
  if (bad.length) out.push({ level: "error", text: `tags 不在 11 個主題裡：${bad.join("、")}（features/blog/lib/blog-topics.ts）` });
  if (d.tags.length === 0 || d.tags.length > 3) out.push({ level: "error", text: `tags 要 1～3 個，現在 ${d.tags.length} 個` });
  if (/AIza[\w-]{20,}|\bsk-[A-Za-z0-9]{20,}|\bgh[pousr]_[A-Za-z0-9]{20,}|-----BEGIN [A-Z ]*PRIVATE KEY/.test(all)) out.push({ level: "error", text: "疑似 API key／token／私鑰" });
  // 自家雷達的位置不公開（memory：project_home_radar_privacy）：台灣一帶的經緯度對
  if (/\b2[1-6]\.\d{3,}\b[^\n]{0,20}\b12[0-3]\.\d{3,}\b/.test(all)) out.push({ level: "error", text: "疑似經緯度座標（自家雷達位置不公開）" });
  const emails = [...new Set(all.match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g) ?? [])];
  if (emails.length) out.push({ level: "warn", text: `有 email：${emails.join("、")}（網站上只公開 otemon 那個）` });
  if (/[A-Z]:\\Users\\[^\\\s]+/i.test(all)) out.push({ level: "warn", text: "有本機使用者路徑（C:\\Users\\…）" });
  if (/\b(TODO|FIXME|XXX)\b|待補|之後再寫/.test(all)) out.push({ level: "warn", text: "還有 TODO／待補的字樣" });
  const dl = [...d.description].length;
  if (dl < 30 || dl > 140) out.push({ level: "warn", text: `description ${dl} 字（搜尋結果摘要建議 30～140 字）` });
  if ([...d.body.replace(/```[\s\S]*?```/g, "")].length < 600) out.push({ level: "warn", text: "內文（不含程式碼）不到 600 字，可能太單薄" });
  return out;
}

const REVIEW_MODEL = process.env.OLLAMA_REVIEW_MODEL ?? "gemma3:12b";

const PROMPT = [
  "你是嚴格但友善的技術部落格編輯。下面是作者自己寫的文章草稿。請只找出這幾類問題：",
  "1. 數字、百分比、時間、結論，但文章沒說明是怎麼量到、在什麼條件下得到的（看起來可能是編的）。",
  "2. 誇大或宣傳式的句子（例如「完美」「大幅」「徹底」卻沒有數據）。",
  "3. 前後矛盾、或同一件事重複講。",
  "4. 讀者會看不懂的跳躍（用到沒解釋的縮寫或前提）。",
  "規則：最多 5 點，每點一行，格式「「原句前 15 字…」：問題」。不要改寫文章、不要稱讚、不要建議新增內容。完全沒有問題就只回「沒有明顯問題」。用繁體中文。",
].join("\n");

/** 讓本機模型讀過一遍，回傳條列（一行一點）；Ollama 沒開、逾時就回 null。只當提醒，不擋發布 */
export async function aiReview(d: DraftLike, signal: AbortSignal = AbortSignal.timeout(120_000)): Promise<string[] | null> {
  try {
    const res = await fetch(`${OLLAMA_URL}/api/chat`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      signal,
      body: JSON.stringify({
        model: REVIEW_MODEL,
        stream: false,
        keep_alive: "5m",
        options: { temperature: 0.2, num_predict: 500, num_ctx: 8192 },
        messages: [
          { role: "system", content: PROMPT },
          { role: "user", content: `【標題】${d.title}\n【描述】${d.description}\n【內文】\n${d.body.slice(0, 7000)}` },
        ],
      }),
    });
    if (!res.ok) return null;
    const text = ((await res.json()) as { message?: { content?: string } }).message?.content ?? "";
    return text
      .split("\n")
      .map((l) => l.replace(/^\s*(?:[-*•]|\d+[.)、])\s*/, "").trim())
      .filter(Boolean)
      .slice(0, 6);
  } catch {
    return null;
  }
}
