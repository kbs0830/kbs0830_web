// 台鐵車次解讀（2026-12-02）。
// 出處與可信度（頁面上也照實寫）：
//  1. 2011-09-28 台鐵「車次全面重新整編」的命名原則——公開整理見 PTT RailTimes〈[情報] 台鐵新車次命名原則〉（tccan，2011-08-13）。
//     這份是網友轉述、不是台鐵官方文件，所以只當「原則」，不當保證。
//  2. 維基百科〈自強號列車〉〈莒光號列車〉：2011-09-28 起自強、莒光定期車次 3 位數、不定期（加班）4 位數、千位固定 5。
//  3. 臺灣鐵道維基館〈臺鐵區間車〉：2011-09-28 起區間車、區間快車依行駛區域編號、跨區以行駛里程較長者為準。
//  4. 對照班次（維基百科〈臺鐵區間車〉2026-07 改點後的敘述）：1006、1038、3005 是區間快車，3132、3157、3252 是區間車——跟下面規則一致。
// 沒有出處的（例如各車號實際跑哪條線、現在還有沒有開）一律不判斷，請看台鐵時刻表。

export type TrainClass = "tze" | "chu" | "local" | "fast-local" | "extra" | "special" | "unknown";

export interface TrainReading {
  number: number;
  cls: TrainClass;
  /** 車種／類別 */
  title: string;
  /** 範圍或路線說明（沒有就不顯示） */
  scope: string | null;
  /** 順行／逆行 */
  direction: { zh: string; en: string; kind: "even" | "odd" };
  /** 補充提醒 */
  notes: string[];
}

type L = (zh: string, en: string) => string;

/** 自強號 3 位數（101–399）：1xx 西幹線、2xx 東幹線、3xx 南迴線；每組的後段是跨線班次 */
function tzeScope(n: number, t: L): string {
  const g = Math.floor(n / 100);
  const r = n % 100;
  if (g === 1) return r <= 70 ? t("西幹線專用", "Western Trunk only") : t("西幹線（南部）接東幹線，往花東", "Western Trunk (south) continuing onto the eastern lines");
  if (g === 2) return r <= 70 ? t("東幹線專用", "Eastern line only") : t("西幹線（中部）接東幹線，往花東", "Western Trunk (central) continuing onto the eastern lines");
  return r <= 70 ? t("南迴線專用", "South-Link line only") : t("西幹線接南迴線，往花東", "Western Trunk continuing onto the South-Link line");
}

function chuScope(n: number, t: L): string {
  const g = Math.floor(n / 100);
  const r = n % 100;
  const kind = r <= 50 ? 0 : r <= 80 ? 1 : 2;
  if (kind === 2) return t("原本暫借給復興號用的號段（復興號停駛後併入莒光號）", "Block originally lent to the Fu-Hsing class (merged into Chu-Kuang after Fu-Hsing stopped)");
  if (g === 5) return kind === 0 ? t("西幹線專用", "Western Trunk only") : t("西幹線（南部）接東幹線，往花東", "Western Trunk (south) continuing onto the eastern lines");
  if (g === 6) return kind === 0 ? t("東幹線專用", "Eastern line only") : t("西幹線（中部）接東幹線，往花東", "Western Trunk (central) continuing onto the eastern lines");
  return kind === 0 ? t("南迴線專用", "South-Link line only") : t("西幹線接南迴線，往花東", "Western Trunk continuing onto the South-Link line");
}

interface Block { from: number; to: number; cls: TrainClass; zh: string; en: string; scopeZh: string; scopeEn: string }

