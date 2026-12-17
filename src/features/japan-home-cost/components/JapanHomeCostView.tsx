import Link from "next/link";
import type { Route } from "next";
import { Suspense } from "react";
import PageShell from "@/shared/layout/PageShell";
import Phrase from "@/shared/ui/Phrase";
import { RelatedPostsForTool } from "@/features/blog/components/RelatedLinks";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import { toolPath, toolUiEn } from "@/shared/registry/tool-en";
import SellingItems from "@/features/japan-home-cost/components/SellingItems";
import HomeCost from "@/features/japan-home-cost/components/HomeCost";
import { CHECKED, EXPIRY, NONRES_WITHHOLD, SRC, type SourceId } from "@/features/japan-home-cost/lib/rates";

// 日本買房・持有成本試算（2026-12-10）：中英文共用的頁框。計算在 HomeCost（client），這裡是說明、出處與查證日、問答。
// 給「考慮在日本買小套房的台灣人」的通用試算：不放站長自己的物件或任何個人資料，也不放推廣連結。
const HREF = "/tools/japan-home-cost";
const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";
const SHOWN: SourceId[] = ["acqPref", "acqMlit", "localTaxLaw", "regLaw", "specialLaw", "specialOrder", "stampLaw", "brokerNotice", "brokerGuide", "fixedSoumu", "fukuokaCity", "fukuokaCityPlan", "newHouse", "repairGuide", "condoSurvey", "incomeLaw", "recoveryLaw", "twFx", "twRemit"];

