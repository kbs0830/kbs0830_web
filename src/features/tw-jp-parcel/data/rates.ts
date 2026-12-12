// 台灣寄日本的郵寄費率（純靜態資料，頁面不呼叫任何外部 API）。
// 每個數字都是 2026-12-12 在中華郵政官網（post.gov.tw）讀到的原文，並附出處網址；官網表格是動態載入，
// 費率表資費實施日期是民國 110 年 3 月 8 日（EMS、航空、水陸），國際 e 小包是民國 115 年 4 月 1 日。官網表「不含緊急情況附加費」，實際以郵局櫃台為準。
// 查不到官方價目的不放：民營快遞（黑貓、順豐、FedEx、DHL）沒有公開的「重量 → 單一價格」，頁面只寫「需詢價」。
//  - 陸空聯運（SAL）：官網「國際包裹預計到達時間表」日本欄寫「無」，不列。
//  - EMS 的「日本」沒有獨立資費頁；官網只有香港澳門、新加坡、亞洲其他三組，日本不是前兩者，這裡照「亞洲其他國家（地區）」算（推定，頁面有註明請以櫃台為準）。
//  - 日本的 EMS 天數、限重 30 公斤取自官網「國際快捷郵件預計到達天數表及尺寸重量限制」日本列（2 至 3 天，不含驗關）。
export const CHECKED = "2026-12-12";

export interface Source {
  label: string;
  url: string;
}

export const SRC = {
  airParcel: { label: "中華郵政：國際航空包裹常用資費表（日本）", url: "https://www.post.gov.tw/post/internet/Postal/index_list_all.jsp?ID=2030205" },
  seaParcel: { label: "中華郵政：國際水陸包裹常用資費表（日本）", url: "https://www.post.gov.tw/post/internet/Postal/index_list_all.jsp?ID=2030207" },
  parcelDays: { label: "中華郵政：國際包裹預計到達時間表（日本）", url: "https://www.post.gov.tw/post/internet/Postal/index.jsp?ID=2030208" },
  emsRates: { label: "中華郵政：亞洲其他國家（地區）國際快捷資費", url: "https://www.post.gov.tw/post/internet/Postal/index.jsp?ID=2010209" },
  emsLimits: { label: "中華郵政：國際快捷郵件預計到達天數表及尺寸重量限制（日本）", url: "https://www.post.gov.tw/post/internet/Postal/index.jsp?ID=2010215" },
  emsFaq: { label: "中華郵政：寄至日本國際快捷郵件多少天到達，限重多少公斤？", url: "https://www.post.gov.tw/post/internet/Customer_service/index.jsp?ID=16020302&defaultAllOpen=1&sn=7EFB6AF5-9E41-46B7-A76E-3068AA7CBEB2" },
  epacketRates: { label: "中華郵政：國際e小包資費表（亞洲區）", url: "https://www.post.gov.tw/post/internet/Postal/index.jsp?ID=1521427719836" },
  epacketZones: { label: "中華郵政：國際e小包郵資適用地區一覽表（日本屬亞洲區）", url: "https://www.post.gov.tw/post/internet/Postal/index.jsp?ID=1774831937323" },
  epacketRules: { label: "中華郵政：國際e小包（重量、尺寸、追蹤、不補償）", url: "https://www.post.gov.tw/post/internet/Postal/index.jsp?ID=1499060698896" },
  mailDays: { label: "中華郵政：國際函件預計到達時間表（日本）", url: "https://www.post.gov.tw/post/internet/Postal/index.jsp?ID=2020206" },
  prohibited: { label: "中華郵政：各國郵政禁寄物品彙輯與危險物品說明", url: "https://www.post.gov.tw/post/internet/Postal/index.jsp?ID=2030201" },
  customsLow: { label: "日本稅關：課税価格の合計額が1万円以下の物品の免税適用について（1006）", url: "https://www.customs.go.jp/tetsuzuki/c-answer/imtsukan/1006_jr.htm" },
  customsPost: { label: "日本稅關：個人輸入の通関手続（3002，郵便物の扱い）", url: "https://www.customs.go.jp/tetsuzuki/c-answer/kojin/3002_jr.htm" },
  customsPersonal: { label: "日本稅關：個人輸入の通関手続（個人使用的課稅價格）", url: "https://www.customs.go.jp/tsukan/kojinyunyu.htm" },
} as const satisfies Record<string, Source>;

export type MethodId = "epacket" | "air" | "sea" | "ems";

/** 國際航空包裹（日本）：起重 0.5 公斤 425 元，每續重 0.5 公斤 55 元；限重 30 公斤。 */
export const AIR = { baseYen: 425, stepYen: 55, stepKg: 0.5, maxKg: 30 } as const;
/** 國際水陸包裹（日本）：起重 1 公斤 400 元，每續重 1 公斤 70 元（整公斤計）；限重 30 公斤。 */
export const SEA = { baseYen: 400, stepYen: 70, stepKg: 1, maxKg: 30 } as const;
/** 國際 e 小包（亞洲區）：起重 100 公克 100 元，每續重 100 公克 20 元；限重 2 公斤。尺寸：最長邊 60 公分、長寬高合計 90 公分、最小 14×9 公分。 */
export const EPACKET = { baseYen: 100, stepYen: 20, stepG: 100, maxKg: 2, maxSideCm: 60, maxSumCm: 90 } as const;

export const MAX_KG = 30;
export const STEP_KG = 0.5;

