// 小工具英文版 B 組（2026-12-02，待辦「英文版全部翻譯：工具頁 B 組」）：12 個工具的英文名稱與說明。
// 跟 tool-en.ts（A 組）分開放，兩組各自加條目不會互相衝突；tool-en.ts 的 TOOL_EN 會把這份展開進去。
// key 是「中文網址」；desc 寫英文使用者會搜尋的字，也給 JSON-LD、「同類小工具」卡片用。
export const TOOL_EN_B: Record<string, { name: string; desc: string }> = {
  "/tools/japan-tax": { name: "Japan Consumption Tax & Tax-Free Refund", desc: "Switch between tax-included and tax-excluded prices at Japan's 10% and 8% (takeout food) rates, plus a tax-free refund calculator for the November 2026 rules: the ¥5,000 threshold, estimated refund and 90-day customs deadline." },
  "/tools/jp-holidays": { name: "Japan Holidays & Long Weekends", desc: "National holidays, substitute holidays, Golden Week, Silver Week and the New Year break for any year from 2022 to 2099, calculated from Japan's holiday law." },
  "/tools/jpy": { name: "Yen Exchange Comparison", desc: "Compare today's yen rates at five Taiwanese banks (cash and account), see how many yen your NT$ buys, check the 90-day trend, and make a yen cheat card for your phone wallpaper." },
  "/tools/kanji-jp": { name: "Japanese Kanji and Romaji", desc: "See which Traditional Chinese characters are written differently in Japanese kanji, plus a daily JLPT N5 kanji card and a 10-question quiz, and convert Japanese names in kana to passport (Hepburn), standard Hepburn and Kunrei-shiki romaji." },
  "/tools/kaohsiung-accidents": { name: "Kaohsiung Traffic Accident Map", desc: "Fatal (A1) and injury (A2) crash hotspots, time of day, police-assessed causes and vehicle types in Kaohsiung, from Taiwan's open data." },
  "/tools/metar": { name: "METAR & Squawk Decoder", desc: "Paste an airport weather report (METAR) and get wind, visibility, cloud base, temperature and pressure in plain English, with the VFR/IFR category; plus what squawk codes 7500, 7600, 7700 and 1200 mean. Decoded in your browser." },
  "/tools/plug-check": { name: "Travel Plug & Voltage Check", desc: "Can your hair dryer or laptop charger work in Japan? Check voltage, frequency (east vs west Japan) and plug type, and whether you need a transformer or adapter." },
  "/tools/power-cost": { name: "Home Server Power Cost", desc: "How much does a computer running 24/7 cost in electricity per year, and does self-hosting beat renting a VPS?" },
  "/tools/taiwan-fukuoka": { name: "Taiwan ⇄ Fukuoka Direct Flights", desc: "Today's direct flights between Taiwan's airports and Fukuoka: times, airlines and delays, from Fukuoka Airport's live board." },
};

/** 銀行名稱（/api/jpy-rate 回的是中文）轉英文；沒對到的原樣回。括號的「只有即期」另外處理 */
const BANKS_EN: Record<string, string> = { 台灣銀行: "Bank of Taiwan", 玉山銀行: "E.SUN Bank", 兆豐銀行: "Mega Bank", 永豐銀行: "SinoPac Bank", 華南銀行: "Hua Nan Bank" };
export function bankEn(name: string): { name: string; note: string | null } {
  const base = name.split("（")[0];
  return { name: BANKS_EN[base] ?? base, note: name.includes("（只有即期）") ? "spot rate only" : null };
}
