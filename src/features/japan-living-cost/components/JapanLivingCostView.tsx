import Link from "next/link";
import type { Route } from "next";
import { Suspense } from "react";
import PageShell from "@/shared/layout/PageShell";
import Phrase from "@/shared/ui/Phrase";
import { RelatedPostsForTool } from "@/features/blog/components/RelatedLinks";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import LivingCost from "@/features/japan-living-cost/components/LivingCost";
import { CHECKED, SOURCES } from "@/features/japan-living-cost/lib/rates";

// 日本留學・打工度假每月預算試算（2026-12-12，工具盤點新點子）：計算在 LivingCost（client），這裡是頁框、說明、出處與查證日、問答。
// 為什麼不塞進 japan-home-cost／rent-cost：前者是買房的一次性與持有成本、後者是入住前的初期費用，都不是「每個月固定要付的生活費與制度費」。
const HREF = "/tools/japan-living-cost";
const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";

export default function JapanLivingCostView() {
  return (
    <PageShell
      narrow
      backHref={"/tools" as Route}
      backLabel="返回小工具"
      eyebrow="Tools · Japan Living Cost"
      title={<Phrase>日本留學・打工度假每月預算</Phrase>}
      intro="選身分、城市、剛到或第二年起，填房租、伙食、交通，算出每個月要準備多少；國民健康保險、國民年金、住民稅照官方公布的率算，附出處與查證日。"
    >
      <ToolJsonLd href={HREF} />
      <p className="text-xs font-light text-(--muted)">查證日：{CHECKED} · 來源：日本年金機構、福岡市、東京特別區、厚生勞動省公布的數字（出處列在頁尾）</p>
      {/* fallback 高度：身分三格＋五格支出＋工時，手機約 1300px、桌機約 800px */}
      <Suspense fallback={<div className="min-h-[1300px] sm:min-h-[800px]" />}>
        <LivingCost />
      </Suspense>

      <section aria-labelledby="lc-first" className="mt-16 space-y-3 text-sm font-light leading-relaxed text-(--text)">
        <h2 id="lc-first" className="text-xs font-mono tracking-[0.2em] uppercase text-(--muted)">
          第 1 年和第 2 年哪裡不一樣
        </h2>
        <ul className="list-disc space-y-2 pl-5">
          <li>國保和住民稅都看「前一年的所得」。剛到的第 1 年前年在日本沒有所得，國保只剩均等割（和福岡市的平等割）的 3 成，住民稅通常還沒有通知。</li>
          <li>第 2 年起，前一年在日本打工的收入才會算進來：薪水變多，國保的所得割和住民稅就出現。年收入約 110 萬日圓以下的話住民稅仍是非課稅。</li>
          <li>國民年金不看所得，20 歲以上住在日本就要加入；留學生可以用學生納付特例先不繳，打工度假沒有這個特例。</li>
          <li>如果在公司全職上班、加入公司的社會保險，就不用再加入國保與國民年金，這個工具算的是只做打工、住民票在日本的情況。</li>
        </ul>
      </section>

      <p className="mt-12 border-l-2 border-(--accent) pl-4 text-sm font-light text-(--text)" data-testid="lc-disclaimer">
        這是費用試算，不是稅務或簽證建議；單人、40 歲未滿、沒有扶養、只有日本的打工薪資，其他情況以區役所與官方通知為準。
      </p>

      <div className="mt-12">
        <ToolFaq href={HREF} />
      </div>
      <ToolNote href={HREF} related={<RelatedPostsForTool href="/tools/japan-living-cost" inFold />}>
        <p>
          房租、伙食、交通、水電網路手機、其他這五格是你自己估的，工具預設（福岡房租 5 萬、東京 7 萬日圓等）只是起點，不是統計。要估房租與入住前一次付多少，用{" "}
          <Link href={"/tools/rent-cost" as Route} className={link}>
            日本租屋初期費用
          </Link>
          ；日圓換台幣看{" "}
          <Link href={"/tools/jpy" as Route} className={link}>
            日幣換匯比價
          </Link>
          。輸入的數字只在你的瀏覽器裡計算，不會上傳。
        </p>
        <p>
          簡化的地方：國保只算 40 歲未滿的單人世帶（沒有介護分）；所得只有給與、用福岡市公布的計算表換算（收入 359 萬日圓以上不在範圍）；國保與住民稅都沒扣社會保險料控除（會多算一點）；國保年度中途加入是否月割，福岡市頁面沒寫，工具用年額÷12。
          東京 23 區的國保用特別區共通率，減額基準用全國共通的政令基準（福岡市頁面所載，東京沒逐頁確認）；住民稅用 10% 所得割。2026 年 12 月起國稅廳網站暫停，給與所得改引福岡市公布的表。
        </p>
        <p>出處（查證日 {CHECKED}）：</p>
        <ul className="space-y-1">
          {SOURCES.map((s) => (
            <li key={s.id}>
              <a href={s.url} className={link} target="_blank" rel="noopener noreferrer">
                {s.zh}
              </a>
            </li>
          ))}
        </ul>
      </ToolNote>
    </PageShell>
  );
}
