import type { FaqItem, FaqSource } from "@/shared/registry/faq-sources";
import { SRC } from "./rates";

// 日本買房・持有成本試算的常見問答（2026-12-10）。數字跟 rates.ts 同一份查證（2026-12-10），改稅率時兩邊一起改。
const src = (s: { zh: string; en: string; url: string }): FaqSource => ({ label: s.zh, labelEn: s.en, url: s.url });

export const JAPAN_HOME_COST_FAQ: FaqItem[] = [
  {
    q: "台灣人在日本買房，交屋前除了房價還要準備多少？",
    a: "沒有官方統計，要逐項算：仲介費上限約 3.3%（400 萬日圓以上，含稅）、登錄免許稅（土地 1.5%、建物 2%，乘的是固定資產評價額不是房價）、印紙稅、司法書士報酬，加上交屋後幾個月才寄來的不動產取得稅（住宅與土地 3%，到 2027-03-31）。不在日本住、不遷住民票的話，中古屋的取得稅控除與登錄免許稅住宅減輕通常都拿不到。以工具預設（1,500 萬日圓、35㎡ 中古、不自住、評價額用估算）為例，稅金加仲介費約 76 萬日圓、房價的 5% 左右，還沒算司法書士與其他雜費。",
    qEn: "Besides the price, how much cash does a foreign buyer need to close on a Japanese apartment?",
    aEn: "There is no official figure; it has to be added up item by item. The agent fee is capped at about 3.3% including tax (for prices over 4 million yen), registration tax is 1.5% on land and 2% on the building (charged on the assessed value, not the price), plus stamp tax, the judicial scrivener's fee and the acquisition tax that arrives months later (3% for homes and land until 31 March 2027). If you do not live in the home and register as a resident, the used-home deduction and the reduced registration rate usually do not apply. With the tool's defaults (15 million yen, 35 m², used, not owner-occupied, estimated assessed values), taxes plus the agent fee come to about 760,000 yen, around 5% of the price, before the scrivener's fee and other costs.",
    source: src(SRC.acqPref),
  },
  {
    q: "固定資產稅一年大概多少？",
    a: "建物：固定資產評價額 × 1.4%，加都市計畫稅（上限 0.3%，福岡市 0.3%）；土地：公寓每戶持分幾乎都在 200㎡ 以內，算小規模住宅用地，固定資產稅用評價額的 1/6、都市計畫稅用 1/3。新成屋在 2031-03-31 前新築、面積符合的話，前 3 年度（3 層以上耐火建築 5 年度）建物的固定資產稅減半（120㎡ 部分）。評價額寫在「固定資產評價證明書／公課證明書」上，跟成交價不同。",
    qEn: "How much is the yearly property tax on a Japanese condo?",
    aEn: "Building: assessed value x 1.4% fixed asset tax, plus city planning tax of up to 0.3% (Fukuoka City charges 0.3%). Land: a condo unit's land share is almost always under 200 m², so it counts as small residential land and is taxed on 1/6 of its value for fixed asset tax and 1/3 for city planning tax. Homes built by 31 March 2031 that meet the floor-area rule get the building's fixed asset tax halved (on up to 120 m²) for 3 years, or 5 years for fire-resistant buildings of 3 floors or more. The assessed value is on the municipality's assessment certificate and differs from the price you paid.",
    source: src(SRC.newHouse),
  },
  {
    q: "修繕積立金會一直漲嗎？要準備多少？",
    a: "很多新建案用「段階增額積立方式」：一開始收得少、之後分幾次調高。國交省 2024 年的指引建議最初金額不低於平均的 0.6 倍、最後不高於 1.1 倍，並列出計畫期間的平均目安：20 層以下、總樓地板 5,000㎡ 未滿的公寓約每㎡ 每月 335 日圓（大部分落在 235～430）。如果你買的物件現在遠低於這個數字，之後調漲的機率就高；工具可以切換「不漲／溫和／2 倍」三種情境看 10 年差多少。",
    qEn: "Will the repair reserve fund keep going up? How much should I budget?",
    aEn: "Many new buildings use a step-up plan: low at first, raised several times later. MLIT's 2024 guideline says the first amount should be at least 0.6x the plan's average and the last no more than 1.1x, and gives average benchmarks: for buildings under 20 floors with under 5,000 m² of total floor area, about 335 yen per m² per month (most fall between 235 and 430). If your building collects far less than that now, a raise is likely; switch the tool between no rise, moderate and double to see the 10-year difference.",
    source: src(SRC.repairGuide),
  },
  {
    q: "從台灣匯款到日本買房要注意什麼？",
    a: "一筆結匯新臺幣 50 萬元以上要填「外匯收支或交易申報書」；個人每年累積結購 500 萬美元以內可以直接辦，單筆 50 萬美元以上要附合約等文件給銀行確認。手續費有三種負擔方式：OUR 全部由你付、對方收到全額；SHA 你付台灣端，中間行與收款行從匯款裡扣；BEN 全部從匯款裡扣。賣方要收到的是足額，所以用 SHA／BEN 時要多匯一點。",
    qEn: "What should I know about wiring money from Taiwan to buy property in Japan?",
    aEn: "Any conversion of NT$500,000 or more needs a foreign exchange report form. Individuals can convert up to US$5 million a year directly, but a single transfer of US$500,000 or more needs the contract or other documents checked by the bank. Fees can be paid three ways: OUR, you pay everything and the seller gets the full amount; SHA, you pay the Taiwan side and the intermediary and receiving banks deduct theirs from the transfer; BEN, everything is deducted from the transfer. The seller needs the full amount, so with SHA or BEN send a little extra.",
    source: src(SRC.twFx),
  },
];
