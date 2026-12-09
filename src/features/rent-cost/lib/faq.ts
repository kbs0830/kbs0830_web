import type { FaqItem } from "@/shared/registry/faq-sources";
import { MLIT_FEE } from "@/shared/registry/faq-sources";

export const RENT_COST_FAQ: FaqItem[] = [
  {
    q: "日本租屋的仲介手續費（仲介手数料）上限是多少？",
    a: "截至 2026-12，居住用房屋的租賃，仲介向「一方」收的上限是月租 0.5 個月加消費稅（含稅 0.55 個月）；只有事前取得你的承諾，才能向借主多收，而且貸主＋借主合計不能超過月租 1 個月加稅（含稅 1.1 個月）。",
    qEn: "What is the legal cap on agent fees when renting in Japan?",
    aEn: "As of December 2026, for residential leases an agent may charge one party at most 0.5 month of rent plus consumption tax (0.55 month with tax). Charging the tenant more requires the tenant's prior consent, and the landlord and tenant fees together may not exceed 1 month of rent plus tax (1.1 months with tax).",
    qJa: "賃貸の仲介手数料の上限はいくらですか？",
    aJa: "2026年12月時点で、居住用建物の賃貸借では、依頼者の一方から受け取れる仲介手数料は家賃の0.5か月分＋消費税（税込0.55か月分）までです。依頼を受けるときに借主の承諾を得ていれば、それ以上受け取れますが、貸主と借主の合計は家賃1か月分＋消費税（税込1.1か月分）を超えられません。",
    source: MLIT_FEE,
  },
  {
    q: "敷金、禮金有上限嗎？",
    a: "沒有統一的法定上限，由合約與業者決定。敷金（押金）退租時扣掉原狀回復費後退還，禮金是給房東的謝禮、不退還。禮金 0 的物件也很常見。",
    qEn: "Is there a limit on deposit (shikikin) and key money (reikin)?",
    aEn: "There is no common legal cap; the contract and the agent decide. The deposit is refunded at move-out minus restoration costs, while key money is a gift to the landlord and is not refunded. Listings with zero key money are also common.",
    qJa: "敷金・礼金に上限はありますか？",
    aJa: "共通の法定上限はなく、契約と不動産会社によって決まります。敷金は退去時に原状回復費を差し引いて返金され、礼金は大家さんへのお礼で返金されません。礼金ゼロの物件も多くあります。",
  },
  {
    q: "日本租屋初期費用大概是月租的幾倍？",
    a: "沒有官方統計。工具預設的填法（敷金 1、禮金 1、仲介 1 個月、保證公司 50%、火災保險 1.5 萬、鍵交換 2 萬、當月半個月）算出來約 5.8 倍，但那只是常見的填法；你的合約寫幾個月、哪些項目有，結果就不同。",
    qEn: "Roughly how many months of rent are the move-in costs in Japan?",
    aEn: "There is no official statistic. The tool's default entries (deposit 1, key money 1, agent 1 month, guarantor 50%, fire insurance 15,000 yen, lock exchange 20,000 yen, half a month of pro-rated rent) come to about 5.8 months, but those are just commonly seen entries; your contract's terms decide the real number.",
    qJa: "賃貸の初期費用は、家賃の何か月分くらいですか？",
    aJa: "公的な統計はありません。このツールの初期値（敷金1・礼金1・仲介手数料1か月・保証会社50%・火災保険1.5万円・鍵交換2万円・入居月は半月分の日割り）で計算すると約5.8か月分ですが、これは一般的な入力例にすぎません。実際は契約内容で変わります。",
  },
  {
    q: "仲介手数料是用月租還是月租＋管理費算？",
    a: "工具以「月租」算（不含管理費・共益費），一般居住用租賃照這個基準。實際用哪個金額請看業者的重要事項說明書或估價單。",
    qEn: "Is the agent fee based on rent alone or rent plus the management fee?",
    aEn: "The tool uses the monthly rent only (not the management fee), the usual basis for ordinary residential leases. Check the agent's explanation of important matters or estimate for the figure they actually used.",
    qJa: "仲介手数料は、家賃だけで計算しますか？管理費も含みますか？",
    aJa: "このツールは家賃のみ（管理費・共益費を除く）で計算します。一般的な居住用賃貸の基準です。実際の金額は、不動産会社の重要事項説明書や見積書で確認してください。",
  },
];
