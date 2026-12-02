// 日本租屋初期費用估算（2026-11-30）。
// 只有「仲介手数料」有法規上限，這裡照宅地建物取引業法第 46 條＋國土交通大臣告示算（已用國交省、RETIO 資料確認）：
//   - 居住用建物的租賃，仲介業者向委託人「一方」收的上限是 賃料 0.55 個月（含消費稅 10%），除非事前取得該委託人的承諾
//   - 業者向貸主＋借主雙方合計收的上限是 賃料 1.1 個月（含稅 10%；稅前 1 個月）
//   - 有承諾時，一方可以超過 0.55 個月，但雙方合計不能超過 1.1 個月（例：借主 1 個月＋貸主 0.1 個月）
// 官方來源（2026-12-02 重新查證）：宅地建物取引業法（第 46 條 報酬額の制限）、昭和 45 年建設省告示第 1552 号（2024 年以国土交通省告示第 949 号改正）。
//   國交省告示：https://www.mlit.go.jp/notice/noticedata/sgml/1970/26197000/26197000.html
//   告示解釋與運用：https://www.mlit.go.jp/tochi_fudousan_kensetsugyo/const/content/001749923.pdf
// 沒涵蓋：2024 年新增的「空き家等」報酬特例、事業用物件（上限算法不同）。這個工具只算一般居住用賃貸、且以「賃料」為基準（管理費・共益費不算進去）。
// 其他項目（敷金、礼金、保証会社、火災保険、鍵交換、前家賃）沒有統一規定，由合約與業者決定，
// 這裡只是把使用者輸入的數字加總，預設值只是「常見的填法」，不是規定、也沒有統計背書。
// 賃料（家賃）本身是不課消費稅的（居住用），所以只有仲介手数料乘 1.1。

export const TAX_RATE = 0.1;
/** 一方（沒有承諾時）的上限，稅前個月數：0.5 × 1.1 = 0.55 個月（含稅） */
export const AGENT_LIMIT_ONE_SIDE = 0.5;
/** 雙方合計的上限，稅前個月數：1 × 1.1 = 1.1 個月（含稅） */
export const AGENT_LIMIT_TOTAL = 1;

export interface RentInput {
  /** 月租（家賃，不含管理費），日圓 */
  rent: number;
  /** 管理費・共益費，日圓／月 */
  fee: number;
  /** 敷金（押金）個月數（以月租計） */
  deposit: number;
  /** 礼金（禮金）個月數 */
  key: number;
  /** 仲介手数料個月數（稅前，以月租計；稅另外加 10%） */
  agent: number;
  /** 保証会社初回費用，月租＋管理費的幾 % */
  guarantorPct: number;
  /** 火災保険（約 2 年份），日圓 */
  insurance: number;
  /** 鍵交換費，日圓 */
  lock: number;
  /** 入住當月要付的日數（前家賃的日割り）；0 表示不收當月 */
  moveInDays: number;
  /** 入住當月的天數（28–31） */
  daysInMonth: number;
}

export interface RentLine {
  id: "deposit" | "key" | "agent" | "guarantor" | "insurance" | "lock" | "first" | "next";
  amount: number;
}

export type FlagLevel = "info" | "warn" | "no";
/** 提示的種類；文字由畫面依語言組（2026-12-02 英文、日文版，避免 lib 裡寫死一種語言） */
export type FlagCode = "over-total" | "over-one-side" | "within" | "no-standard";
export interface RentFlag {
  level: FlagLevel;
  code: FlagCode;
  /** 仲介手数料個月數（稅前）／含稅金額，畫面組句用 */
  agent: number;
  amount: number;
}

export interface RentResult {
  lines: RentLine[];
  total: number;
  /** 第一個月起，每個月固定要付（月租＋管理費） */
  monthly: number;
  /** 以月租計的倍數（總額 ÷ 月租），月租 0 時 null */
  multiple: number | null;
  flags: RentFlag[];
}

/** 日圓金額：取整數，不收小數 */
const round = (n: number) => Math.round(n);

export function calcRent(i: RentInput): RentResult {
  const monthly = i.rent + i.fee;
  const agentFee = round(i.rent * i.agent * (1 + TAX_RATE));
  const guarantor = round((monthly * i.guarantorPct) / 100);
  // 前家賃：入住日到當月底的日割り（月租＋管理費），再加「下個月」整月。
  // 這是常見的算法；也有業者「當月不收、從下個月起算」或給免租期，所以日數可以填 0
  const prorated = i.moveInDays > 0 ? round((monthly * Math.min(i.moveInDays, i.daysInMonth)) / i.daysInMonth) : 0;
  const lines: RentLine[] = [
    { id: "deposit", amount: round(i.rent * i.deposit) },
    { id: "key", amount: round(i.rent * i.key) },
    { id: "agent", amount: agentFee },
    { id: "guarantor", amount: guarantor },
    { id: "insurance", amount: round(i.insurance) },
    { id: "lock", amount: round(i.lock) },
    { id: "first", amount: prorated },
    { id: "next", amount: monthly },
  ];
  const total = lines.reduce((s, l) => s + l.amount, 0);

  const flags: RentFlag[] = [];
  const base = { agent: i.agent, amount: agentFee };
  // 仲介手数料的上限檢查（唯一有法規依據的項目）
  if (i.agent > AGENT_LIMIT_TOTAL + 1e-9) flags.push({ level: "no", code: "over-total", ...base });
  else if (i.agent > AGENT_LIMIT_ONE_SIDE + 1e-9) flags.push({ level: "warn", code: "over-one-side", ...base });
  else flags.push({ level: "info", code: "within", ...base });
  if (i.deposit > 0 || i.key > 0 || i.guarantorPct > 0 || i.insurance > 0 || i.lock > 0) flags.push({ level: "info", code: "no-standard", ...base });
  return { lines, total, monthly, multiple: i.rent > 0 ? total / i.rent : null, flags };
}

/** 常見的起手預設（不是規定）：敷金 1、礼金 1、仲介 1（稅前）、保証 50%、火災保険 ¥15,000、鍵交換 ¥20,000 */
export const RENT_DEFAULTS: RentInput = {
  rent: 60000,
  fee: 3000,
  deposit: 1,
  key: 1,
  agent: 1,
  guarantorPct: 50,
  insurance: 15000,
  lock: 20000,
  moveInDays: 15,
  daysInMonth: 30,
};
