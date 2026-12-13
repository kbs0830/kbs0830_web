// Klook 聯盟連結的設定檔（2026-12-13 站長開通 Klook 聯盟帳戶；使用者：「放 KLOOK，你不要太顯眼，懂我的意思嗎？
// 就是不要太擋路，當作一般人給我的支持。」）。規格：content/drafts/_research/klook-affiliate-spec-2026-12-13.md。
//
// 怎麼填：在 Klook 後台（Affiliate → 產生連結）建好連結，整段 https:// 網址貼到下面對應欄位的引號裡。
// ⚠️ 空字串＝那個位置整塊不渲染（不留空白、不放假連結）；填了也要「結論真的划算」才會出現（條件在各功能的 lib/klook.ts）。
// 純資訊工具（換匯、消費稅、買房、租屋、垃圾、地震…）不放，不要往這裡加。
// 連結只是一般 <a>，不載入 Klook 的腳本或圖片，所以 CSP（next.config.ts）不用改；揭露寫在 /privacy 的「聯盟連結」一節。
// 2026-12-13 填入（總機在 Klook 後台「連結轉換器」產生，AID 為站主帳號）；沒有對應商品的保持空字串（例：sapporo-furano）。測試用的連結只放在測試裡。

export const KLOOK = {
  /** /tools/jr-pass：結論是「買 Pass 划算」時才出現。key＝nationwide（全國 JR Pass）或地區券 id（features/jr-pass/lib/passes.ts 的 REGIONAL_PASSES） */
  jrPass: {
    nationwide: "https://affiliate.klook.com/redirect?aid=147948&aff_adid=1645586&k_site=https%3A%2F%2Fwww.klook.com%2Fzh-TW%2Factivity%2F1420-7-day-whole-japan-rail-pass-jr-pass%2F",
    "kyushu-all": "https://affiliate.klook.com/redirect?aid=147948&aff_adid=1645582&k_site=https%3A%2F%2Fwww.klook.com%2Fzh-TW%2Factivity%2F2371-jr-kyushu-jr-pass%2F",
    "kyushu-north": "https://affiliate.klook.com/redirect?aid=147948&aff_adid=1645582&k_site=https%3A%2F%2Fwww.klook.com%2Fzh-TW%2Factivity%2F2371-jr-kyushu-jr-pass%2F",
    "kansai-wide": "https://affiliate.klook.com/redirect?aid=147948&aff_adid=1645587&k_site=https%3A%2F%2Fwww.klook.com%2Fzh-TW%2Factivity%2F3277-5-day-kansai-wide-area-jr-pass%2F",
    "kansai-hiroshima": "https://affiliate.klook.com/redirect?aid=147948&aff_adid=1645588&k_site=https%3A%2F%2Fwww.klook.com%2Fzh-TW%2Factivity%2F3278-5-day-jr-kansai-hiroshima-area-pass-jr-pass%2F",
    "sanyo-sanin": "https://affiliate.klook.com/redirect?aid=147948&aff_adid=1645590&k_site=https%3A%2F%2Fwww.klook.com%2Fzh-TW%2Factivity%2F2729-7-day-jr-sanyo-san-in-area-pass-jr-pass%2F",
    hokkaido: "https://affiliate.klook.com/redirect?aid=147948&aff_adid=1645591&k_site=https%3A%2F%2Fwww.klook.com%2Fzh-TW%2Factivity%2F3067-jr-hokkaido-rail-pass-jr-pass%2F",
    "sapporo-furano": "",
    "east-wide": "https://affiliate.klook.com/redirect?aid=147948&aff_adid=1645593&k_site=https%3A%2F%2Fwww.klook.com%2Fzh-TW%2Factivity%2F49927-jr-east-tokyo-tokyowidepass%2F",
    "east-pass": "https://affiliate.klook.com/redirect?aid=147948&aff_adid=1645594&k_site=https%3A%2F%2Fwww.klook.com%2Fzh-TW%2Factivity%2F1418-jr-east-pass%2F",
    "east-hokkaido": "https://affiliate.klook.com/redirect?aid=147948&aff_adid=1645595&k_site=https%3A%2F%2Fwww.klook.com%2Fzh-TW%2Factivity%2F9007-flexible-5-day-jr-tohoku-south-hokkaido-rail-pass%2F",
  } as Record<string, string>,
  /** /tools/fukuoka-transit-pass：結論建議買「地下鐵 1 日乘車券」／「FUKUOKA TOURIST CITY PASS」時才出現 */
  fukuoka: {
    subwayDay: "https://affiliate.klook.com/redirect?aid=147948&aff_adid=1645596&k_site=https%3A%2F%2Fwww.klook.com%2Fzh-TW%2Factivity%2F26871-fukuoka-subway-unlimited-pass%2F",
    touristPass: "https://affiliate.klook.com/redirect?aid=147948&aff_adid=1645597&k_site=https%3A%2F%2Fwww.klook.com%2Fzh-TW%2Factivity%2F94833-fukuoka-tourist-city-pass%2F",
  } as Record<string, string>,
  /** /tools/japan-entry（中英）與 /tools/my-trip：出發前的 eSIM */
  esim: "https://affiliate.klook.com/redirect?aid=147948&aff_adid=1645598&k_site=https%3A%2F%2Fwww.klook.com%2Fzh-TW%2Factivity%2F109393-japan-esim-high-speed-internet-qr-code-voucher%2F",
  /** /tools/my-trip：只放「行程城市」的景點門票／體驗。key＝城市 id（shared/registry/weather-cities.ts：fk、osaka、tokyo、sapporo、naha、kyoto…） */
  attractions: {
    fk: "https://affiliate.klook.com/redirect?aid=147948&aff_adid=1645600&k_site=https%3A%2F%2Fwww.klook.com%2Fzh-TW%2Fdestination%2Fc5209-fukuoka%2F1-things-to-do%2F",
    osaka: "https://affiliate.klook.com/redirect?aid=147948&aff_adid=1645601&k_site=https%3A%2F%2Fwww.klook.com%2Fzh-TW%2Fdestination%2Fc29-osaka%2F1-things-to-do%2F",
    tokyo: "https://affiliate.klook.com/redirect?aid=147948&aff_adid=1645602&k_site=https%3A%2F%2Fwww.klook.com%2Fzh-TW%2Fdestination%2Fc28-tokyo%2F1-things-to-do%2F",
    sapporo: "https://affiliate.klook.com/redirect?aid=147948&aff_adid=1645603&k_site=https%3A%2F%2Fwww.klook.com%2Fzh-TW%2Fdestination%2Fc133938-sapporo%2F1-things-to-do%2F",
    naha: "https://affiliate.klook.com/redirect?aid=147948&aff_adid=1645604&k_site=https%3A%2F%2Fwww.klook.com%2Fzh-TW%2Fdestination%2Fc13641-naha%2F1-things-to-do%2F",
    kyoto: "https://affiliate.klook.com/redirect?aid=147948&aff_adid=1645605&k_site=https%3A%2F%2Fwww.klook.com%2Fzh-TW%2Fdestination%2Fc30-kyoto%2F1-things-to-do%2F",
  } as Record<string, string>,
} as const;

/** 只收 https:// 開頭的網址；空字串、undefined、貼錯（沒有 https://）都當成「沒有連結」 */
export function klookUrl(raw: string | null | undefined): string | null {
  const v = raw?.trim();
  return v && /^https:\/\/\S+$/.test(v) ? v : null;
}
