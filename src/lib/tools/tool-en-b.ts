// 小工具英文版 B 組（2026-12-02，待辦「英文版全部翻譯：工具頁 B 組」）：12 個工具的英文名稱與說明。
// 跟 tool-en.ts（A 組）分開放，兩組各自加條目不會互相衝突；tool-en.ts 的 TOOL_EN 會把這份展開進去。
// key 是「中文網址」；desc 寫英文使用者會搜尋的字，也給 JSON-LD、「同類小工具」卡片用。
export const TOOL_EN_B: Record<string, { name: string; desc: string }> = {
  "/tools/japan-tax": { name: "Japan Consumption Tax", desc: "Switch between tax-included and tax-excluded prices at Japan's 10% and 8% (takeout food) rates, and see it in New Taiwan dollars." },
  "/tools/jp-holidays": { name: "Japan Holidays & Long Weekends", desc: "National holidays, substitute holidays, Golden Week, Silver Week and the New Year break for any year from 2022 to 2099, calculated from Japan's holiday law." },
  "/tools/jpy": { name: "Yen Exchange Comparison", desc: "Compare today's yen rates at five Taiwanese banks (cash and account), see how many yen your NT$ buys, and check the 90-day trend." },
  "/tools/kanji-jp": { name: "Japanese Kanji", desc: "See which Traditional Chinese characters are written differently in Japanese kanji, plus a daily JLPT N5 kanji card and a 10-question quiz." },
  "/tools/kaohsiung-accidents": { name: "Kaohsiung Traffic Accident Map", desc: "Fatal (A1) and injury (A2) crash hotspots, time of day, police-assessed causes and vehicle types in Kaohsiung, from Taiwan's open data." },
  "/tools/metar": { name: "METAR Decoder", desc: "Paste an airport weather report (METAR) and get wind, visibility, cloud base, temperature and pressure in plain English, with the VFR/IFR category. Decoded in your browser." },
  "/tools/plug-check": { name: "Travel Plug & Voltage Check", desc: "Can your hair dryer or laptop charger work in Japan? Check voltage, frequency (east vs west Japan) and plug type, and whether you need a transformer or adapter." },
  "/tools/power-cost": { name: "Home Server Power Cost", desc: "How much does a computer running 24/7 cost in electricity per year, and does self-hosting beat renting a VPS?" },
  "/tools/squawk": { name: "Squawk Code Decoder", desc: "What the 4-digit transponder code on a radar screen means: 7500 hijack, 7600 radio failure, 7700 emergency, 1200 VFR." },
  "/tools/taiwan-fukuoka": { name: "Taiwan ⇄ Fukuoka Direct Flights", desc: "Today's direct flights between Taiwan's airports and Fukuoka: times, airlines and delays, from Fukuoka Airport's live board." },
  "/tools/tax-free": { name: "Japan Tax-Free Refund Calculator", desc: "Japan's tax-free shopping rules from November 2026: the ¥5,000 threshold, your estimated refund and the 90-day customs deadline." },
  "/tools/yen-card": { name: "Yen Quick-Reference Card", desc: "Today's best yen cash rate as a phone wallpaper: yen prices to NT$ and NT$ to yen, downloadable as a PNG." },
};

/** 銀行名稱（/api/jpy-rate 回的是中文）轉英文；沒對到的原樣回。括號的「只有即期」另外處理 */
const BANKS_EN: Record<string, string> = { 台灣銀行: "Bank of Taiwan", 玉山銀行: "E.SUN Bank", 兆豐銀行: "Mega Bank", 永豐銀行: "SinoPac Bank", 華南銀行: "Hua Nan Bank" };
export function bankEn(name: string): { name: string; note: string | null } {
  const base = name.split("（")[0];
  return { name: BANKS_EN[base] ?? base, note: name.includes("（只有即期）") ? "spot rate only" : null };
}
