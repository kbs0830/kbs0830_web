import { PUBLIC_COLUMNS } from "../../../scripts/lib/radar-flights.js";

// 雷達 CSV 的「公開版」：從站長後台的完整檔即時轉出（2026-12-03）。
// 接收器在站長家，位置類欄位不能給外人：icao24（能對照公開航跡）、起降地（航線交會處＝接收器位置）、min_alt_ft（低空還收得到＝離接收器近）、
// reports（涵蓋密度）、squawk 都拿掉——只留 scripts/lib/radar-flights.js 的 PUBLIC_COLUMNS。完整版只有站長後台（/admin/radar-csv）拿得到。

export type CsvKind = "flights" | "hourly";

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

// 完整檔寫入時已經處理過公式注入（開頭 = + - @ 補 '），這裡只做 CSV 引號
const cell = (v: string) => (/[",\r\n]/.test(v) ? `"${v.replaceAll('"', '""')}"` : v);

/** 完整版 CSV 的內容 → 公開版（欄位依 PUBLIC_COLUMNS 的順序；完整檔裡找不到的欄位留空） */
export function toPublicCsv(kind: CsvKind, full: string): string {
  const cols: string[] = PUBLIC_COLUMNS[kind];
  const [header = [], ...rows] = parseCsv(full);
  const idx = cols.map((c) => header.indexOf(c));
  const line = (cells: string[]) => cells.map(cell).join(",") + "\r\n";
  return "\uFEFF" + line(cols) + rows.map((r) => line(idx.map((i) => (i >= 0 ? (r[i] ?? "") : "")))).join("");
}
