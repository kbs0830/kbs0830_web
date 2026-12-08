// 日本地震即時（/tools/japan-earthquake，2026-12-08）：氣象廳 bosai/quake/data/list.json 的解析。純函式、不碰網路與磁碟（單元測試用 fixture 直接餵）。
//
// list.json 的樣子（2026-12-08 實際抓下來看的，約 300 筆、涵蓋最近一個月）：一個「電文」一筆，同一個地震（eid）會有好幾筆——
//   震度速報（只有最大震度跟哪些縣，沒有震央）→ 震源に関する情報（只有震央、規模）→ 震源・震度情報（兩個都有，最常見）；
//   大一點的地震後面還有「顕著な地震の震源要素更新のお知らせ」（震央改正，座標是度分格式 +3218.4+13026.5）。
//   另外有 遠地地震に関する情報（國外地震，沒有震度）、南海トラフ地震関連解説情報（定期的解說，沒有震源）。
// 欄位：at＝發生時間（日本時間 ISO，+09:00）、anm＝震央地名（日文）、cod＝ISO 6709 座標（+緯度+經度-深度公尺/）、mag＝規模（字串，可能空白）、
//   maxi＝最大震度（"1"～"4"、"5-"、"5+"、"6-"、"6+"、"7"，可能空白）、int＝各都道府縣（code 是 JIS 兩碼）的最大震度、ctt／rdt＝電文時間。
// 做法：同一個 eid 的電文照時間先後合併，震央拿最新有震央的那筆、震度拿最新有震度的那筆；只留「在日本有震度」的（遠地地震、解說情報不進清單）。

export const INTENSITIES = ["1", "2", "3", "4", "5-", "5+", "6-", "6+", "7"] as const;
export type Intensity = (typeof INTENSITIES)[number];

export const isIntensity = (v: unknown): v is Intensity => typeof v === "string" && (INTENSITIES as readonly string[]).includes(v);
/** 震度的大小順序（1 → 0、7 → 8），比大小用 */
export const intensityRank = (i: Intensity) => INTENSITIES.indexOf(i);

/** 畫面上的寫法：「4」「5 弱」「6 強」 */
export function intensityLabel(i: Intensity): string {
  return i.endsWith("-") ? `${i[0]} 弱` : i.endsWith("+") ? `${i[0]} 強` : i;
}

/** 都道府縣 JIS 代碼 → 中文名（int[].code 用；對過 2026-12-08 的資料：43 熊本、04 宮城、20 長野、01 北海道） */
export const PREF_ZH: Record<string, string> = {
  "01": "北海道", "02": "青森縣", "03": "岩手縣", "04": "宮城縣", "05": "秋田縣", "06": "山形縣", "07": "福島縣",
  "08": "茨城縣", "09": "栃木縣", "10": "群馬縣", "11": "埼玉縣", "12": "千葉縣", "13": "東京都", "14": "神奈川縣",
  "15": "新潟縣", "16": "富山縣", "17": "石川縣", "18": "福井縣", "19": "山梨縣", "20": "長野縣", "21": "岐阜縣",
  "22": "靜岡縣", "23": "愛知縣", "24": "三重縣", "25": "滋賀縣", "26": "京都府", "27": "大阪府", "28": "兵庫縣",
  "29": "奈良縣", "30": "和歌山縣", "31": "鳥取縣", "32": "島根縣", "33": "岡山縣", "34": "廣島縣", "35": "山口縣",
  "36": "德島縣", "37": "香川縣", "38": "愛媛縣", "39": "高知縣", "40": "福岡縣", "41": "佐賀縣", "42": "長崎縣",
  "43": "熊本縣", "44": "大分縣", "45": "宮崎縣", "46": "鹿兒島縣", "47": "沖繩縣",
};

export interface QuakePref {
  code: string;
  name: string;
  maxInt: Intensity;
}

export interface Quake {
  /** 氣象廳的地震 ID（eid） */
  id: string;
  /** 發生時間，日本時間 ISO（"2026-12-08T17:01:00+09:00"） */
  at: string;
  /** 震央地名（氣象廳日文原文）；只有震度速報、震央還沒發表時是 null */
  place: string | null;
  lat: number | null;
  lon: number | null;
  /** 深度（公里）；0＝氣象廳寫「ごく浅い」（很淺）；不知道是 null */
  depthKm: number | null;
  /** 規模 M；氣象廳寫不明或空白是 null */
  mag: number | null;
  maxInt: Intensity;
  /** 有震度的都道府縣，大的在前 */
  prefs: QuakePref[];
}

/** 要特別提醒的臨時資訊（南海トラフ地震臨時情報、後発地震注意情報）：只照抄氣象廳的標題，不自己解讀 */
export interface QuakeNotice {
  title: string;
  /** 發表時間（日本時間 ISO） */
  at: string;
}

/**
 * ISO 6709 座標："+32.4+130.5-10000/" → 北緯 32.4、東經 130.5、深 10 公里。
 * 顕著な地震の震源要素更新 用度分："+3218.4+13026.5-10000/"（32 度 18.4 分）。遠地地震沒有深度："+51.6+177.0/"。
 */