/**
 * EMS「商品」資費（亞洲其他國家，單位新臺幣元）：
 * 0.5 公斤 450，每 0.5 公斤 +80 到 3.0 公斤（850）；之後每 0.5 公斤 +70 到 10 公斤（1,830）、+60 到 20 公斤（3,030）、+50 到 30 公斤（4,030）。
 * 官網對照點：0.5=450、1=530、2=690、2.5=770、5=1,130、10=1,830、15=2,430、20=3,030、25=3,530、30=4,030（單元測試逐一核對）。
 * 文件（0.25 公斤 240、0.5 公斤 340、1 公斤 450…）另有較低價，這個工具只算「寄東西」，用商品價。
 */
export const EMS_STEPS: readonly { upToKg: number; stepYen: number }[] = [
  { upToKg: 3, stepYen: 80 },
  { upToKg: 10, stepYen: 70 },
  { upToKg: 20, stepYen: 60 },
  { upToKg: 30, stepYen: 50 },
];
export const EMS_BASE_YEN = 450; // 0.5 公斤
export const EMS_MAX_KG = 30;

/** 材積重量＝長×寬×高（公分）÷ 6,000，與實際重量取較重者（國際包裹與快捷，102 年 3 月 1 日起）。 */
export const VOLUME_DIVISOR = 6000;

export interface MethodInfo {
  id: MethodId;
  name: string;
  /** 預估天數（日曆天或工作天，見 daysNote） */
  daysMin: number;
  daysMax: number;
  daysNote: string;
  maxKg: number;
  /** 一句話特色 */
  blurb: string;
  /** 含什麼、限制、不含什麼（點開看的說明） */
  detail: string;
  src: Source[];
}

export const METHODS: Record<MethodId, MethodInfo> = {
  ems: {
    id: "ems",
    name: "EMS 國際快捷",
    daysMin: 2,
    daysMax: 3,
    daysNote: "官網：2 至 3 天（工作天，從交寄日起，不含日本海關驗關時間）",
    maxKg: EMS_MAX_KG,
    blurb: "最快、有追蹤、有補償",
    detail:
      "官網的日本列寫 2 至 3 天、每件限重 30 公斤、尺寸代碼 1（任一邊不超過 1.5 公尺，長度加長度以外最大周圍不超過 3 公尺）。費率用「亞洲其他國家（地區）」的商品價；日本沒有獨立資費頁，這是依官網分組的推定，實際以郵局櫃台為準。官網表不含每月公告的緊急情況附加費。",
    src: [SRC.emsRates, SRC.emsLimits, SRC.emsFaq],
  },
  air: {
    id: "air",
    name: "國際航空包裹",
    daysMin: 7,
    daysMax: 10,
    daysNote: "官網：7 至 10 天（從交寄日起，不含驗關時間）",
    maxKg: AIR.maxKg,
    blurb: "比 EMS 便宜、航空運送",
    detail:
      "日本每件限重 30 公斤，起重 0.5 公斤 425 元、之後每 0.5 公斤加 55 元。時間是寄到各主要城市的參考值。官網沒有列出日本的陸空聯運（SAL），所以不列。費用用實際重量與材積重量（長×寬×高÷6,000）較大者計，官網表不含緊急情況附加費。",
    src: [SRC.airParcel, SRC.parcelDays],
  },
  sea: {
    id: "sea",
    name: "國際水陸（海運）包裹",
    daysMin: 15,
    daysMax: 25,
    daysNote: "官網：15 至 25 天（從開船日起，不是交寄日，不含驗關時間）",
    maxKg: SEA.maxKg,
    blurb: "最便宜、但最慢",
    detail:
      "日本每件限重 30 公斤，起重 1 公斤 400 元、之後每 1 公斤加 70 元，不足 1 公斤以 1 公斤計。天數從開船日算起，加上等船的時間實際會更久，趕時間不要選。費用用實際重量與材積重量較大者計，官網表不含緊急情況附加費。",
    src: [SRC.seaParcel, SRC.parcelDays],
  },
  epacket: {
    id: "epacket",
    name: "國際 e 小包（2 公斤內）",
    daysMin: 6,
    daysMax: 7,
    daysNote: "官網 e 小包頁沒寫天數，只說比照寄達國一般函件；「國際函件預計到達時間表」日本航空函件是 6 至 7 天，這裡引用它",
    maxKg: EPACKET.maxKg,
    blurb: "輕的小東西最便宜，但不補償",
    detail:
      "2026-04-01 起取代國際小包：每件 2 公斤內，最長邊 60 公分、長寬高合計 90 公分、最小 14×9 公分。按址投遞、收件人免簽收，官網可追蹤，但不受理書面查詢、也沒有遺失補償，貴重物品不要用。依 100 公克為單位，不足 100 公克以 100 公克計。",
    src: [SRC.epacketRates, SRC.epacketZones, SRC.epacketRules, SRC.mailDays],
  },
};

export const METHOD_ORDER: MethodId[] = ["epacket", "air", "sea", "ems"];

/** 日本稅關（查證日見 CHECKED）：這個頁面引用的幾條規則，原文整理 */
export const CUSTOMS_NOTES = [
  "課稅價格合計 1 萬日圓以下的物品，關稅與消費稅都免稅（日本稅關 1006）。但酒稅、菸稅等其他稅不免；皮包、皮鞋、針織衣物、滑雪用品等依法令不適用免稅（除非是個人使用的贈品）。",
  "郵件以「一個包裹」為單位判斷；同一天、同一寄件人寄給同一收件人、分開寄的，會合併計算。",
  "課稅價格 20 萬日圓以下的郵件由日本郵便直接送到收件人手上，要繳稅時會附納稅通知書，收件人在送達時付給郵局；超過 20 萬日圓要到稅關辦輸入申報。",
  "個人使用的物品，課稅價格是商品價格的 60%（日本稅關，個人輸入說明頁）。",
] as const;
