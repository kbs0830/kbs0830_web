import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";
import matter from "gray-matter";
import { compileMDX } from "next-mdx-remote/rsc";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { mdxOptions } from "@/features/blog/lib/mdx-options";

// 每篇文章都用文章頁（app/blog/[slug]/page.tsx）同一套方式編譯一次（2026-11-30）。
// 起因：1cb72e4 發布的文章，行內程式碼用單反引號包住反引號，切開後 {...} 落在程式碼外、被 MDX 當成 JS 運算式，
// 部署 build 到 prerender 才失敗（Could not parse expression with acorn），正式站停在舊版到 4b61f57 修好。
// 發布流程跑的 lint、tsc、vitest features/blog 都不會編譯 MDX，這支補上：推上去之前就擋下。
// 跟正式 build 的差別：這裡 NODE_ENV=test，next-mdx-remote 用 development 模式編譯；語法解析兩邊一樣，只差產生的程式碼。

const root = process.cwd();
// content/drafts 不進 git：worktree 裡沒有，跟 scripts/admin-db.js 一樣改看正式站資料夾那份；CI 的乾淨副本也沒有，就跳過
const liveRoot = /[\\/]\.claude[\\/]worktrees[\\/][^\\/]+$/.test(root) ? path.resolve(root, "../../..") : root;
const blogDir = path.join(root, "content", "blog");
const draftsDir = path.join(liveRoot, "content", "drafts");

type MdNode = { type: string; value?: string; position?: { start: { line: number; column: number } }; children?: MdNode[] };
// 這幾種節點 next-mdx-remote 預設（blockJS）會整段拿掉、不報錯：文章裡出現就是字會憑空消失
const SILENTLY_REMOVED: Record<string, string> = {
  mdxTextExpression: "{…} 在程式碼外，被當成 JS 運算式，頁面上會整段消失",
  mdxFlowExpression: "{…} 在程式碼外，被當成 JS 運算式，頁面上會整段消失",
  mdxjsEsm: "行首的 import／export 被當成 JS 模組語法，頁面上會整段消失",
};
// 粗體沒成立、** 原樣印在頁面上（2026-12-01 文章頁改版時看到兩篇）：CommonMark 的規則是結尾的 ** 前面是標點（。）時，
// 後面一定要接空白或標點才算數；中文句子「**結論。**接著寫」後面直接接字，整組 ** 變成普通文字。把句號移到 ** 外面就好
const LITERAL_STARS = "** 沒變成粗體、會原樣印出來：結尾的 ** 前面是全形標點、後面直接接字時不算數，把標點移到 ** 外面（**結論**。接著寫）";
const HOW_TO_FIX = "要顯示大括號：放進行內程式碼（內容有反引號就改用雙反引號 `` … ``）或寫成 \\{";

// next-mdx-remote 6 把 MDX 的錯誤重新包過、行號弄丟了（它讀 error.position，vfile-message 4 已改名 place）。
// 失敗時用它底下同一份 @mdx-js/mdx 再編譯一次，只為了拿行號。pnpm 下這是間接依賴，要從 next-mdx-remote 的位置找
const requireHere = createRequire(import.meta.url);
async function locate(source: string): Promise<{ line: number; column: number } | undefined> {
  try {
    const mdxPath = createRequire(requireHere.resolve("next-mdx-remote/package.json")).resolve("@mdx-js/mdx");
    const { compile } = (await import(pathToFileURL(mdxPath).href)) as { compile: (s: string, o: object) => Promise<unknown> };
    await compile(source, mdxOptions.mdxOptions);
  } catch (e) {
    const { line, column } = e as { line?: number; column?: number };
    if (line) return { line, column: column ?? 0 };
  }
  return undefined;
}

/** 編譯＋render 一篇（檔案全文，含 frontmatter）。有問題回「檔名:行:欄 說明」，沒問題回 [] */
async function checkMdx(name: string, raw: string): Promise<string[]> {
  const { content } = matter(raw);
  // 編譯器的行號從 frontmatter 後面算起；加回 frontmatter 佔的行數，才對得上編輯器裡的行號
  const offset = raw.endsWith(content) ? raw.slice(0, raw.length - content.length).split("\n").length - 1 : 0;
  const at = (p?: { line: number; column: number }) => (p ? `${name}:${p.line + offset}:${p.column}` : `${name}（找不到行號）`);

  const removed: MdNode[] = [];
  const stars: MdNode[] = [];
  const collect = () => (tree: MdNode) => {
    const walk = (n: MdNode) => {
      if (n.type in SILENTLY_REMOVED) removed.push(n);
      if (n.type === "text" && n.value?.includes("**")) stars.push(n);
      n.children?.forEach(walk);
    };
    walk(tree);
  };
  // 外掛排在文章頁的外掛後面、next-mdx-remote 自己拿掉 JS 的外掛前面，看得到原本的節點
  const options = { ...mdxOptions, mdxOptions: { ...mdxOptions.mdxOptions, remarkPlugins: [...mdxOptions.mdxOptions.remarkPlugins, collect] } };

  try {
    const { content: element } = await compileMDX({ source: content, options });
    // render 一次：沒給的元件（<Foo />）要到這步才會丟錯，正式 build 也是在 prerender 時才失敗
    renderToStaticMarkup(element);
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    const reason = message.replace(/^\[next-mdx-remote\] error compiling MDX:\n/, "").replace(/\n+More information:[\s\S]*$/, "").trim();
    const inMessage = /`(\d+):(\d+)-\d+:\d+`/.exec(reason);
    const pos = inMessage ? { line: Number(inMessage[1]), column: Number(inMessage[2]) } : await locate(content);
    return [`${at(pos)} ${reason.split("\n")[0]}`];
  }
  return [
    ...removed.map((n) => `${at(n.position?.start)} ${SILENTLY_REMOVED[n.type]}`),
    ...stars.map((n) => `${at(n.position?.start)} ${LITERAL_STARS}`),
  ];
}

