import Link from "next/link";
import { Suspense } from "react";
import TaxFreeCalc from "@/features/japan-tax/components/TaxFreeCalc";
import TaxFreeRules from "@/features/japan-tax/components/TaxFreeRules";
import type { Locale } from "@/shared/i18n/config";
import { toolPath } from "@/shared/registry/tool-en";
import WidgetBoundary from "@/shared/ui/WidgetBoundary";

// 日本退稅試算（原 /tools/tax-free，2026-12-02 併進 /tools/japan-tax 的 #refund 分頁）：三種語言共用。
// 2026-11-30 做的：日本免稅（退稅）試算。2026-11-01 起改成リファンド方式，規則依據在 features/japan-tax/lib/japan-tax.ts
// 常見問答不在這裡：合併後整頁只輸出一份 FAQPage（japan-tax 那頁底下）
const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";
const NOTE = "text-xs text-(--muted) font-light leading-relaxed space-y-2";

export default function TaxFreePanel({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  const ja = locale === "ja";
  return (
    <>
      {/* 佔位高度＝工具載入後的實際高度（手機 411px／桌機 1280px 量的，上限 900px）：原本 min-h-[420px] 太矮，A21s 上工具出現時把下面的說明往下推（2026-11-30，CLS 最高 0.081） */}
      <Suspense fallback={<div className="min-h-[832px] sm:min-h-[584px]" />}>
        <WidgetBoundary><TaxFreeCalc locale={locale} /></WidgetBoundary>
      </Suspense>
      <TaxFreeRules locale={locale} />
      <div className={`mt-16 pt-6 border-t border-(--border) ${NOTE}`}>
        {en ? (
          <>
            <p>
              The rules follow Japan&rsquo;s National Tax Agency document on revising the tax-free (export goods) system to the refund method, and its Q&amp;A, effective 1 November 2026: purchases by one traveler at one store on one day must total at least ¥5,000 before tax; the goods must be confirmed by customs at the airport or port you depart from within 90 days of the day after purchase; goods that are shipped separately do not qualify.
              The old split between general goods and consumables and the ¥500,000 consumables cap are abolished under the new system (Q&amp;A overview, Q4). How refunds are paid, and who bears any fee, is not set by law and depends on the store and refund operator. Data updated 2 December 2026. Rules may change again. Always follow the National Tax Agency&rsquo;s latest notices and the store&rsquo;s own explanation.
            </p>
            <p>
              This tab calculates the consumption tax only; a store or refund operator may charge a handling fee, so the amount you actually get back can be lower. When working back from a tax-included amount, rounding can differ from the store by ¥1, so if you are right at the threshold, trust the receipt. The NT$ figure uses today&rsquo;s best cash selling rate (full comparison in the{" "}
              <Link href={toolPath("en", "/tools/jpy")} className={link}>
                yen exchange comparison
              </Link>
              ).
            </p>
            <p>
              For ordinary before-tax and after-tax conversion, use the <a href="#tax" className={link}>consumption tax tab</a>.
            </p>
          </>
        ) : ja ? (
          <>
            <p>
              ルールの根拠は、国税庁の「輸出物品販売場制度のリファンド方式への見直し」とそのQ&amp;A（令和8年11月1日施行）です：同じ旅行者が同じ店で同じ日に買った商品の税抜合計が5,000円以上であること、購入日の翌日から90日以内に出国する空港・港で税関の確認を受けること、別送した商品は対象外であること。
              旧制度の「一般物品・消耗品」の区分と消耗品の50万円の上限は、新制度で廃止されます（国税庁Q&A概要編 問4）。返金の方法や手数料は法令に定めがなく、店舗や返金事業者によります。データ更新日は2026年12月2日です。制度はまた変わる可能性があります。必ず国税庁の最新の案内と、各店舗の説明に従ってください。
            </p>
            <p>
              このタブが計算するのは消費税そのものです。店舗や還付を扱う事業者が手数料を取る場合があり、実際に戻る金額はこれより少なくなることがあります。税込の金額から逆算するときは、端数の処理が店と1円ずれることがあるので、基準ぎりぎりのときはレシートを優先してください。台湾ドルの金額は、本日のもっとも低い日本円の現金売りレートを使った目安です（比較は
              <Link href="/ja/tools/jpy" className={link}>
                日本円レート比較
              </Link>
              へ）。
            </p>
            <p>
              通常の税込・税抜の計算は<a href="#tax" className={link}>消費税計算のタブ</a>をご覧ください。
            </p>
          </>
        ) : (
          <>
            <p>
              規則依據国税庁「輸出物品販売場制度のリファンド方式への見直し」及其 Q&amp;A（令和 8 年 11 月 1 日起實施，官方連結在上方對照表下面）：同一位旅客、同一家店、同一天的稅抜合計滿 5,000 日圓；購買日翌日起 90 天內從出境的機場或港口讓海關確認；別送的商品拿不到退稅。
              一般物品／消耗品的區分與消耗品 50 萬日圓上限在新制廢止（国税庁 Q&amp;A 概要編 問 4）。怎麼退、手續費誰出，法令沒有規定，依店家與退稅業者。資料更新日 2026-12-02；制度可能再調整，一切以國稅庁最新公告與店家說明為準。
            </p>
            <p>
              這裡只算消費稅本身；店家或退稅業者可能另收手續費，實際退回金額會比較少。含稅金額反推稅抜時，小數的處理可能跟店家差 1 日圓，剛好卡在門檻時以收據為準。台幣換算用今天最優惠的現金賣出價（詳細比價在{" "}
              <Link href="/tools/jpy" className={link}>
                日幣換匯比價
              </Link>
              ）。
            </p>
            <p>
              一般的稅抜／稅込換算看上面的<a href="#tax" className={link}>消費稅換算</a>分頁。
            </p>
          </>
        )}
      </div>
    </>
  );
}