/** 4 位數的非對號區間車／區間快（2011 年原則）；範圍照來源原文 */
const LOCAL_BLOCKS: Block[] = [
  { from: 1001, to: 1099, cls: "fast-local", zh: "區間快車", en: "Fast local (Qujian Kuai)", scopeZh: "北部（基隆—新竹—苗栗間為主）", scopeEn: "Northern area (mainly Keelung–Hsinchu–Miaoli)" },
  { from: 1101, to: 1699, cls: "local", zh: "區間車", en: "Local (Qujian)", scopeZh: "北部（基隆—新竹—苗栗間為主）", scopeEn: "Northern area (mainly Keelung–Hsinchu–Miaoli)" },
  { from: 1701, to: 1799, cls: "local", zh: "區間車", en: "Local (Qujian)", scopeZh: "北部・六家線", scopeEn: "Northern area, Liujia line" },
  { from: 1801, to: 1899, cls: "local", zh: "區間車", en: "Local (Qujian)", scopeZh: "北部・內灣線", scopeEn: "Northern area, Neiwan line" },
  { from: 1901, to: 1999, cls: "local", zh: "區間車", en: "Local (Qujian)", scopeZh: "北部・林口線（林口線客運已停駛）", scopeEn: "Northern area, Linkou line (passenger service has ended)" },
  { from: 2001, to: 2099, cls: "fast-local", zh: "區間快車", en: "Fast local (Qujian Kuai)", scopeZh: "中部（新竹—彰化—嘉義間為主）", scopeEn: "Central area (mainly Hsinchu–Changhua–Chiayi)" },
  { from: 2101, to: 2299, cls: "local", zh: "區間車", en: "Local (Qujian)", scopeZh: "中部・山線（新竹—斗六間）", scopeEn: "Central area, Mountain line (Hsinchu–Douliu)" },
  { from: 2301, to: 2499, cls: "local", zh: "區間車", en: "Local (Qujian)", scopeZh: "中部・山線（后里—嘉義間）", scopeEn: "Central area, Mountain line (Houli–Chiayi)" },
  { from: 2501, to: 2599, cls: "local", zh: "區間車", en: "Local (Qujian)", scopeZh: "中部・海線", scopeEn: "Central area, Coast line" },
  { from: 2601, to: 2699, cls: "local", zh: "區間車", en: "Local (Qujian)", scopeZh: "中部・成追線", scopeEn: "Central area, Chengzhui line (Chenggong–Zhuifen)" },
  { from: 2701, to: 2899, cls: "local", zh: "區間車", en: "Local (Qujian)", scopeZh: "中部・集集線（含區間快）", scopeEn: "Central area, Jiji line (including fast locals)" },
  { from: 3001, to: 3099, cls: "fast-local", zh: "區間快車", en: "Fast local (Qujian Kuai)", scopeZh: "南部（斗六—嘉義—高雄—屏東—枋寮—臺東間）", scopeEn: "Southern area (Douliu–Chiayi–Kaohsiung–Pingtung–Fangliao–Taitung)" },
  { from: 3101, to: 3499, cls: "local", zh: "區間車", en: "Local (Qujian)", scopeZh: "南部（斗六—嘉義—屏東間）", scopeEn: "Southern area (Douliu–Chiayi–Pingtung)" },
  { from: 3501, to: 3669, cls: "local", zh: "區間車", en: "Local (Qujian)", scopeZh: "南部・屏東線", scopeEn: "Southern area, Pingtung line" },
  { from: 3671, to: 3699, cls: "local", zh: "區間車（原普快車號段，南迴線）", en: "Local (block formerly for Pu-Kuai, South-Link line)", scopeZh: "南部・南迴線", scopeEn: "Southern area, South-Link line" },
  { from: 3701, to: 3899, cls: "local", zh: "區間車", en: "Local (Qujian)", scopeZh: "南部・沙崙線", scopeEn: "Southern area, Shalun line" },
  { from: 4001, to: 4099, cls: "fast-local", zh: "區間快車", en: "Fast local (Qujian Kuai)", scopeZh: "東部（樹林—宜蘭—花蓮—臺東間）", scopeEn: "Eastern area (Shulin–Yilan–Hualien–Taitung)" },
  { from: 4101, to: 4669, cls: "local", zh: "區間車", en: "Local (Qujian)", scopeZh: "東部（樹林—宜蘭—花蓮—臺東間）", scopeEn: "Eastern area (Shulin–Yilan–Hualien–Taitung)" },
  { from: 4671, to: 4699, cls: "local", zh: "區間車（原普快車號段）", en: "Local (block formerly for Pu-Kuai)", scopeZh: "東部", scopeEn: "Eastern area" },
  { from: 4701, to: 4899, cls: "local", zh: "區間車", en: "Local (Qujian)", scopeZh: "東部・平溪線", scopeEn: "Eastern area, Pingxi line" },
];

