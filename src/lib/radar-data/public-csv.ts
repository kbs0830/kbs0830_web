import { PUBLIC_COLUMNS } from "../../../scripts/lib/radar-flights.js";

// 雷達 CSV 的「公開版」：從站長後台的完整檔即時轉出（2026-12-03）。
// 接收器在站長家，位置類欄位不能給外人：icao24（能對照公開航跡）、起降地（航線交會處＝接收器位置）、min_alt_ft（低空還收得到＝離接收器近）、
// reports（涵蓋密度）、squawk 都拿掉——只留 scripts/lib/radar-flights.js 的 PUBLIC_COLUMNS。完整版只有站長後台（/admin/radar-csv）拿得到。

export type CsvKind = "flights" | "hourly" | "daily" | "history-flights" | "history-daily";

/** RFC 4180 的 CSV 解析（引號、"" 跳脫、CRLF／LF、開頭 BOM）；空白列略過 */
export function parseCsv(text: string): string[][] {
  const s = text.startsWith("\uFEFF") ? text.slice(1) : text;
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const endRow = () => {
    row.push(cell);
    cell = "";
    if (!(row.length === 1 && row[0] === "")) rows.push(row);
    row = [];
  };
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) {
      if (c === '"') {
        if (s[i + 1] === '"') { cell += '"'; i++; } else quoted = false;
      } else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\r") { if (s[i + 1] === "\n") i++; endRow(); }
    else if (c === "\n") endRow();
    else cell += c;
  }
  if (cell !== "" || row.length) endRow();
  return rows;
}

// 架次的首次／最後收到時間只給到分鐘（2026-12-03 資安審查：秒級時間加呼號可以逐筆對照公開航跡，反推接收器收得到哪些飛機）。
// 公開版仍保留 callsign（這份資料的主要用途）；要連呼號都拿掉就從 PUBLIC_COLUMNS 刪。
const TIME_COLS = new Set(["first_seen", "last_seen"]);
const toMinute = (v: string) => v.replace(/(T\d{2}:\d{2}):\d{2}/, "$1");

// 完整檔寫入時已經處理過公式注入（開頭 = + - @ 補 '），這裡只做 CSV 引號
const cell = (v: string) => (/[",\r\n]/.test(v) ? `"${v.replaceAll('"', '""')}"` : v);

/** 完整版 CSV 的內容 → 公開版（欄位依 PUBLIC_COLUMNS 的順序；完整檔裡找不到的欄位留空） */
export function toPublicCsv(kind: CsvKind, full: string): string {
  // 歷史回補檔（adsb.lol）：欄位規則同自家公開版，另外保留 source（來源標示）；時間是 UTC（只到分鐘）
  const cols: string[] =
    kind === "history-flights" ? [...PUBLIC_COLUMNS.flights, "source"] : kind === "history-daily" ? [...PUBLIC_COLUMNS.daily, "source"] : PUBLIC_COLUMNS[kind];
  const [header = [], ...rows] = parseCsv(full);
  const idx = cols.map((c) => header.indexOf(c));
  const line = (cells: string[]) => cells.map(cell).join(",") + "\r\n";
  const value = (r: string[], c: string, i: number) => (i < 0 ? "" : TIME_COLS.has(c) ? toMinute(r[i] ?? "") : (r[i] ?? ""));
  return "\uFEFF" + line(cols) + rows.map((r) => line(cols.map((c, k) => value(r, c, idx[k])))).join("");
}