export default function JapanHomeCostView({ locale = "zh-Hant" }: { locale?: "zh-Hant" | "en" }) {
  const en = locale === "en";
  return (
    <PageShell
      narrow
      locale={locale}
      backHref={toolPath(locale, "/tools") as Route}
      backLabel={en ? toolUiEn.backToTools : "返回小工具"}
      eyebrow="Tools · Japan Home Cost"
      title={en ? "Buying a Home in Japan: Closing and Holding Costs" : <Phrase>日本買房・持有成本試算</Phrase>}
      intro={
        en
          ? "Enter the price, floor area and year built to see the cash you need at closing on top of the price (agent fee, acquisition tax, registration tax, stamp tax), the yearly holding cost (fixed asset tax, city planning tax, management fee, repair reserve) and a 10-year total, with NT$ conversion. Written for buyers from Taiwan who will not live there full-time."
          : "輸入成交價、面積、新築年，算出交屋前除了房價還要準備多少（仲介費、不動產取得稅、登錄免許稅、印紙稅）、每年持有成本（固定資產稅、都市計畫稅、管理費、修繕積立金）與 10 年合計，換成新台幣。寫給不會長住日本的台灣買家。"
      }
    >
      <ToolJsonLd href={HREF} locale={locale} />
      <p className="text-xs font-light text-(--muted)">{en ? `Tax rates checked ${CHECKED} · Sources: official pages and law texts (listed at the bottom)` : `稅率查證日：${CHECKED} · 來源：日本官方頁面與法令原文（出處列在頁尾）`}</p>
      {/* fallback 高度：輸入 3 格＋3 個勾選＋收合的進階＋結論，手機約 900px、桌機約 600px */}
      <Suspense fallback={<div className="min-h-[900px] sm:min-h-[600px]" />}>
        <HomeCost locale={locale} />
      </Suspense>

      <section aria-labelledby="hc-nonres" className="mt-16 space-y-3 text-sm font-light leading-relaxed text-(--text)">
        <h2 id="hc-nonres" className="text-xs font-mono tracking-[0.2em] uppercase text-(--muted)">
          {en ? "If you do not live in Japan" : "不住在日本的人要知道"}
        </h2>
        <ul className="list-disc space-y-2 pl-5">
          {en ? (
            <>
              <li>The housing deductions and reduced rates for used homes require you to live in the home; owners who stay abroad usually pay the full rates. The tool assumes this unless you tick the box.</li>
              <li>If you do not live in the city, you have to appoint a tax agent (nozei kanrinin) to receive tax notices and pay on your behalf (Local Tax Act, Art. 355).</li>
              <li>When a non-resident sells, the buyer generally withholds {(NONRES_WITHHOLD * 100).toFixed(2)}% of the price as income tax. The tool does not estimate a sale; check the National Tax Agency for the latest rules.</li>
            </>
          ) : (
            <>
              <li>中古屋的不動產取得稅控除、登錄免許稅住宅減輕都要「自己住進去」；不住在日本的屋主通常用本則稅率。工具預設不勾「自己住進去」。</li>
              <li>不住在該市町村的人，要指定「納稅管理人」代收稅單、代繳（地方稅法第 355 條）。</li>
              <li>非居住者出售時，買方原則上要從價金預扣 {(NONRES_WITHHOLD * 100).toFixed(2)}%（所得稅 10% 加復興特別所得稅）。工具不算出售，規定以國稅廳最新公告為準。</li>
            </>
          )}
        </ul>
      </section>

      <SellingItems locale={locale} />

      <section aria-labelledby="hc-src" className="mt-12 space-y-3" data-testid="hc-sources">
        <h2 id="hc-src" className="text-xs font-mono tracking-[0.2em] uppercase text-(--muted)">
          {en ? `Sources, checked ${CHECKED}` : `稅率出處（查證日 ${CHECKED}）`}
        </h2>
        <p className="text-xs font-light leading-relaxed text-(--muted)">
          {en
            ? "Every rate was checked against the official page or the law text on this date. The National Tax Agency website was suspended from 9 December 2026, so registration, stamp and income tax were checked against the statutes on e-Gov instead. Several special rates end soon; follow the latest official notice:"
            : "每個稅率都在這天對過官方頁或法條原文。國稅廳網站 2026-12-09 起暫停服務，所以登錄免許稅、印紙稅、所得稅改用 e-Gov 法令原文查證。以下特例快到期，以官方最新公告為準："}
        </p>
        <ul className="space-y-1 text-xs font-light text-(--text)">
          {EXPIRY.map((e) => (
            <li key={e.until + e.en}>
              <span className="font-mono">{e.until}</span>
              {en ? ": " : "："}
              {en ? e.en : e.zh}
            </li>
          ))}
        </ul>
        <ul className="space-y-1.5 text-xs font-light leading-relaxed">
          {SHOWN.map((id) => (
            <li key={id}>
              <a href={SRC[id].url} className={link} target="_blank" rel="noopener noreferrer">
                {en ? SRC[id].en : SRC[id].zh}
              </a>
            </li>
          ))}
        </ul>
      </section>

      <p className="mt-12 border-l-2 border-(--accent) pl-4 text-sm font-light text-(--text)" data-testid="hc-disclaimer">
        {en
          ? "This is a cost estimate, not investment or tax advice. Actual amounts follow the official notices and your professionals' figures."
          : "這是費用試算，不是投資或稅務建議；實際金額以官方通知與專業人士為準。"}
      </p>

      <div className="mt-12">
        <ToolFaq href={HREF} locale={locale} />
      </div>
      <ToolNote href={HREF} locale={locale} related={<RelatedPostsForTool href="/tools/japan-home-cost" inFold locale={locale} />}>
        {en ? (
          <>
            <p>
              Simplifications: floor-area rules use the unit&apos;s own floor area (the acquisition tax actually adds a share of the common areas); property tax uses the assessed value directly, without the burden-adjustment rules that can make the taxable base lower; assessed values are held flat for 10 years (they are revised every 3 years, usually downward for buildings). When only a year is entered, the year that straddles a rule change is counted on the side that costs you more.
            </p>
            <p>
              NT$ uses this site&apos;s cached Bank of Taiwan rate; see the{" "}
              <Link href={toolPath("en", "/tools/jpy")} className={link}>
                yen exchange comparison
              </Link>
              . For rentals, see the{" "}
              <Link href={toolPath("en", "/tools/rent-cost")} className={link}>
                Japan rental move-in cost
              </Link>
              . Your numbers are calculated in the browser and never sent anywhere.
            </p>
          </>
        ) : (
          <>
            <p>
              簡化的地方：面積條件用專有面積判斷（不動產取得稅實際還加共用部分持分）；固定資產稅直接用評價額算，沒算可能讓課稅標準更低的「負擔調整」；評價額 10 年不變（實際每 3 年評價替え，建物通常往下）。只填年份時，跨規則改變的那一年算成對你比較貴的那一邊。
            </p>
            <p>
              新台幣用站上快取的臺灣銀行牌價，比價看{" "}
              <Link href="/tools/jpy" className={link}>
                日幣換匯比價
              </Link>
              ；租屋看{" "}
              <Link href="/tools/rent-cost" className={link}>
                日本租屋初期費用
              </Link>
              、坪數換算看{" "}
              <Link href="/tools/area" className={link}>
                坪・畳・㎡ 換算
              </Link>
              。輸入的數字只在你的瀏覽器裡計算，不會上傳。
            </p>
          </>
        )}
      </ToolNote>
    </PageShell>
  );
}
