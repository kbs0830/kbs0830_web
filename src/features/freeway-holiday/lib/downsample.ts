// 國道連假塞車時光機：把 TISV M05A（門架之間每 5 分鐘的區間平均車速）降採樣成「路段 × 30 分鐘」（2026-12-14）。
// 純函式，沒有 `@/` 別名、沒有 node 模組：scripts/build-freeway-holiday.mjs 用 Node 直接 import，單元測試也直接跑。
//
// M05A 一行（沒有標頭）：`2026/02/18 08:00,01F0017N,01F0005N,31,100,21`
//   ＝時段開始、起點門架、終點門架、車種（31 小客車…）、區間平均車速 km/h、車輛數
// 門架編號：前 3 碼＝路（01F 國 1 主線、03F 國 3、05F 國 5、01H 高架、03A 國 3 甲）、4 碼＝里程×10、最後 1 碼＝方向。
//   路名不能只看編號（01H 同時是汐五高架、五楊高架），要用「當時的門架清單」（ETag.xml）的 RoadName／RoadDirection；
//   門架會移位換號（01F0155→01F0153 這種），所以每個連假都用自己那份清單，不寫死配對。
// 換算成路段（features/freeway/data/sections.json 的 SectionID）：門架配對涵蓋里程 [a,b]，跟路段 [lo,hi] 重疊的部分
//   用「總長 ÷ 總時間」合併（重疊長度 ÷ 車速＝通過時間），重疊不到路段一半就當沒資料。
// 清掉的雜訊：只用小客車（31）；單筆車速 ≤0 或 >160 丟掉；30 分鐘內小客車不到 MIN_VOL 輛當沒資料（半夜一兩台車的離群值）。

export const BINS = 48; // 一天 48 個 30 分鐘
export const CAR = "31";
export const MAX_SPEED = 160;
export const MIN_VOL = 20;

export interface GantryInfo {
  road: string;
  dir: string;
  km: number;
}

export interface SectionLike {
  id: string;
  road: string;
  dir: string;
  lo: number;
  hi: number;
}

/** 門架編號 → 編號裡的里程（公里）；不照格式的（05FR113S 這種匝道門架）回 null */
export function gantryKm(id: string): number | null {
  const m = /^\d\d[A-Z](\d{4})[NSEW]$/.exec(id);
  return m ? Number(m[1]) / 10 : null;
}

/** 一個時段字串 "2026/02/18 08:35" → 第幾個 30 分鐘（0～47）；格式不對回 -1 */
export function binOf(t: string): number {
  const m = /(\d\d):(\d\d)$/.exec(t);
  if (!m) return -1;
  const h = Number(m[1]);
  const mi = Number(m[2]);
  return h < 24 && mi < 60 ? h * 2 + (mi >= 30 ? 1 : 0) : -1;
}

/** 配對累加器：key "起點>終點" → 每格 [車速×車輛數 加總, 車輛數 加總] */
export type PairAcc = Map<string, Float64Array>;

/** 一份 M05A CSV 累加進 acc（只收小客車、主線＝起訖同一條路同一方向的配對） */
export function addCsv(acc: PairAcc, text: string, gantries: ReadonlyMap<string, GantryInfo>) {
  for (const line of text.split("\n")) {
    const c = line.trim().split(",");
    if (c.length < 6 || c[3] !== CAR) continue;
    const speed = Number(c[4]);
    const vol = Number(c[5]);
    if (!(speed > 0 && speed <= MAX_SPEED && vol > 0)) continue;
    const a = gantries.get(c[1]);
    const b = gantries.get(c[2]);
    if (!a || !b || a.road !== b.road || a.dir !== b.dir || a.km === b.km) continue;
    const i = binOf(c[0]);
    if (i < 0) continue;
    const key = `${c[1]}>${c[2]}`;
    let arr = acc.get(key);
    if (!arr) acc.set(key, (arr = new Float64Array(BINS * 2)));
    arr[i * 2] += speed * vol;
    arr[i * 2 + 1] += vol;
  }
}

