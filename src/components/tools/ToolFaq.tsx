import JsonLd from "@/components/ui/JsonLd";
import { toolFaq, type FaqEntry } from "@/lib/content/tool-faq";
import { faqPageLd } from "@/lib/site/json-ld";
import type { Locale } from "@/lib/i18n/config";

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
          <details key={it.q} open={i === 0} className="group py-3">
            <summary className="flex cursor-pointer list-none items-start justify-between gap-4 text-sm font-light text-(--text) leading-relaxed [&::-webkit-details-marker]:hidden">
              <span className="text-pretty">{it.q}</span>
              <span aria-hidden className="mt-0.5 shrink-0 text-(--muted) transition-transform duration-300 ease-(--ease-ma) group-open:rotate-45">
                +
              </span>
            </summary>
            <p className="mt-2 text-xs text-(--muted) font-light leading-relaxed text-pretty">{it.a}</p>
            {it.source && (
              <p className="mt-1 text-xs text-(--muted) font-light">
                {en ? "Source: " : ja ? "出典：" : "出處："}
                <a href={it.source.url} lang={/[぀-ヿ]/.test(it.source.label) ? "ja" : undefined} target="_blank" rel="noopener noreferrer" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">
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
