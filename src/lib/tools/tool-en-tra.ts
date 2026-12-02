// 台鐵三個小工具的英文名稱與說明（2026-12-02）：key 是中文網址。tool-en.ts 的 TOOL_EN 會把這份展開進去。
export const TOOL_EN_TRA: Record<string, { name: string; desc: string }> = {
  "/tools/tra-train-numbers": { name: "TRA Train Numbers", desc: "Enter a Taiwan Railway train number to see whether it is Tze-Chiang, Chu-Kuang, Local or Fast Local, its direction type and region, with the 2011 numbering rules and sources." },
  "/tools/tra-station-codes": { name: "TRA Station Codes", desc: "Taiwan Railway's Bopomofo telegraph codes for stations: look up a code by station name or a station by its code, with every station listed by line and the data sources." },
  "/tools/tra-trains": { name: "TRA Train Types", desc: "Answer a few questions to tell Tze-Chiang (EMU3000, Puyuma, Taroko, push-pull), Chu-Kuang, Local, Fast Local and tourist trains apart, with a table of looks, seats, stops and numbers." },
};
