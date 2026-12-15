import "server-only";
import type { FaqItem } from "@/shared/registry/faq-sources";
import { STAYS_SOURCE } from "@/features/japan-stays/lib/source";
import { codeAt, prefecture } from "@/shared/japan-map/prefectures";
import { COLD_MIN, HOT_MAX, TIERS } from "./model";
import { TW_POP } from "./tw-pop";

// /tools/japan-visited 的常見問答（2026-12-15）。台灣人住宿的數字從 japan-stays 的資料算（每月更新資料後自動跟著變），不手寫。

const byRank = (r: number) => codeAt(TW_POP.rank.indexOf(r));
const top3 = [1, 2, 3].map((r) => `${prefecture(byRank(r)).zh}（${(TW_POP.share[Number(byRank(r)) - 1] * 100).toFixed(1)}%）`);
const tiers = TIERS.filter((t) => t.min > 0)
  .map((t) => `${t.min} 縣「${t.title}」`)
  .join("、");

export const JAPAN_VISITED_FAQ: FaqItem[] = [
  {
    q: "住過、玩過、路過怎麼分？",
    a: "住過＝在那個縣過夜（飯店、民宿、朋友家都算）；玩過＝有下車走走、吃東西、觀光，但沒過夜；路過＝只是經過，例如新幹線車窗、轉車、機場轉機。都沒有就是沒去過。三種都算「踏破」，差別在經縣值的分數。",
  },
  {
    q: "踏破率、經縣值、稱號怎麼算？",
    a: `踏破率＝去過的縣（住過＋玩過＋路過）÷ 47。經縣值＝住過 3 分、玩過 2 分、路過 1 分，滿分 141。稱號照去過幾個縣：${tiers}。一個地方（北海道、東北、關東、中部、近畿、中國、四國、九州・沖繩）的縣全部去過，會多一個「○○制霸」。`,
  },
  {
    q: "「台灣人視角」的數字是什麼意思？",
    a: `用觀光廳宿泊旅行統計 ${TW_POP.period} 的台灣人住宿人泊，算每個縣占全日本台灣人泊的比例，再把你去過的縣加起來：「台灣人在日本住的每 100 晚，有幾晚在你去過的縣」。台灣人住最多的是 ${top3.join("、")}。前 ${HOT_MAX} 名算熱門縣、第 ${COLD_MIN} 名以後算冷門縣；去過的縣平均名次在前面是「王道派」、在後面是「秘境派」。2026 年起觀光廳改了國籍別的調查範圍，這裡只用同一個月內的比例，不比人數。`,
    source: STAYS_SOURCE,
  },
  {
    q: "我的地圖存在哪裡？分享連結會不會洩漏資料？",
    a: "紀錄只存在你這台裝置的瀏覽器（localStorage），這個網站的伺服器不存。分享連結的 ?v= 是 47 個縣的狀態壓成的 16 個字元，填了暱稱才會多一個 n=，沒有其他資料。換手機或清除瀏覽資料前，先複製自己的分享連結，之後打開連結按「存成我的地圖」就能接回來。",
  },
  {
    q: "手機上東京、大阪、香川太小點不到怎麼辦？",
    a: "手機版的地圖是每個縣一樣大的方塊地圖，位置是示意；還是不好點的話，打開地圖下面的「用清單標記 47 縣」，照地方分組，每個縣一排「住／玩／路／—」四顆按鈕。",
  },
];