export function readTrainNumber(input: string, en = false): TrainReading | { error: "empty" | "format" | "range" } {
  const t: L = (zh, e) => (en ? e : zh);
  const s = input.trim().replace(/次$/, "").replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0));
  if (!s) return { error: "empty" };
  if (!/^\d{1,4}$/.test(s)) return { error: "format" };
  const n = Number(s);
  if (n < 1) return { error: "range" };
  const even = n % 2 === 0;
  const direction: TrainReading["direction"] = even
    ? { kind: "even", zh: "偶數：順行", en: "Even: “down” direction (shun-xing)" }
    : { kind: "odd", zh: "奇數：逆行", en: "Odd: “up” direction (ni-xing)" };
  const notes: string[] = [];
  const base = { number: n, direction, notes };

  // 4 位數
  if (n >= 1000) {
    if (n >= 5000 && n <= 5999) {
      const r = readTrainNumber(String(n - 5000), en);
      notes.push(t("千位固定 5＝自強號、莒光號的「不定期列車」（加班車）；後三碼照 3 位數的規則看。例：普悠瑪 2013 年首航是 5208 次。", "A leading 5 marks irregular (extra) Tze-Chiang and Chu-Kuang trains; read the last three digits with the 3-digit rules. Example: the Puyuma's first run in 2013 was No. 5208."));
      const inner = "error" in r ? null : r;
      return {
        ...base,
        cls: "extra",
        title: t("不定期列車（加班車）", "Irregular (extra) train"),
        scope: inner ? `${t("後三碼", "Last three digits")} ${String(n - 5000).padStart(3, "0")}：${inner.title}${inner.scope ? `（${inner.scope}）` : ""}` : null,
        notes,
      };
    }
    const b = LOCAL_BLOCKS.find((x) => n >= x.from && n <= x.to);
    if (b) {
      if (n === 1006 || n === 1038) notes.push(t("例外：1006、1038 次實際行駛潮州—七堵（跨區），歸在北部區間快車號段。", "Exception: Nos. 1006 and 1038 actually run Chaozhou–Qidu (across areas) but sit in the northern fast-local block."));
      notes.push(t("跨區行駛的班次，依行駛里程較長的那一區編號。", "A train that crosses areas is numbered for the area where it runs the longer distance."));
      return { ...base, cls: b.cls, title: t(b.zh, b.en), scope: t(b.scopeZh, b.scopeEn), notes };
    }
    notes.push(t("2011 年的編號原則沒有列這個號段（可能是保留碼，或之後新增）。實際是什麼車請查台鐵時刻表。", "The 2011 numbering plan does not list this block (it may be reserved, or added later). Check the TRA timetable."));
    return { ...base, cls: "unknown", title: t("原則裡沒有列出的 4 位數", "A 4-digit number not in the 2011 plan"), scope: null, notes };
  }

  // 3 位數
  if (n >= 100) {
    if (n <= 399) {
      notes.push(t("2011 原則：自強號只有 1～3 開頭；各車型（EMU3000、普悠瑪、太魯閣、推拉式）共用這組號碼，看車次分不出是哪一種車型。", "Under the 2011 plan Tze-Chiang uses 1xx–3xx; all train types (EMU3000, Puyuma, Taroko, push-pull) share these numbers, so the number alone does not tell you which type it is."));
      return { ...base, cls: "tze", title: t("自強號", "Tze-Chiang Limited Express"), scope: tzeScope(n, t), notes };
    }
    if (n >= 400 && n <= 499) {
      notes.push(t("2011 年的原則沒有編 4 開頭的對號車，但實際有：2023 年富里增停的 411、438 次是自強號（維基百科〈自強號列車〉）。其他 4 開頭請看時刻表。", "The 2011 plan has no 4xx express block, but in practice it exists: Nos. 411 and 438, given a Fuli stop in 2023, are Tze-Chiang (Wikipedia, Tze-Chiang article). Check the timetable for the others."));
      return { ...base, cls: n === 411 || n === 438 ? "tze" : "unknown", title: n === 411 || n === 438 ? t("自強號", "Tze-Chiang Limited Express") : t("4 開頭的對號列車", "A 4xx reserved-seat train"), scope: null, notes };
    }
    if (n >= 500 && n <= 799) {
      if (n % 100 >= 81) notes.push(t("81～99 這一段原本暫借給復興號用；復興號已於 2022-12-27 退出運用，現況請看時刻表。", "The 81–99 part of each block was lent to Fu-Hsing; Fu-Hsing left service on 2022-12-27. Check the timetable for current use."));
      notes.push(t("莒光號班次持續減少，這個號碼現在有沒有開要看時刻表。", "Chu-Kuang service keeps shrinking; check the timetable to see whether this number runs now."));
      return { ...base, cls: "chu", title: t("莒光號", "Chu-Kuang Express"), scope: chuScope(n, t), notes };
    }
    notes.push(t("8、9 開頭的 3 位數不在 2011 年的編號原則裡，請查時刻表。", "3-digit numbers starting with 8 or 9 are not in the 2011 plan; check the timetable."));
    return { ...base, cls: "unknown", title: t("原則裡沒有列出的 3 位數", "A 3-digit number not in the 2011 plan"), scope: null, notes };
  }

  // 1～2 位數：觀光、團體、商務專車
  const grade = n <= 10 ? t("環島線", "round-the-island line") : n <= 40 ? t("自強等級", "Tze-Chiang class") : n >= 51 && n <= 90 ? t("莒光等級", "Chu-Kuang class") : null;
  notes.push(t("來源只列了號段、沒有說明個別車次；特定的觀光列車請看台鐵公告。", "The source lists only the blocks, not individual trains; check TRA announcements for a specific tour train."));
  return {
    ...base,
    cls: "special",
    title: t("觀光、團體、商務專車", "Tour, group-charter or business special"),
    scope: grade,
    notes,
  };
}

