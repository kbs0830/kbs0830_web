import JsonLd from "@/components/ui/JsonLd";
import { toolFaq, type FaqEntry } from "@/lib/content/tool-faq";
import { faqPageLd } from "@/lib/site/json-ld";
import type { Locale } from "@/lib/i18n/config";

// 英文版的問答裡提到漢字（例：How is 發 written in Japanese?）：把漢字、假名的部分包 <span lang="ja">，
// 螢幕閱讀器用日文唸、e2e/i18n 的「英文頁沒有漏翻的中文」檢查也跳過它（跟其他英文工具頁處理漢字的方式一樣）。
const CJK = /([぀-ヿ㐀-鿿]+)/;
const tagCjk = (text: string, en: boolean) => (en ? text.split(CJK).map((part, i) => (i % 2 ? <span key={i} lang="ja">{part}</span> : part)) : text);

// 工具頁底部的「常見問答」（2026-12-02）：放在 <ToolNote> 前面一行 `<ToolFaq href="/tools/xxx" />`。
// 資料在 lib/content/tool-faq.ts（key＝/tools/ 後面的 slug）；同一份也輸出 FAQPage JSON-LD、llms.txt 與 Markdown 版。
// 原生 <details>，第一題預設展開；沒有資料（或英文版欄位還沒填）就什麼都不畫。Server Component，沒有 JS。
export default function ToolFaq({ href, locale = "zh-Hant", items: given }: { href: string; locale?: Locale; items?: FaqEntry[] }) {
  // items：頁面自己算出的問答（例：每月天氣頁，數字來自資料）；沒給就用資料檔裡這個網址的
  const items = given ?? toolFaq(href, locale);
  if (items.length === 0) return null;
  const en = locale === "en";
  const ja = locale === "ja";
  return (
    <section aria-labelledby="tool-faq-title" className="mt-16">
      <JsonLd data={faqPageLd(items, locale)} />
      <h2 id="tool-faq-title" className="text-sm font-normal text-(--text) tracking-wide">
        {en ? "FAQ" : ja ? "よくある質問" : "常見問答 · FAQ"}
      </h2>
      <div className="mt-3 divide-y divide-(--border) border-y border-(--border)">
        {items.map((it, i) => (
          <details key={it.q} open={i === 0} className="group">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 py-2 text-sm font-light text-(--text) leading-relaxed [&::-webkit-details-marker]:hidden">
              <span className="text-pretty">{tagCjk(it.q, en)}</span>
              <span aria-hidden className="shrink-0 text-(--muted) transition-transform duration-300 ease-(--ease-ma) group-open:rotate-45">
                +
              </span>
            </summary>
            <p className={`text-xs text-(--muted) font-light leading-relaxed text-pretty ${it.source ? "" : "pb-3"}`}>{tagCjk(it.a, en)}</p>
            {it.source && (
              <p className="mt-1 pb-3 text-xs text-(--muted) font-light">
                {en ? "Source: " : ja ? "出典：" : "出處："}
                <a href={it.source.url} lang={/[぀-ヿ]/.test(it.source.label) || (en && /[㐀-鿿]/.test(it.source.label)) ? "ja" : undefined} target="_blank" rel="noopener noreferrer" className="inline-block py-3.5 -my-3.5 text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">
                  {it.source.label}
                </a>
              </p>
            )}
          </details>
        ))}
      </div>
    </section>
  );
}
