import type { FaqItem } from "@/shared/registry/faq-sources";
import { JRP, NOZOMI_TICKET, PASS_CHECKED, PASS_SRC, REGIONAL_PASSES } from "@/features/jr-pass/lib/passes";
import { SEGMENTS } from "@/features/jr-pass/lib/segments";

// JR Pass 划算計算機（2026-12-09）：答案的數字都從 passes.ts（官網券價）、segments.ts（japan-intercity 的官方單程票價）算出來，不另寫一份。
// 只有中文版。
const n = (y: number) => y.toLocaleString("en-US");
const fare = (id: string) => SEGMENTS.find((s) => s.id === id)?.yen ?? 0;
const pass = (id: string) => REGIONAL_PASSES.find((p) => p.id === id)!;

const tokyoOsakaReturn = fare("tokyo-shin-osaka") * 2;

export const JR_PASS_FAQ: FaqItem[] = [
  {
    q: "全國 JR Pass 現在多少錢？漲了多少？",
    a: `官網購買普通車 7 日 ${n(JRP.ordinary[0].yen)}、14 日 ${n(JRP.ordinary[1].yen)}、21 日 ${n(JRP.ordinary[2].yen)} 日圓（大人）。2023-10-01 漲價前 7 日是 ${n(JRP.before2023[0].yen)} 日圓（JR 指定販售店價格），漲了約 ${Math.round((JRP.ordinary[0].yen / JRP.before2023[0].yen - 1) * 100)}%；2026-10-01 起海外代理店再漲到 7 日 ${n(JRP.agencyOrdinary[0].yen)}，官網暫時維持原價（JR 集團新聞稿，${PASS_CHECKED} 查證）。`,
    source: PASS_SRC.press2026,
  },
  {
    q: "拿全國 JR Pass 可以坐新幹線のぞみ嗎？",
    a: `不能直接坐。のぞみ、みずほ每坐一次要另買「のぞみ・みずほ利用券」，東京～新大阪 ${n(NOZOMI_TICKET["tokyo-shin-osaka"]!)}、新大阪～廣島 ${n(NOZOMI_TICKET["shin-osaka-hiroshima"]!)}、廣島～博多 ${n(NOZOMI_TICKET["hakata-hiroshima"]!)} 日圓（大人）；不加錢就改坐ひかり、さくら、こだま（JR Pass 官網，${PASS_CHECKED} 查證）。`,
    source: PASS_SRC.jrpNozomi,
  },
  {
    q: "東京大阪來回，要買全國 JR Pass 嗎？",
    a: `只有來回的話不用：東京⇄新大阪のぞみ指定席單程 ${n(fare("tokyo-shin-osaka"))} 日圓，來回 ${n(tokyoOsakaReturn)}，比 7 日 JR Pass ${n(JRP.ordinary[0].yen)} 便宜 ${n(JRP.ordinary[0].yen - tokyoOsakaReturn)} 日圓。連東京⇄博多來回（${n(fare("tokyo-hakata") * 2)}）都還比 7 日券便宜。`,
    source: PASS_SRC.jrpPrice,
  },
  {
    q: "只玩九州或關西，買哪一張比較省？",
    a: `博多出發去長崎、熊本、由布院，JR 九州北九州券 3 日 ${n(pass("kyushu-north").prices[0].yen)}、5 日 ${n(pass("kyushu-north").prices[1].yen)} 日圓；要到鹿兒島就要全九州券（3 日 ${n(pass("kyushu-all").prices[0].yen)}）。關西四城之間的 JR 車票本來就便宜（大阪→京都 ${n(fare("osaka-kyoto"))} 日圓），關西廣域券 5 日 ${n(pass("kansai-wide").prices[0].yen)} 要坐很多趟才回本；加上新大阪→廣島來回就看關西廣島券 5 日 ${n(pass("kansai-hiroshima").prices[0].yen)}。`,
    source: PASS_SRC.kyushu,
  },
];
