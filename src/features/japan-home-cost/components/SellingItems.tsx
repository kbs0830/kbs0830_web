"use client";

import { useId, useState } from "react";
import Collapse from "@/shared/ui/Collapse";

// 賣出時要考慮的項目（2026-12-17，K-03 方案①）：只列項目、不算數字、不寫稅率；每項附官方頁面。
// 網址都是 2026-12-17 實際打開確認過的（houmukyoku 那頁當天抓取回 403，但出現在搜尋結果裡，且是法務局官方網域）。
export const SELLING_CHECKED = "2026-12-17";

type Item = { zh: string; en: string; zhNote: string; enNote: string; url: string; zhSrc: string; enSrc: string };

const ITEMS: Item[] = [
  {
    zh: "仲介手續費",
    en: "Agent fee",
    zhNote: "賣掉時付給仲介，金額有法定上限（依宅地建物取引業法的告示）；簽仲介契約前先談定。",
    enNote: "Paid to the agent when the sale closes. It has a legal maximum under the Real Estate Brokerage Act notice; agree it before signing the brokerage contract.",
    url: "https://www.mlit.go.jp/totikensangyo/const/1_6_bf_000013.html",
    zhSrc: "國土交通省：不動產交易的仲介手續費（給消費者）",
    enSrc: "MLIT: agent fees in real estate deals (for consumers)",
  },
  {
    zh: "譲渡所得税（賣出獲利的稅）",
    en: "Capital gains tax on the sale",
    zhNote: "賣出有獲利才課；依「賣出那年 1 月 1 日時持有是否超過 5 年」分長期與短期，兩邊算法與稅率不同。",
    enNote: "Charged only on a gain. The sale is long-term or short-term depending on whether you had owned it for more than 5 years on 1 January of the sale year, and the two are calculated differently.",
    url: "https://www.nta.go.jp/taxes/shiraberu/taxanswer/joto/3202.htm",
    zhSrc: "國稅廳 No.3202：譲渡所得の計算のしかた（分離課税）",
    enSrc: "National Tax Agency No. 3202: how to calculate capital gains (separate taxation)",
  },
  {
    zh: "可以扣掉的賣出費用（譲渡費用）",
    en: "Selling costs you can deduct",
    zhNote: "仲介費、賣方負擔的印紙稅、拆除費、為了賣更好而解除前一份契約的違約金等，官方列為譲渡費用，會影響獲利怎麼算。",
    enNote: "Agent fees, the seller's share of stamp tax, demolition costs and the penalty for cancelling an earlier sale contract are listed as selling costs and affect how the gain is computed.",
    url: "https://www.nta.go.jp/taxes/shiraberu/taxanswer/joto/3255.htm",
    zhSrc: "國稅廳 No.3255：譲渡費用となるもの",
    enSrc: "National Tax Agency No. 3255: what counts as selling costs",
  },
  {
    zh: "買方的預扣稅（你是非居住者時）",
    en: "Withholding by the buyer (if you are a non-resident)",
    zhNote: "賣方在賣出時是非居住者，買方原則上要從價金預扣所得稅；買方是自住用、價金在官方門檻以下則免預扣。預扣不等於最終稅額，之後可申報多退少補。",
    enNote: "If you are a non-resident when you sell, the buyer generally withholds income tax from the price, with an exemption when the buyer is an individual buying a home for personal use below an official price limit. Withholding is not the final tax; you can file a return afterwards.",
    url: "https://www.nta.go.jp/taxes/shiraberu/taxanswer/gensen/2879.htm",
    zhSrc: "國稅廳 No.2879：非居住者等から土地等を購入したとき",
    enSrc: "National Tax Agency No. 2879: buying land from a non-resident",
  },
  {
    zh: "印紙稅（買賣契約書）",
    en: "Stamp tax on the sale contract",
    zhNote: "不動產買賣契約書屬於要貼印紙的文書，賣方買方通常各持一份、各自負擔。",
    enNote: "A real estate sale contract is a taxable document for stamp tax; seller and buyer usually each keep a copy and pay for their own.",
    url: "https://www.nta.go.jp/taxes/shiraberu/taxanswer/inshi/7124.htm",
    zhSrc: "國稅廳 No.7124：不動産の譲渡に関する契約書（印紙稅）",
    enSrc: "National Tax Agency No. 7124: stamp tax on real estate transfer contracts",
  },
  {
    zh: "抵押權塗銷登記（還有房貸時）",
    en: "Cancelling the mortgage registration (if a loan remains)",
    zhNote: "房貸還清後，要向法務局辦抵当権抹消登記，才能把房子乾淨地交給買方；登記通常委託司法書士，會有登記與報酬費用。",
    enNote: "Once the loan is repaid, the mortgage must be removed at the Legal Affairs Bureau so the buyer receives a clean title. This is usually done through a judicial scrivener, which adds registration and professional fees.",
    url: "https://houmukyoku.moj.go.jp/homu/fudosan_online02.html",
    zhSrc: "法務局：住宅ローン等を完済したとき（抵当権抹消）",
    enSrc: "Legal Affairs Bureau: after paying off a housing loan (mortgage cancellation)",
  },
];

const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";

export default function SellingItems({ locale = "zh-Hant", checked = SELLING_CHECKED }: { locale?: "zh-Hant" | "en"; checked?: string }) {
  const en = locale === "en";
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <section aria-labelledby={`${id}-h`} className="mt-12" data-testid="hc-selling">
      <h2 id={`${id}-h`} className="text-xs font-mono tracking-[0.2em] uppercase text-(--muted)">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={`${id}-body`}
          onClick={() => setOpen((v) => !v)}
          className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 text-left uppercase tracking-[0.2em] outline-hidden focus-visible:outline-2 focus-visible:outline-(--accent)"
          data-testid="hc-selling-toggle"
        >
          <span>{en ? "Costs to think about when you sell" : "賣出時要考慮的項目"}</span>
          <span aria-hidden className="font-sans text-base normal-case tracking-normal">{open ? "−" : "+"}</span>
        </button>
      </h2>
      <Collapse open={open}>
        <div id={`${id}-body`} className="space-y-4 pt-3 text-sm font-light leading-relaxed text-(--text)">
          <p className="text-xs text-(--muted)">
            {en
              ? `This tool does not estimate a sale. Below is only a checklist of items you will run into, each with its official page (checked ${checked}). No rates or amounts are given on purpose.`
              : `這個工具不試算賣出，下面只列出會碰到的項目，每項附官方頁面（查證日 ${checked}）。刻意不寫稅率與金額。`}
          </p>
          <ul className="space-y-4">
            {ITEMS.map((it) => (
              <li key={it.url} className="border-l border-(--border) pl-4">
                <p className="font-normal">{en ? it.en : it.zh}</p>
                <p className="mt-1">{en ? it.enNote : it.zhNote}</p>
                <a href={it.url} className={`${link} mt-1 inline-block text-xs`} target="_blank" rel="noopener noreferrer">
                  {en ? it.enSrc : it.zhSrc}
                </a>
              </li>
            ))}
          </ul>
          <p className="text-xs text-(--muted)" data-testid="hc-selling-disclaimer">
            {en
              ? "Foreign owners face complicated tax rules. Ask a Japanese tax accountant (zeirishi) for the actual amount; this page gives no tax advice."
              : "實際稅額請洽日本稅理士，本頁不提供稅務建議。"}
          </p>
        </div>
      </Collapse>
    </section>
  );
}
