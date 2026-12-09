// 依每月平均最高／最低溫給穿著建議（2026-11-27 寫在 fukuoka-climate.ts，2026-12-09 搬出來）。
// 獨立成一支：沒有 import 任何氣候 JSON，瀏覽器端（/tools/my-trip 的預報穿著）import 也不會把 13 城月平均帶進 client。
// 這是一般建議、不是預報；門檻是以台灣人的體感寫的。

export type Outfit = { tier: string; summary: string; items: string[] };

/** 依平均最高溫分區間；平均最低溫很低（< 5°C）時一律當冬季重裝 */
export function outfitFor(high: number, low: number): Outfit {
  if (high < 12 || low < 5) {
    return {
      tier: "冬季重裝",
      summary: "很冷，要穿厚外套。",
      items: ["羽絨外套或厚大衣", "發熱衣加毛衣（洋蔥式穿法，室內暖氣很強，要能一層一層脫）", "圍巾、手套、毛帽", "室內外溫差大，帶好脫的外層"],
    };
  }
  if (high < 17) {
    return {
      tier: "大衣・厚外套",
      summary: "偏冷，大衣或厚夾克加針織衫。",
      items: ["大衣或厚夾克", "長袖加針織衫或薄毛衣", "早晚更冷，圍巾很好用"],
    };
  }
  if (high < 22) {
    return {
      tier: "薄外套・長袖",
      summary: "舒服但早晚涼，長袖加薄外套。",
      items: ["長袖上衣", "薄外套、襯衫外搭或輕便風衣", "晚上帶一件，白天可以脫"],
    };
  }
  if (high < 27) {
    return {
      tier: "短袖加薄外套",
      summary: "白天偏暖，短袖就夠，室內冷氣、晚上帶一件薄的。",
      items: ["短袖或薄長袖", "輕薄外套（室內冷氣、夜晚用）", "防曬"],
    };
  }
  return {
    tier: "夏裝・防曬",
    summary: "很熱，輕薄透氣、防曬、補水。",
    items: ["短袖、透氣材質", "帽子、墨鏡、防曬乳", "隨身水壺，中午別在戶外太久"],
  };
}
