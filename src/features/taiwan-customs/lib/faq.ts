import type { FaqItem } from "@/shared/registry/faq-sources";
import { SRC } from "@/features/taiwan-customs/lib/rules";

// 回台灣入境免稅額（2026-12-08）：答案全部出自關務署、防檢署、全國法規資料庫，查證日寫在每題裡
const src = (s: (typeof SRC)[keyof typeof SRC]) => ({ label: s.zh, labelJa: s.ja, labelEn: s.en, url: s.url, ...(s.enUrl && { urlEn: s.enUrl }) });

export const TAIWAN_CUSTOMS_FAQ: FaqItem[] = [
  {
    q: "從日本回台灣，酒可以帶幾瓶免稅？",
    a: "截至 2026-12，年滿 18 歲的旅客每人酒類免稅總量 1.5 公升（約兩瓶 720ml 清酒），不是算瓶數。超過要走紅線申報繳稅，申報後旅客最多 5 公升。",
    qEn: "How much alcohol can I bring into Taiwan duty-free?",
    aEn: "As of December 2026, each traveler aged 18 or over can bring 1.5 liters of alcohol duty-free in total (about two 720 ml bottles), counted by volume, not by bottle. Above that, use the red channel, declare it and pay tax; the most a traveler can bring is 5 liters.",
    qJa: "台湾に入国するとき、お酒は何本まで免税ですか？",
    aJa: "2026年12月時点で、18歳以上の旅客1人につき酒類は合計1.5リットルまで免税です（四合瓶なら約2本）。本数ではなく量で数えます。超えたら赤の検査台で申告して納税、申告しても旅客は5リットルまでです。",
    source: src(SRC.tobaccoAlcohol),
  },
  {
    q: "香菸可以帶幾條？",
    a: "截至 2026-12，年滿 20 歲免稅捲菸 200 支（1 條），或雪茄 25 支，或加熱菸 200 支，三選一。超過要申報，旅客申報上限捲菸 5 條（1,000 支）。加熱菸只限衛福部核定的指定菸品。",
    qEn: "How many cigarettes can I bring into Taiwan?",
    aEn: "As of December 2026, travelers aged 20 or over can bring 200 cigarettes (one carton), or 25 cigars, or 200 heated tobacco sticks duty-free: choose one. Above that, use the red channel and declare them; the limit for travelers is 5 cartons (1,000 cigarettes). Heated tobacco must be a designated product approved by Taiwan's Ministry of Health and Welfare. E-cigarettes are banned.",
    qJa: "たばこは何カートンまで持ち込めますか？",
    aJa: "2026年12月時点で、20歳以上は紙巻たばこ200本（1カートン）、または葉巻25本、または加熱式たばこ200本のいずれかが免税です。超えたら申告が必要で、旅客の上限は紙巻たばこ5カートン（1,000本）。加熱式たばこは台湾で認められた「指定たばこ」に限られます。",
    source: src(SRC.tobaccoAlcohol),
  },
  {
    q: "沒申報被查到超量的菸酒會怎樣？",
    a: "依關務署菸酒頁，超量又沒申報的菸酒會被沒入，並按數量罰鍰，例如酒精度超過 10% 的酒每公升 2,000 元、捲菸每 200 支 1,000 元。",
    qEn: "What happens if I do not declare tobacco or alcohol over the limit?",
    aEn: "According to Customs, undeclared excess tobacco and alcohol are confiscated, and fines apply by quantity. For example, the fine is NT$2,000 per liter for alcohol above 10% ABV and NT$1,000 per 200 cigarettes.",
    qJa: "申告せずに上限を超えたお酒やたばこが見つかるとどうなりますか？",
    aJa: "関務署のページによると、申告しなかった超過分は没収され、量に応じて罰金があります。例：アルコール度数10%超の酒は1リットルあたり2,000台湾ドル、紙巻たばこは200本あたり1,000台湾ドル。",
    source: src(SRC.tobaccoAlcohol),
  },
  {
    q: "回台灣其他東西的免稅額是多少？",
    a: "截至 2026-12，菸酒與管制品以外的行李物品，完稅價格總值新臺幣 3 萬 5 千元以下免稅（要合於自用家用）；用過的東西單件或一組 1 萬元以下也免稅。超過要走紅線申報。",
    qEn: "What is the duty-free allowance for other goods when entering Taiwan?",
    aEn: "As of December 2026, other baggage items (not alcohol, tobacco or controlled goods) are duty-free up to NT$35,000 in total taxable value, if they are for personal or household use. Used personal items worth NT$10,000 or less per piece or set are also exempt. Above that, use the red channel and declare them.",
    qJa: "その他の品物の免税範囲はいくらですか？",
    aJa: "2026年12月時点で、たばこ・酒類・規制品を除く手荷物は、課税価格の合計が3万5千台湾ドル以下なら免税です（自分や家庭で使うものに限る）。使用済みの品物は1点（1組）1万台湾ドル以下も免税。超えたら赤の検査台で申告します。",
    source: src(SRC.dutyFree),
  },
  {
    q: "日本的感冒藥、保健食品可以帶多少？",
    a: "非處方藥（成藥）、錠狀膠囊狀保健食品都是每種最多 12 瓶（盒），合計不超過 36 瓶（盒）；處方藥沒有處方箋限 2 個月用量。日拋隱形眼鏡每種度數 60 片。",
    qEn: "How much medicine and how many supplements can I bring into Taiwan?",
    aEn: "Non-prescription medicine and supplements in tablet or capsule form are limited to 12 bottles or boxes of each kind and 36 in total. Prescription medicine without a prescription is limited to a 2-month supply. Daily contact lenses are limited to 60 lenses per power.",
    qJa: "日本の風邪薬やサプリはどれくらい持ち込めますか？",
    aJa: "市販薬と錠剤・カプセルの健康食品は、それぞれ1種類12個まで、合計36個まで。処方薬は処方箋がなければ2か月分まで。1日使い捨てコンタクトは度数ごとに60枚までです。",
    source: src(SRC.drugs),
  },
  {
    q: "日本的肉乾、香腸可以帶回台灣嗎？",
    a: "不要帶。依防檢署，肉類產品要附出口國政府的動物檢疫證明書、而且工廠要經防檢署認可才能輸入，一般伴手禮沒有這些。沒申請檢疫，依動物傳染病防治條例第 45 條之 1 罰新臺幣 1 萬到 100 萬元。",
    qEn: "Can I bring meat products such as jerky or sausage into Taiwan?",
    aEn: "Do not bring them. Meat products need an animal quarantine certificate from the exporting country's government and a processing facility approved by Taiwan's Animal and Plant Health Inspection Agency, which ordinary souvenirs do not have. Bringing them in without quarantine carries a fine of NT$10,000 to NT$1,000,000 under Article 45-1 of the Act on the Prevention and Control of Infectious Animal Diseases.",
    qJa: "日本のジャーキーやソーセージは台湾に持ち込めますか？",
    aJa: "持ち込まないでください。台湾の動植物防疫検疫署によると、肉製品は輸出国政府の動物検疫証明書があり、認可された工場の製品でないと輸入できません。普通のお土産は該当しません。検疫を受けないと、動物伝染病防治条例第45条の1により1万〜100万台湾ドルの罰金です。",
    source: src(SRC.animalLaw),
  },
  {
    q: "帶多少現金回台灣要申報？",
    a: "新臺幣現金以 10 萬元為限、人民幣 2 萬元為限，超過要申報、超過部分不能帶入；外幣（含日圓）超過等值 1 萬美元要申報。",
    qEn: "How much cash must I declare when entering Taiwan?",
    aEn: "Cash is limited to NT$100,000 and RMB 20,000; above that, you must declare it, and the excess cannot be brought in. Foreign currency (including yen) worth more than US$10,000 must be declared.",
    qJa: "現金はいくらから申告が必要ですか？",
    aJa: "台湾ドル現金は10万元まで、人民元は2万元までで、超えたら申告が必要で超過分は持ち込めません。円などの外貨は1万米ドル相当を超えたら申告します。",
    source: src(SRC.cash),
  },
];
