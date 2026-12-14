import "server-only";
import raw from "@/features/japan-stays/data/stays.json";
import { baseMonth, type Stays } from "./model";

// 日本住宿熱度地圖的資料（server 端）：資料檔整份 import；頁面第一屏只把「最新月份＋去年同月＋2019 同月」三個月傳給 client，
// 其他月份等使用者換月份時 client 自己 import()（features/japan-stays/components/StaysApp.tsx），手機第一次載入不用吃整份歷史。

export const STAYS = raw as Stays;

/** 第一屏需要的切片：最新月份與兩個比較基準月 */
export function firstSlice(s: Stays = STAYS): Stays {
  const keep = [s.latest, baseMonth(s.latest, "lastYear"), baseMonth(s.latest, "y2019")];
  return { ...s, data: Object.fromEntries(keep.filter((ym) => s.data[ym]).map((ym) => [ym, s.data[ym]])) };
}