/** 配對每格的平均車速（車輛數加權）；車輛數不到 minVol 是 null */
export function pairSpeeds(acc: PairAcc, minVol = MIN_VOL): Map<string, (number | null)[]> {
  const out = new Map<string, (number | null)[]>();
  for (const [k, arr] of acc) {
    const v: (number | null)[] = [];
    for (let i = 0; i < BINS; i++) v.push(arr[i * 2 + 1] >= minVol ? arr[i * 2] / arr[i * 2 + 1] : null);
    out.set(k, v);
  }
  return out;
}

/** 配對 → 路段：每段每格「重疊長度總和 ÷ 通過時間總和」；重疊不到路段長度一半（或那格沒有車速）是 null */
export function sectionSpeeds(pairs: ReadonlyMap<string, (number | null)[]>, gantries: ReadonlyMap<string, GantryInfo>, sections: readonly SectionLike[]) {
  const spans = [...pairs].flatMap(([k, v]) => {
    const [x, y] = k.split(">");
    const a = gantries.get(x);
    const b = gantries.get(y);
    return a && b ? [{ road: a.road, dir: a.dir, lo: Math.min(a.km, b.km), hi: Math.max(a.km, b.km), v }] : [];
  });
  const out = new Map<string, (number | null)[]>();
  for (const s of sections) {
    const len = s.hi - s.lo;
    const mine = spans.flatMap((p) => {
      if (p.road !== s.road || p.dir !== s.dir) return [];
      const ov = Math.min(s.hi, p.hi) - Math.max(s.lo, p.lo);
      return ov > 0 ? [{ ov, v: p.v }] : [];
    });
    if (mine.length === 0) continue;
    const v: (number | null)[] = [];
    for (let i = 0; i < BINS; i++) {
      let dist = 0;
      let time = 0;
      for (const p of mine) {
        const sp = p.v[i];
        if (sp === null || !(sp > 0)) continue;
        dist += p.ov;
        time += p.ov / sp;
      }
      v.push(dist >= len * 0.5 && time > 0 ? dist / time : null);
    }
    out.set(s.id, v);
  }
  return out;
}

// ---------------------------------------------------------------- 編碼：一段一天一個 48 字元字串

/** 車速 ÷5 取整數 → 字元 '0'（0）～'P'（160）；沒資料 '_' */
export function encodeDay(v: readonly (number | null)[]): string {
  let s = "";
  for (const x of v) s += x === null ? "_" : String.fromCharCode(48 + Math.max(0, Math.min(32, Math.round(x / 5))));
  return s;
}

/** encodeDay 的反向：回傳 km/h（5 的倍數）或 null */
export function decodeDay(s: string): (number | null)[] {
  return Array.from(s, (ch) => (ch === "_" ? null : (ch.charCodeAt(0) - 48) * 5));
}

// ---------------------------------------------------------------- tar（M05A 每日檔是 tar.gz，解壓後在記憶體裡讀，不落地 28MB）

/** 讀 ustar：回傳每個一般檔案的 [檔名, 內容]（目錄、連結跳過） */
export function* readTar(buf: Uint8Array): Generator<[string, Uint8Array]> {
  const dec = new TextDecoder();
  const str = (o: number, n: number) => dec.decode(buf.subarray(o, o + n)).replace(/\0[^]*$/, "");
  let off = 0;
  while (off + 512 <= buf.length) {
    const name = str(off, 100);
    if (!name) break; // 結尾的空白區塊
    const size = parseInt(str(off + 124, 12).trim() || "0", 8);
    const type = str(off + 156, 1);
    const prefix = str(off + 345, 155);
    const body = off + 512;
    if (type === "0" || type === "") yield [prefix ? `${prefix}/${name}` : name, buf.subarray(body, body + size)];
    off = body + Math.ceil(size / 512) * 512;
  }
}
