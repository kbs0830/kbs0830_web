import "server-only";
import { STAYS } from "@/features/japan-stays/lib/data";
import { twPopularity, type TwPop } from "./model";

// 台灣人視角的底資料（server 端）：觀光廳宿泊旅行統計（japan-stays 的資料檔），最新 12 個月台灣人泊加總 → 各縣占比與排名。
// 只把 47 個比例＋排名（約 0.6KB）傳給 client，不把整份住宿資料拖進這一頁。
// 2026-01 起觀光廳改了國籍別的調查範圍：12 個月可能跨過這個點，這裡只拿來算「占全日本台灣人泊的比例」（同一個月內分子分母同範圍），不比人數。

const ymLabel = (ym: string) => `${ym.slice(0, 4)} 年 ${Number(ym.slice(5))} 月`;
const shiftYm = (ym: string, months: number) => {
  const k = Number(ym.slice(0, 4)) * 12 + Number(ym.slice(5)) - 1 + months;
  return `${Math.floor(k / 12)}-${String((k % 12) + 1).padStart(2, "0")}`;
};

function build(): TwPop {
  const months = Array.from({ length: 12 }, (_, k) => shiftYm(STAYS.latest, -k)).filter((ym) => STAYS.data[ym]);
  const first = months.at(-1) ?? STAYS.latest;
  return twPopularity(
    months.map((ym) => STAYS.data[ym].tw),
    `${ymLabel(first)}～${ymLabel(STAYS.latest)}`,
  );
}

export const TW_POP = build();
