// 用本機 Ollama 的 embedding 算「每篇文章最像哪幾篇」，寫成 content/related.json（commit 進 repo）。
// 為什麼預先算：build 在 CI 跑，不能假設 Ollama 開著；訪客端也不該因為這個去打模型。
// 用法：node scripts/gen-related.js（只在桌機跑；新增文章後重跑一次，沒重跑的文章會退回依標籤）。
const fs = require("node:fs");
const path = require("node:path");
const matter = require("gray-matter");

const OLLAMA = process.env.OLLAMA_URL ?? "http://127.0.0.1:11434";
const MODEL = process.env.OLLAMA_EMBED_MODEL ?? "embeddinggemma";
const dir = path.join(__dirname, "..", "content", "blog");
const MIN = 0.5; // 低於這個相似度不列（用現有文章校準過再調）
const LIMIT = 3;

async function embed(inputs) {
  const res = await fetch(`${OLLAMA}/api/embed`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ model: MODEL, input: inputs, truncate: true }),
    signal: AbortSignal.timeout(120_000),
  });
  if (!res.ok) throw new Error(`Ollama embed ${res.status}`);
  return (await res.json()).embeddings;
}

const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);

(async () => {
  const posts = fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".mdx"))
    .map((f) => {
      const { data, content } = matter(fs.readFileSync(path.join(dir, f), "utf8"));
      const body = content.replace(/```[\s\S]*?```/g, "").replace(/[#>*`|-]/g, " ").replace(/\s+/g, " ").slice(0, 1500);
      return { slug: f.replace(/\.mdx$/, ""), series: data.series, text: `title: ${data.title} | text: ${data.description} ${body}` };
    });
  const vecs = [];
  for (let i = 0; i < posts.length; i += 16) vecs.push(...(await embed(posts.slice(i, i + 16).map((p) => p.text))));

  const out = {};
  const scores = [];
  posts.forEach((p, i) => {
    const ranked = posts
      .map((q, j) => ({ slug: q.slug, series: q.series, score: dot(vecs[i], vecs[j]) }))
      .filter((x) => x.slug !== p.slug && !(p.series && x.series === p.series))
      .toSorted((a, b) => b.score - a.score)
      .slice(0, LIMIT)
      .filter((x) => x.score >= MIN);
    ranked.forEach((x) => scores.push(x.score));
    out[p.slug] = ranked.map((x) => x.slug);
  });
  fs.writeFileSync(path.join(__dirname, "..", "content", "related.json"), JSON.stringify(out, null, 2) + "\n");
  scores.sort((a, b) => a - b);
  console.log(`${posts.length} 篇；入選 ${scores.length} 筆，相似度 ${scores[0]?.toFixed(2)}～${scores.at(-1)?.toFixed(2)}`);
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
