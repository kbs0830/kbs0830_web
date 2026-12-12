import { describe, expect, it } from "vitest";
import { resolveStreaming, visibleFaqCount } from "./seo-audit.mjs";

const ld = (n: number) =>
  `<script type="application/ld+json">${JSON.stringify({ "@type": "FAQPage", mainEntity: Array.from({ length: n }, (_, i) => ({ "@type": "Question", name: `q${i}` })) })}</script>`;
const item = (i: number) => `<details class="group"><summary>q${i}</summary><p>a</p></details>`;
// 第一個 $RS 的 <script> 帶著函式定義，之後的只有呼叫
let first = true;
const stream = (id: string, body: string) => {
  const def = first ? "$RS=function(a,b){a=document.getElementById(a)};" : "";
  first = false;
  return `<div hidden id="S:${id}">${body}</div><script>${def}$RS("S:${id}","P:${id}")</script>`;
};

describe("seo-audit：FAQ 題數不受串流位置影響", () => {
  it("題目全在原位：照數", () => {
    const html = `<section>${ld(2)}<details class="group/faq">${item(0)}${item(1)}</details></section>`;
    expect(visibleFaqCount(html)).toBe(2);
  });

  it("串流插在中間：題目在後面的 hidden 區塊，還原後才數（改前只數到 1）", () => {
    const html =
      `<section>${ld(3)}<details class="group/faq">${item(0)}<template id="P:e"></template><template id="P:f"></template></details></section>` +
      `<footer></footer>` +
      stream("e", item(1)) +
      stream("f", item(2));
    expect(visibleFaqCount(html)).toBe(3);
  });

  it("內容裡還有下一層空位也會換", () => {
    const html =
      `<section>${ld(2)}<template id="P:a"></template></section>` +
      stream("a", `<details class="group/faq">${item(0)}<template id="P:b"></template></details>`) +
      stream("b", item(1));
    expect(visibleFaqCount(html)).toBe(2);
    expect(resolveStreaming(html)).not.toContain('<template id="P:');
  });

  it("題數真的少時仍然數得出少（不跳過）", () => {
    const html = `<section>${ld(3)}<details class="group/faq">${item(0)}</details></section>`;
    expect(visibleFaqCount(html)).toBe(1);
  });
});
