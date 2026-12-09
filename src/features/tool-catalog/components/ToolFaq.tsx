import JsonLd from "@/shared/ui/JsonLd";
import NextSteps from "@/shared/tool-kit/NextSteps";
import { nextSteps } from "@/shared/registry/next-steps";
import { toolFaq, type FaqEntry } from "@/features/tool-catalog/lib/tool-faq";
import { faqPageLd } from "@/shared/site/json-ld";
import type { Locale } from "@/shared/i18n/config";

// 英文版的問答裡提到漢字（例：How is 發 written in Japanese?）：把漢字、假名的部分包 <span lang="ja">，
// 螢幕閱讀器用日文唸、e2e/i18n 的「英文頁沒有漏翻的中文」檢查也跳過它（跟其他英文工具頁處理漢字的方式一樣）。
const CJK = /([぀-ヿ㐀-鿿]+)/;
const tagCjk = (text: string, en: boolean) => (en ? text.split(CJK).map((part, i) => (i % 2 ? <span key={i} lang="ja">{part}</span> : part)) : text);

// 工具頁底部的「常見問答」（2026-12-02）：放在 <ToolNote> 前面一行 `<ToolFaq href="/tools/xxx" />`。
// 資料在 features/tool-catalog/lib/tool-faq.ts（key＝/tools/ 後面的 slug）；同一份也輸出 FAQPage JSON-LD、llms.txt 與 Markdown 版。
// 原生 <details>，整區預設收合、點開後第一題直接展開；沒有資料（或英文版欄位還沒填）就什麼都不畫。Server Component，沒有 JS。
export default function ToolFaq({ href, locale = "zh-Hant", items: given }: { href: string; locale?: Locale; items?: FaqEntry[] }) {
  // items：頁面自己算出的問答（例：每月天氣頁，數字來自資料）；沒給就用資料檔裡這個網址的
  // 只顯示前 3 題（2026-12-07 瘦身）；資料檔裡的完整問答仍用在 llms.txt、Markdown 版
  const items = (given ?? toolFaq(href, locale)).slice(0, 3);
  const en = locale === "en";
  const ja = locale === "ja";
  // 「接著用」（2026-12-07）：常見問答前面一定先放，沒有問答的頁面也要有；查不到這個網址的（航線頁、天氣頁等 href 不在工具表）自己不畫
  // 接著用＋常見問答收成同一區（2026-12-07 版面收緊）：一個容器給上緣留白與橫線，裡面緊接著排，不再各自 mt-* 加線
  const hasNext = nextSteps(href, locale).length > 0;
  if (items.length === 0 && !hasNext) return null;
  const next = <NextSteps href={href} locale={locale} />;
  const zone = "mt-8 sm:mt-10 border-t border-(--border)";
  if (items.length === 0) return <div className={zone}>{next}</div>;
  return (
    <div className={zone}>
    {next}
    <section aria-labelledby="tool-faq-title" data-tool-footer>
      <JsonLd data={faqPageLd(items, locale)} />
      {/* 整區預設收合、只占一行標題（2026-12-07 頁尾整併）；展開才看到題目。第一題在展開時直接打開 */}
      <details className="group/faq">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 text-sm font-normal text-(--text) tracking-wide [&::-webkit-details-marker]:hidden">
        <h2 id="tool-faq-title" className="text-sm font-normal">
          {en ? "FAQ" : ja ? "よくある質問" : "常見問答 · FAQ"}
          <span className="ml-2 text-xs font-light text-(--muted)">{items.length}</span>
        </h2>
        <span aria-hidden className="shrink-0 text-(--muted) transition-transform duration-300 ease-(--ease-ma) group-open/faq:rotate-45">
          +
        </span>
      </summary>
      <div className="divide-y divide-(--border) border-t border-(--border)">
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
      </details>
    </section>
    </div>
  );
}