export function parseCoord(cod: unknown): { lat: number; lon: number; depthKm: number | null } | null {
  if (typeof cod !== "string") return null;
  const m = /^([+-]\d+(?:\.\d+)?)([+-]\d+(?:\.\d+)?)([+-]\d+)?\/?$/.exec(cod.trim());
  if (!m) return null;
  const deg = (s: string, degDigits: number) => {
    const n = Number(s);
    const int = s.replace(/^[+-]/, "").split(".")[0];
    if (int.length <= degDigits) return n;
    // 度分：整數部分比「度」多兩位
    const sign = n < 0 ? -1 : 1;
    const abs = Math.abs(n);
    const d = Math.floor(abs / 100);
    return sign * (d + (abs - d * 100) / 60);
  };
  const lat = deg(m[1], 2);
  const lon = deg(m[2], 3);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  const depthKm = m[3] === undefined ? null : Math.abs(Number(m[3])) / 1000;
  return { lat: Math.round(lat * 100) / 100, lon: Math.round(lon * 100) / 100, depthKm };
}

const NUM_MAG = /^\d+(?:\.\d+)?$/;

interface RawItem {
  eid?: unknown;
  ctt?: unknown;
  rdt?: unknown;
  ttl?: unknown;
  at?: unknown;
  anm?: unknown;
  cod?: unknown;
  mag?: unknown;
  maxi?: unknown;
  int?: unknown;
}

const str = (v: unknown) => (typeof v === "string" ? v : "");
// 國內的震源／震度電文（遠地地震、南海トラフ解說這些不合併進地震清單）
const DOMESTIC = /^(震度速報|震源に関する情報|震源・震度情報|顕著な地震の震源要素更新のお知らせ)$/;
const NOTICE = /臨時情報|後発地震注意情報/;

/** list.json（unknown）→ 地震清單（新的在前）＋臨時資訊。格式整個不對（不是陣列）丟例外，讓呼叫端當成抓取失敗 */
export function parseQuakeList(raw: unknown): { quakes: Quake[]; notices: QuakeNotice[] } {
  if (!Array.isArray(raw)) throw new Error("list.json 不是陣列");
  const items = (raw as RawItem[]).filter((x) => x && typeof x === "object").toSorted((a, b) => str(a.ctt).localeCompare(str(b.ctt)));
  const byId = new Map<string, Partial<Quake> & { id: string; at: string }>();
  const notices: QuakeNotice[] = [];
  for (const x of items) {
    const ttl = str(x.ttl);
    if (NOTICE.test(ttl)) {
      notices.push({ title: ttl, at: str(x.rdt) || str(x.at) });
      continue;
    }
    if (!DOMESTIC.test(ttl)) continue;
    const id = str(x.eid);
    const at = str(x.at);
    if (!id || !at || Number.isNaN(Date.parse(at))) continue;
    const q = byId.get(id) ?? { id, at };
    q.at = at; // 後面的電文可能修正發生時間
    const place = str(x.anm).trim();
    const coord = parseCoord(x.cod);
    if (place && coord) {
      q.place = place;
      q.lat = coord.lat;
      q.lon = coord.lon;
      // 震源要素更新沒給深度時保留上一份的
      if (coord.depthKm !== null || q.depthKm === undefined) q.depthKm = coord.depthKm;
      const mag = str(x.mag).trim();
      q.mag = NUM_MAG.test(mag) ? Number(mag) : null;
    }
    if (isIntensity(x.maxi)) {
      q.maxInt = x.maxi;
      const prefs: QuakePref[] = [];
      if (Array.isArray(x.int)) {
        for (const p of x.int as { code?: unknown; maxi?: unknown }[]) {
          const code = str(p?.code);
          if (!isIntensity(p?.maxi) || !PREF_ZH[code]) continue;
          prefs.push({ code, name: PREF_ZH[code], maxInt: p.maxi });
        }
      }
      q.prefs = prefs.toSorted((a, b) => intensityRank(b.maxInt) - intensityRank(a.maxInt) || a.code.localeCompare(b.code));
    }
    byId.set(id, q);
  }
  const quakes: Quake[] = [];
  for (const q of byId.values()) {
    if (!q.maxInt) continue; // 日本沒有觀測到震度（遠海、只有震源資訊）
    quakes.push({
      id: q.id,
      at: q.at,
      place: q.place ?? null,
      lat: q.lat ?? null,
      lon: q.lon ?? null,
      depthKm: q.depthKm ?? null,
      mag: q.mag ?? null,
      maxInt: q.maxInt,
      prefs: q.prefs ?? [],
    });
  }
  quakes.sort((a, b) => Date.parse(b.at) - Date.parse(a.at) || b.id.localeCompare(a.id));
  notices.sort((a, b) => b.at.localeCompare(a.at));
  return { quakes, notices };
}

/** 最近 days 天內（以 now 為準）各震度的次數，1 → 7 */
export function countByIntensity(quakes: Quake[], now: number, days = 7): { int: Intensity; n: number }[] {
  const since = now - days * 86_400_000;
  const n = new Map<Intensity, number>();
  for (const q of quakes) if (Date.parse(q.at) >= since) n.set(q.maxInt, (n.get(q.maxInt) ?? 0) + 1);
  return INTENSITIES.map((int) => ({ int, n: n.get(int) ?? 0 }));
}

/** 日本時間 ISO → 「12/8 17:01」（字串本身就是日本時間，直接切，不經過時區換算） */
export function jstText(iso: string): string {
  const m = /^\d{4}-(\d{2})-(\d{2})T(\d{2}:\d{2})/.exec(iso);
  return m ? `${Number(m[1])}/${Number(m[2])} ${m[3]}` : iso;
}

/** 深度的寫法：0 → 「很淺」、10 → 「約 10 公里」 */
export function depthText(km: number | null): string | null {
  if (km === null) return null;
  return km === 0 ? "很淺" : `約 ${Math.round(km)} 公里`;
}
