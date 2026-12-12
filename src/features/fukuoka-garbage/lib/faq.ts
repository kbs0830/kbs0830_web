import type { FaqItem } from "@/shared/registry/faq-sources";
import { CHECKED, NEW_RULES_FROM, RULES_EFFECTIVE_UNTIL, SRC } from "@/features/fukuoka-garbage/data/rules";

// 福岡垃圾怎麼丟（2026-12-12）：事實都來自福岡市官網頁面文字（data/rules.ts），只有中文版。
export const FUKUOKA_GARBAGE_FAQ: FaqItem[] = [
  {
    q: "福岡的垃圾要幾點拿出去？",
    a: `官方寫法是收集日當天「日落後（天黑後）到夜裡 12 點前」拿出去，不是前一晚、也不是早上（${CHECKED} 查證）。每個地區的收集日不同，要查你住的區。`,
    source: SRC.top,
  },
  {
    q: "福岡的垃圾要用什麼袋子？",
    a: `家庭垃圾要用福岡市指定袋，依分類分「燃えるごみ用」「燃えないごみ用」「空きびん・ペットボトル用」，大 45L、中 30L、小 15L（可燃另有特小 10L），一次最多 10 袋大袋。官網頁面沒有寫袋子顏色，所以本頁不寫；指定袋在指定販賣店買，一組 10 張（${CHECKED} 查證）。`,
    source: SRC.top,
  },
  {
    q: "2027 年 2 月福岡垃圾分類會變嗎？",
    a: `會。福岡市預告 ${NEW_RULES_FROM} 起新增「プラスチック」分別；本頁寫的是到 ${RULES_EFFECTIVE_UNTIL} 為止的現行 4 分別。新制的品項範圍、收集頻率、指定袋，我讀到的官方頁面沒寫，請看官方的新版ルールブック與ガイド（${CHECKED} 查證）。`,
    source: SRC.plastic,
  },
  {
    q: "不知道某樣東西怎麼分，要怎麼查？",
    a: `本頁不做品項查詢，因為官方的品項明細只放在 PDF，沒有開放再利用的授權。可以下載官方「家庭ごみルールブック」（有中文版）看品項，或用福岡市官方 AI「ごみしるべ」，在 LINE 輸入物品名稱或傳照片就會判斷分類（${CHECKED} 查證）。`,
    source: SRC.ai,
  },
];
