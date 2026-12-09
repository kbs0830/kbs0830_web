// 用本機 Ollama 的視覺模型替作品封面圖寫 alt 文字，輸出 src/features/projects/data/image-alt.json（commit 進 repo，人工看過再用）。
// 為什麼要：作品卡片的封面圖沒手寫 imageAlt 時，alt 只是「○○ 截圖」，螢幕閱讀器聽不出圖裡有什麼。
// 用法：node scripts/gen-alt.js [--force]（只在桌機跑；已經有的不重算，--force 全部重算）。生成的字要看過，模型會看錯。
const fs = require("node:fs");
const path = require("node:path");

const OLLAMA = process.env.OLLAMA_URL ?? "http://127.0.0.1:11434";
const MODEL = process.env.OLLAMA_VISION_MODEL ?? "gemma3:12b";
const root = path.join(__dirname, "..");
const outFile = path.join(root, "src", "features", "projects", "data", "image-alt.json");
const dir = path.join(root, "public", "image", "projects"); // 大圖（作品卡片／作品頁）；icons/ 底下的小圖示是裝飾，alt 留空才對

const PROMPT =
  "你在幫螢幕閱讀器的使用者寫圖片替代文字（alt）。請用繁體中文，一句話（40 字以內）描述這張圖「實際看得到的內容」：" +
  "是什麼畫面（網頁截圖、照片、圖表、示意圖）、畫面上有哪些明顯的元素或文字。" +
  "只寫看得到的，不要猜用途、不要寫「這張圖片顯示」「截圖」開頭、不要加引號或句號以外的標點結尾說明。只輸出那一句話。";

async function describe(file) {
  const image = fs.readFileSync(file).toString("base64");
  const res = await fetch(`${OLLAMA}/api/chat`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    signal: AbortSignal.timeout(180_000),
    body: JSON.stringify({
      model: MODEL,
      stream: false,
      options: { temperature: 0.2 },
      messages: [{ role: "user", content: PROMPT, images: [image] }],
    }),
  });
  if (!res.ok) throw new Error(`Ollama chat ${res.status}`);
  const text = ((await res.json()).message?.content ?? "").trim().replace(/^["「]|["」]$/g, "");
  return text;
}

(async () => {
  const force = process.argv.includes("--force");
  const out = fs.existsSync(outFile) ? JSON.parse(fs.readFileSync(outFile, "utf8")) : {};
  for (const f of fs.readdirSync(dir).filter((n) => /\.(jpe?g|png|webp)$/i.test(n))) {
    const key = `/image/projects/${f}`;
    if (out[key] && !force) continue;
    out[key] = await describe(path.join(dir, f));
    console.log(f, "→", out[key]);
  }
  fs.writeFileSync(outFile, JSON.stringify(out, null, 2) + "\n");
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
