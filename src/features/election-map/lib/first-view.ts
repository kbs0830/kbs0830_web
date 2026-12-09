import "server-only";
import { readFileSync } from "node:fs";
import path from "node:path";
import { headline } from "@/features/election-map/components/headline";
import { dsDef } from "./model";
import type { CountyGeo, NominalNotes, PartyDs } from "./types";
import { buildMap, INITIAL_STATE, sortedUnits, type Data, type State } from "./view";
import type { ElectionFirstView } from "@/features/election-map/components/ElectionApp";

// 選舉地圖的第一張圖（2026-12-04，A21s 實機 LCP 2,744 ms 的修正）：預設狀態（最新一屆縣市長、全台縣市、選台北市）的地圖與結論句，
// build 時在伺服器用 public/election/ 的同一份資料先算好，頁面 HTML 一到就畫得出來；瀏覽器照舊載入 JSON，載好後換成互動的版本。
// 資料是靜態檔，頁面仍是 ○ 靜態。跟 ElectionApp 一樣的算法（buildMap、headline），所以兩邊畫出來是同一張圖。
const read = <T>(name: string): T => JSON.parse(readFileSync(path.join(process.cwd(), "public", "election", `${name}.json`), "utf8")) as T;

export function electionFirstView(): ElectionFirstView | undefined {
  try {
    const def = dsDef(INITIAL_STATE.ds);
    const ds = read<PartyDs>(def.file);
    const data: Data = { ds, ref: null, county: read<CountyGeo>("geo-county"), town: null, nominal: read<NominalNotes>("nominal"), pop: null };
    const s: State = { ...INITIAL_STATE, cyc: ds.cycles.at(-1) ?? "", metric: def.metrics[0].id };
    const sel = sortedUnits(data, null).some((u) => u.k === s.sel) ? s.sel : null;
    const view = buildMap({ ...s, sel }, data);
    if (!view) return undefined;
    return { view, hl: headline({ ...s, sel }, data), sel };
  } catch {
    return undefined; // 讀不到資料檔：跟以前一樣，瀏覽器載入後才畫
  }
}
