import Link from "next/link";
import type { Route } from "next";
import { Suspense } from "react";
import PageShell from "@/shared/layout/PageShell";
import Phrase from "@/shared/ui/Phrase";
import RentCost from "@/features/rent-cost/components/RentCost";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import type { Locale } from "@/shared/i18n/config";
import { toolPath, toolUiEn } from "@/shared/registry/tool-en";

// 中英日三種語言共用的畫面（2026-12-02）：輸入框跟結果在 RentCost（client），這裡只有頁框、說明、問答
const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";
const SRC = "https://www.mlit.go.jp/notice/noticedata/sgml/1970/26197000/26197000.html";

export default function RentCostView({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  const ja = locale === "ja";
  return (
    <PageShell
      narrow
      locale={locale}
      backHref={(ja ? "/ja/tools" : (toolPath(locale, "/tools") as string)) as Route}
      backLabel={ja ? "旅行ツール一覧" : en ? toolUiEn.backToTools : "返回小工具"}
      eyebrow={ja ? "Tools · 賃貸の初期費用" : "Tools · Rent Cost"}
      title={ja ? "賃貸の初期費用シミュレーション" : en ? "Japan Rental Move-in Cost" : <Phrase>日本租屋初期費用試算</Phrase>}
      intro={
        ja
          ? "家賃・敷金・礼金・仲介手数料などを入力すると、入居前に用意する金額の合計がわかります。仲介手数料は法定の上限もチェックします。"
          : en
            ? "Enter the rent, deposit, key money, agent fee and the rest to see the total to prepare before you move in. The agent fee is checked against its legal cap."
            : "輸入月租、敷金、礼金、仲介手数料這些，算出入住前要先準備多少日圓；仲介手数料會照法定上限檢查。"
      }
    >
      <ToolJsonLd href="/tools/rent-cost" locale={locale} />
      {/* fallback 高度：輸入欄 10 格＋重設鈕，手機約 640px、桌機約 340px（實測後再調） */}
      <Suspense fallback={<div className="min-h-[640px] sm:min-h-[340px]" />}>
        <RentCost locale={locale} />
      </Suspense>
      <ToolFaq href="/tools/rent-cost" locale={locale} />
      <ToolNote href="/tools/rent-cost" locale={locale}>
        {ja ? (
          <>
            <p>
              法的な上限があるのは仲介手数料だけです（宅地建物取引業法・国土交通省告示）。居住用建物の賃貸借では、依頼者の一方から受け取れるのは家賃の0.5か月分＋消費税まで。依頼を受けるときに承諾を得ていれば超えられますが、貸主・借主の合計は1か月分＋消費税までです。
              敷金・礼金・保証会社・火災保険・鍵交換には共通の上限がなく、このツールは入力された数字を足しているだけです。空き家等の特例や事業用物件は計算に含みません。
            </p>
            <p>
              出典：
              <a href={SRC} className={link} target="_blank" rel="noopener noreferrer">
                国土交通省告示（宅地建物取引業者が受けることのできる報酬の額）
              </a>
              。台湾ドルへの換算は
              <Link href="/ja/tools/jpy" className={link}>
                日本円レート比較
              </Link>
              をご覧ください。入力した数字はブラウザの中だけで計算され、送信されません。
            </p>
          </>
        ) : en ? (
          <>
            <p>
              Only the agent fee has a legal cap (the Real Estate Transaction Business Act and a Ministry of Land, Infrastructure, Transport and Tourism notice). For residential leases an agent may charge one party at most 0.5 month of rent plus consumption tax; more is possible only with that party&apos;s prior consent, and the landlord and tenant fees together stay within 1 month plus tax.
              Deposit, key money, guarantor, fire insurance and lock exchange have no common cap; the tool simply adds the numbers you enter. The special rules for vacant houses and commercial properties are not covered.
            </p>
            <p>
              Source:{" "}
              <a href={SRC} className={link} target="_blank" rel="noopener noreferrer">
                MLIT notice on agent fees (in Japanese)
              </a>
              . To convert yen into NT$, see the{" "}
              <Link href={toolPath("en", "/tools/jpy")} className={link}>
                yen exchange comparison
              </Link>
              ; for how big a 6-tatami room is, use the{" "}
              <Link href={toolPath("en", "/tools/area")} className={link}>
                tsubo, tatami and m² converter
              </Link>
              . Your numbers are calculated in the browser and never sent anywhere.
            </p>
          </>
        ) : (
          <>
            <p>
              有法定上限的只有仲介手数料（宅地建物取引業法、國土交通省告示）：居住用房屋的租賃，仲介向一方收的上限是月租 0.5 個月加消費稅；事前取得該方承諾才能超過，但貸主＋借主合計不超過 1 個月加稅。
              敷金、礼金、保証会社、火災保険、鍵交換都沒有統一上限，工具只是把你輸入的數字加起來。空き家等的特例、事業用物件不在計算範圍。
            </p>
            <p>
              出處：
              <a href={SRC} className={link} target="_blank" rel="noopener noreferrer">
                國土交通省告示（仲介報酬上限）
              </a>
              。想知道 6 畳是幾坪，用{" "}
              <Link href="/tools/area" className={link}>
                坪・畳・㎡ 換算
              </Link>
              ；日圓換台幣看{" "}
              <Link href="/tools/jpy" className={link}>
                日幣換匯比價
              </Link>
              。輸入的數字只在你的瀏覽器裡計算，不會上傳。
            </p>
          </>
        )}
      </ToolNote>
    </PageShell>
  );
}