/** label 是訊息裡顯示的資料夾（一律 / 分隔；worktree 掃正式站的草稿時也不會變成一串 ../../..） */
async function checkDir(dir: string, label: string): Promise<{ count: number; problems: string[] }> {
  const files = fs.readdirSync(dir).filter((f) => f.endsWith(".mdx")).toSorted();
  const problems: string[] = [];
  for (const f of files) problems.push(...(await checkMdx(`${label}/${f}`, fs.readFileSync(path.join(dir, f), "utf8"))));
  return { count: files.length, problems };
}

// 結尾換行：vitest 會在訊息後面接「: expected 1 to be +0」，不換行會黏在最後一筆的說明上
const report = (problems: string[]) => `MDX 編譯不過或有字會消失（${HOW_TO_FIX}）：\n${problems.join("\n")}\n`;

describe("MDX：每篇文章都編譯得過（跟文章頁同一套設定）", () => {
  it("content/blog 全部", { timeout: 120_000 }, async () => {
    const { count, problems } = await checkDir(blogDir, "content/blog");
    expect(count).toBeGreaterThan(0);
    expect(problems.length, report(problems)).toBe(0);
  });

  // 英文版文章（待辦 A5）：跟中文文章同一套編譯設定
  it("content/blog-en 全部（英文版）", { timeout: 120_000 }, async () => {
    const { count, problems } = await checkDir(path.join(root, "content", "blog-en"), "content/blog-en");
    expect(count).toBeGreaterThan(0);
    expect(problems.length, report(problems)).toBe(0);
  });

  it.skipIf(!fs.existsSync(draftsDir))("content/drafts 草稿（不進 git，正式站資料夾才有）", { timeout: 120_000 }, async () => {
    const { problems } = await checkDir(draftsDir, "content/drafts");
    expect(problems.length, report(problems)).toBe(0);
  });
});

describe("檢查本身真的抓得到（2026-11-30 那次的寫法）", () => {
  const fm = ["---", 'title: "x"', "---", ""].join("\n");

  it("單反引號包反引號：{...} 解析失敗，報出檔案裡的行號", async () => {
    // 1cb72e4 第 49 行原文的寫法（frontmatter 3 行，壞掉的在檔案第 7 行）
    const problems = await checkMdx("fake.mdx", `${fm}\n開頭。\n\n改成單一字串（\`{\`\${...}\`}\`）就好。\n`);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatch(/^fake\.mdx:7:\d+ .*acorn/);
  });

  it("雙反引號的修法編譯得過", async () => {
    expect(await checkMdx("fake.mdx", `${fm}\n改成單一字串（\`\` {\`\${...}\`} \`\`）就好。\n`)).toEqual([]);
  });

  it("解析得過的 {h} 不會報錯、卻會被拿掉：也要抓出來", async () => {
    const problems = await checkMdx("fake.mdx", `${fm}\n第一行\n\n每格寫成 {h}:00 起\n`);
    expect(problems).toEqual([expect.stringMatching(/^fake\.mdx:7:\d+ \{…\} 在程式碼外/)]);
  });

  it("中文標點在 ** 裡面、後面直接接字：粗體不成立，要抓出來；標點移到外面就過", async () => {
    expect(await checkMdx("fake.mdx", `${fm}\n- **結論。**接著寫\n`)).toEqual([expect.stringMatching(/^fake\.mdx:5:\d+ \*\* 沒變成粗體/)]);
    expect(await checkMdx("fake.mdx", `${fm}\n- **結論**。接著寫\n`)).toEqual([]);
  });

  it("沒給的元件在 render 時失敗，也報得出行號", async () => {
    const problems = await checkMdx("fake.mdx", `${fm}\n<Foo />\n`);
    expect(problems).toEqual([expect.stringMatching(/^fake\.mdx:5:1 Expected component `Foo` to be defined/)]);
  });
});