/** 規則總覽表（跟 readTrainNumber 同一份出處，頁面上顯示） */
export const TRAIN_NUMBER_RULES: { range: string; zh: string; en: string }[] = [
  { range: "1–10", zh: "觀光、團體、商務專車：環島線", en: "Tour / charter / business specials: round-the-island" },
  { range: "11–40", zh: "觀光、團體、商務專車：自強等級", en: "Tour / charter / business specials: Tze-Chiang class" },
  { range: "51–90", zh: "觀光、團體、商務專車：莒光等級", en: "Tour / charter / business specials: Chu-Kuang class" },
  { range: "101–199", zh: "自強號：西幹線（101–170 專用；171–199 西幹線南部接東幹線往花東）", en: "Tze-Chiang: Western Trunk (101–170 only; 171–199 continue onto the eastern lines)" },
  { range: "201–299", zh: "自強號：東幹線（201–270 專用；271–299 西幹線中部接東幹線往花東）", en: "Tze-Chiang: eastern line (201–270 only; 271–299 from the Western Trunk, central)" },
  { range: "301–399", zh: "自強號：南迴線（301–370 專用；371–399 西幹線接南迴線往花東）", en: "Tze-Chiang: South-Link line (301–370 only; 371–399 from the Western Trunk)" },
  { range: "501–599", zh: "莒光號：西幹線（581–599 原暫借復興號）", en: "Chu-Kuang: Western Trunk (581–599 once lent to Fu-Hsing)" },
  { range: "601–699", zh: "莒光號：東幹線（681–699 原暫借復興號）", en: "Chu-Kuang: eastern line (681–699 once lent to Fu-Hsing)" },
  { range: "701–799", zh: "莒光號：南迴線（781–799 原暫借復興號）", en: "Chu-Kuang: South-Link line (781–799 once lent to Fu-Hsing)" },
  { range: "1001–1999", zh: "北部區間：1001–1099 區間快；1101–1699 區間車；17xx 六家線、18xx 內灣線、19xx 林口線", en: "Northern locals: 1001–1099 fast local; 1101–1699 local; 17xx Liujia, 18xx Neiwan, 19xx Linkou" },
  { range: "2001–2999", zh: "中部區間：20xx 區間快；21xx–24xx 山線；25xx 海線；26xx 成追線；27xx–28xx 集集線", en: "Central locals: 20xx fast local; 21xx–24xx Mountain line; 25xx Coast line; 26xx Chengzhui; 27xx–28xx Jiji" },
  { range: "3001–3999", zh: "南部區間：30xx 區間快；31xx–34xx 斗六—嘉義—屏東；35xx–36xx 屏東線（3671–3699 南迴線）；37xx–38xx 沙崙線", en: "Southern locals: 30xx fast local; 31xx–34xx Douliu–Chiayi–Pingtung; 35xx–36xx Pingtung line (3671–3699 South-Link); 37xx–38xx Shalun" },
  { range: "4001–4899", zh: "東部區間：40xx 區間快；4101–4669 區間車（4671–4699 原普快號段）；47xx–48xx 平溪線", en: "Eastern locals: 40xx fast local; 4101–4669 local (4671–4699 once Pu-Kuai); 47xx–48xx Pingxi" },
  { range: "5000–5999", zh: "千位 5：自強號、莒光號的不定期列車（加班車），後三碼照 3 位數看", en: "Leading 5: irregular (extra) Tze-Chiang / Chu-Kuang trains; read the last three digits" },
];
