import type { FaqItem } from "@/shared/registry/faq-sources";
import { BUS_DAY_YEN, CHECKED, DAZAIFU_ONEWAY_YEN, FTCP_CITY_YEN, FTCP_DAZAIFU_YEN, SRC, SUBWAY_DAY_YEN, TOUCH_CAP_YEN } from "@/features/fukuoka-transit-pass/data/fares";

// 福岡市內交通票券划算嗎（2026-12-12）：數字都從 data/fares.ts 來（官網原文價格，查證日 CHECKED），只有中文版。
const n = (y: number) => y.toLocaleString("en-US");

export const FUKUOKA_TRANSIT_PASS_FAQ: FaqItem[] = [
  {
    q: "福岡地下鐵一日券要買嗎？",
    a: `大多數人不用買。地下鐵 1 日乘車券大人 ${n(SUBWAY_DAY_YEN)} 日圓；但只要用 Visa、Mastercard、JCB 等卡或手機觸碰支付搭地下鐵，同一張卡同一個媒體一天車資加起來超過 ${n(TOUCH_CAP_YEN)} 日圓就不再加（福岡市交通局，${CHECKED} 查證），效果跟一日券一樣，沒搭滿還更便宜。沒有觸碰支付的卡、或要用現金時，一天單買車資累積超過 ${n(SUBWAY_DAY_YEN)} 日圓（例如 3 区與 4 区各一趟剛好 ${n(SUBWAY_DAY_YEN)}，打平）才值得買一日券。`,
    source: SRC.touch,
  },
  {
    q: "FUKUOKA TOURIST CITY PASS 划算嗎？",
    a: `大人 1 日 ${n(FTCP_CITY_YEN)} 日圓（含太宰府版 ${n(FTCP_DAZAIFU_YEN)} 日圓），地下鐵、西鐵與昭和巴士、JR 與西鐵電車、渡輪都能搭，要出示護照、外國短期停留者限定。光是地下鐵搭到封頂也才 ${n(TOUCH_CAP_YEN)}，所以通常要「地下鐵＋巴士＋太宰府」都搭很多、或有去福岡塔等折扣設施才有機會回本；本頁可以直接輸入行程算（${CHECKED} 查證）。`,
    source: SRC.ftcp,
  },
  {
    q: "去太宰府要買什麼票？",
    a: `從西鐵福岡（天神）到太宰府單程 ${n(DAZAIFU_ONEWAY_YEN)} 日圓（西鐵二日市換車），來回 ${n(DAZAIFU_ONEWAY_YEN * 2)} 日圓。官方查得到數字的票券裡，只有含太宰府版的 FUKUOKA TOURIST CITY PASS（${n(FTCP_DAZAIFU_YEN)} 日圓）包含這段電車；一個人單純市區加太宰府來回，單買通常最便宜（${CHECKED} 查證）。`,
    source: SRC.trainFare,
  },
  {
    q: "西鐵巴士的福岡市內 1 日券 1,200 日圓值得買嗎？",
    a: `福岡市內 1 日フリー乗車券大人 ${n(BUS_DAY_YEN)} 日圓，只含西鐵巴士，不含地下鐵與電車。巴士每趟票價依距離，所以要看你的實際票價：每趟 ${n(240)} 日圓的話，一天搭滿 6 趟以上才划算，5 趟剛好打平（${CHECKED} 查證）。`,
    source: SRC.busDay,
  },
];
