import type { FaqItem } from "@/shared/registry/faq-sources";
import { CHECKED, SRC } from "@/features/japan-intercity/lib/japan-intercity";

// 日本城市間交通時間（2026-12-08）：答案都出自 features/japan-intercity/lib/japan-intercity.ts 同一批官方查詢（JR 西日本マイ・ダイヤ、JR 北海道檢索）。
// 沒有英文、日文版，所以只寫中文。
const src = (s: { label: string; url: string }) => ({ label: s.label, url: s.url });

export const JAPAN_INTERCITY_FAQ: FaqItem[] = [
  {
    q: "東京到大阪坐新幹線要多久？多少錢？",
    a: `東海道新幹線のぞみ從東京到新大阪約 2 小時 30 分（2 小時 27～30 分），白天每小時約 8 班；普通車指定席 14,720 日圓、自由席 13,870 日圓（通常期，${CHECKED} 依 JR 西日本官方檢索）。新幹線停新大阪，到大阪（梅田）再坐 JR 約 4 分鐘。`,
    source: src(SRC.mydia),
  },
  {
    q: "大阪到京都怎麼去最快、最划算？",
    a: `JR 新快速從大阪到京都約 29 分鐘、車票 580 日圓，約每 15 分鐘一班，不用另買特急券。從大阪站轉新幹線全程也要 26～30 分鐘、票價 3,080 日圓（${CHECKED} 依 JR 西日本官方檢索）。`,
    source: src(SRC.mydia),
  },
  {
    q: "札幌到函館要多久？",
    a: `JR 特急北斗從札幌到函館約 3 小時 45 分～4 小時，白天約每 1～1.5 小時一班，普通車指定席 9,770 日圓（${CHECKED} 依 JR 北海道官方檢索）。`,
    source: src(SRC.jrhokkaido),
  },
  {
    q: "博多到長崎要換車嗎？",
    a: `要。博多坐特急リレーかもめ到武雄溫泉，換西九州新幹線かもめ到長崎，全程約 1 小時 25 分～1 小時 35 分，普通車指定席 6,490 日圓（${CHECKED} 依 JR 西日本官方檢索、JR 九州官網）。`,
    source: src(SRC.relayKamome),
  },
];
