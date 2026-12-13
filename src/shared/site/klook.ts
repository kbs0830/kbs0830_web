// Klook 聯盟連結的設定檔（2026-12-13 站長開通 Klook 聯盟帳戶；使用者：「放 KLOOK，你不要太顯眼，懂我的意思嗎？
// 就是不要太擋路，當作一般人給我的支持。」）。規格：content/drafts/_research/klook-affiliate-spec-2026-12-13.md。
//
// 怎麼填：在 Klook 後台（Affiliate → 產生連結）建好連結，整段 https:// 網址貼到下面對應欄位的引號裡。
// ⚠️ 空字串＝那個位置整塊不渲染（不留空白、不放假連結）；填了也要「結論真的划算」才會出現（條件在各功能的 lib/klook.ts）。
// 純資訊工具（換匯、消費稅、買房、租屋、垃圾、地震…）不放，不要往這裡加。
// 連結只是一般 <a>，不載入 Klook 的腳本或圖片，所以 CSP（next.config.ts）不用改；揭露寫在 /privacy 的「聯盟連結」一節。
// 提交到 git 時保持空字串；測試用的連結只放在測試裡。

export const KLOOK = {
  /** /tools/jr-pass：結論是「買 Pass 划算」時才出現。key＝nationwide（全國 JR Pass）或地區券 id（features/jr-pass/lib/passes.ts 的 REGIONAL_PASSES） */
  jrPass: {
    nationwide: "",
    "kyushu-all": "",
    "kyushu-north": "",
    "kansai-wide": "",
    "kansai-hiroshima": "",
    "sanyo-sanin": "",
    hokkaido: "",
    "sapporo-furano": "",
    "east-wide": "",
    "east-pass": "",
    "east-hokkaido": "",
  } as Record<string, string>,
  /** /tools/fukuoka-transit-pass：結論建議買「地下鐵 1 日乘車券」／「FUKUOKA TOURIST CITY PASS」時才出現 */
  fukuoka: {
    subwayDay: "",
    touristPass: "",
  } as Record<string, string>,
  /** /tools/japan-entry（中英）與 /tools/my-trip：出發前的 eSIM */
  esim: "",
  /** /tools/my-trip：只放「行程城市」的景點門票／體驗。key＝城市 id（shared/registry/weather-cities.ts：fk、osaka、tokyo、sapporo、naha、kyoto…） */
  attractions: {
    fk: "",
    osaka: "",
    tokyo: "",
    sapporo: "",
    naha: "",
    kyoto: "",
  } as Record<string, string>,
} as const;

/** 只收 https:// 開頭的網址；空字串、undefined、貼錯（沒有 https://）都當成「沒有連結」 */
export function klookUrl(raw: string | null | undefined): string | null {
  const v = raw?.trim();
  return v && /^https:\/\/\S+$/.test(v) ? v : null;
}
