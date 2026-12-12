import type { FaqItem } from "@/shared/registry/faq-sources";
import { AIR, CHECKED, EPACKET, SEA, SRC } from "@/features/tw-jp-parcel/data/rates";
import { airTwd, emsTwd, epacketTwd, nt, seaTwd } from "@/features/tw-jp-parcel/lib/compare";

// 台灣寄日本包裹運費（2026-12-12）：數字都從 data/rates.ts 與 compare.ts 來（中華郵政官網原文，查證日 CHECKED），只有中文版。
export const TW_JP_PARCEL_FAQ: FaqItem[] = [
  {
    q: "台灣寄日本包裹哪個方式最便宜、最快？",
    a: `${CHECKED} 查中華郵政官網：2 公斤以內的小東西，國際 e 小包最便宜（1 公斤 ${nt(epacketTwd(1))}）；超過 2 公斤改看水陸（海運）包裹（5 公斤 ${nt(seaTwd(5))}，但官網寫 15 至 25 天）與航空包裹（5 公斤 ${nt(airTwd(5))}，7 至 10 天）；最快的是 EMS 國際快捷（5 公斤 ${nt(emsTwd(5))}，2 至 3 天）。實際金額輸入重量就會算。`,
    source: SRC.airParcel,
  },
  {
    q: "寄到日本有重量限制嗎？",
    a: `國際 e 小包每件限 ${EPACKET.maxKg} 公斤；航空包裹、水陸包裹與 EMS 寄日本每件都限 ${AIR.maxKg} 公斤。費用用實際重量與材積重量（長×寬×高公分÷6,000）取較重者，所以大而輕的箱子要先量尺寸。水陸包裹以 1 公斤為單位（起重 ${nt(SEA.baseTwd)}、每續重 1 公斤加 ${nt(SEA.stepTwd)}）。`,
    source: SRC.parcelDays,
  },
  {
    q: "寄去日本要付關稅嗎？",
    a: "日本稅關：課稅價格合計 1 萬日圓以下的物品，關稅與消費稅免稅；但酒稅、菸稅不免，皮包、皮鞋、針織衣物等不適用（個人使用的贈品除外）。個人使用的物品課稅價格是商品價格的 60%。郵件以一個包裹為單位判斷，同一天同一寄件人寄給同一人分開寄的會合併。實際稅額由日本稅關決定，收件人可能在收件時付錢。",
    source: SRC.customsLow,
  },
  {
    q: "哪些東西不能寄日本？鋰電池可以嗎？",
    a: "含鋰電池的 3C 產品、行動電源、壓縮或液化氣體、易燃物、刀劍等屬危險物品，中華郵政規定寄件人簽名即保證沒有這些東西，違規以空運寄送危險物品依民航法可處新臺幣 2 萬至 10 萬元罰鍰。各國禁寄項目另有彙輯可查；日本是否收、怎麼收請看官網彙輯與郵局櫃台，不要自己猜。",
    source: SRC.prohibited,
  },
  {
    q: "黑貓、順豐、FedEx、DHL 寄日本多少錢？",
    a: "這幾家官網沒有公開「重量 → 單一價格」的對照表（價格依合約、折扣、區域與尺寸而定），這個工具不列、也不猜價錢，請直接到各家官網或客服詢價。EMS 與航空包裹的價格是中華郵政公開的。",
    source: SRC.airParcel,
  },
];
