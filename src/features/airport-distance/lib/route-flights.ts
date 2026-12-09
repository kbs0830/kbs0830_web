// 航空公司名稱對照（2026-12-06 起，班次本身改由 TDX 航空表定產生，見 air-schedule.ts）。
// 名稱是班號開頭的 IATA 航空公司代碼對照（BR＝長榮…）；TDX 的 Airline 端點名稱很亂（MM 會寫成 Euroatlantic Airways），所以自己維護這張表。

/** 班號開頭的 IATA 航空公司代碼 → 中文名 */
const AIRLINES: Record<string, string> = {
  AK: "亞洲航空",
  BR: "長榮航空",
  CI: "中華航空",
  FD: "泰國亞洲航空",
  GK: "捷星日本",
  IT: "台灣虎航",
  MM: "樂桃航空",
  SL: "泰國獅子航空",
  TR: "酷航",
  UA: "聯合航空",
  JX: "星宇航空",
  JL: "日本航空",
  NH: "全日空",
  VZ: "泰越捷航空",
  CX: "國泰航空",
  "7G": "星悅航空",
  NU: "日本越洋航空",
  ZG: "ZIPAIR 東京",
};

const AIRLINES_EN: Record<string, string> = {
  AK: "AirAsia",
  BR: "EVA Air",
  CI: "China Airlines",
  FD: "Thai AirAsia",
  GK: "Jetstar Japan",
  IT: "Tigerair Taiwan",
  MM: "Peach Aviation",
  SL: "Thai Lion Air",
  TR: "Scoot",
  UA: "United Airlines",
  JX: "STARLUX Airlines",
  JL: "Japan Airlines",
  NH: "ANA",
  VZ: "Thai VietJet Air",
  CX: "Cathay Pacific",
  "7G": "StarFlyer",
  NU: "Japan Transocean Air",
  ZG: "ZIPAIR Tokyo",
};

// 日文版（2026-12-02）
const AIRLINES_JA: Record<string, string> = {
  AK: "エアアジア",
  BR: "エバー航空",
  CI: "チャイナエアライン",
  FD: "タイ・エアアジア",
  GK: "ジェットスター・ジャパン",
  IT: "タイガーエア台湾",
  MM: "ピーチ・アビエーション",
  SL: "タイ・ライオン・エア",
  TR: "スクート",
  UA: "ユナイテッド航空",
  JX: "スターラックス航空",
  JL: "日本航空",
  NH: "全日空",
  VZ: "タイ・ベトジェットエア",
  CX: "キャセイパシフィック航空",
  "7G": "スターフライヤー",
  NU: "日本トランスオーシャン航空",
  ZG: "ZIPAIR Tokyo",
};

export const airlineOf = (code: string, lang: "zh" | "en" | "ja" = "zh"): string | null => (lang === "ja" ? AIRLINES_JA : lang === "en" ? AIRLINES_EN : AIRLINES)[code.slice(0, 2)] ?? null;
