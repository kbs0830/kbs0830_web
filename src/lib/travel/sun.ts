// 日出、日落、白天長度（2026-12-02，天氣頁加日出日落）：用天文公式算，不用外部 API、不連網。
// 公式是 NOAA 的太陽位置演算法（Jean Meeus《Astronomical Algorithms》的簡化版）：
//   ① 由日期算出太陽的黃經、赤緯（declination）跟時差（equation of time）
//   ② 太陽「上緣」碰到地平線的時角 = acos( cos 90.833° ÷ (cos 緯度 × cos 赤緯) − tan 緯度 × tan 赤緯 )；90.833° = 90° ＋ 大氣折射 34′ ＋ 太陽半徑 16′
//   ③ 日出＝正午 − 時角 × 4 分鐘；日落＝正午 ＋ 時角 × 4 分鐘；算兩次（第二次用第一次算出的時刻重算赤緯與時差）
// 跟國立天文台（NAOJ）暦計算室公布的各地日出入比對：2026 年 9 個城市、全年 365 天，誤差都在 2 分鐘內（sun.test.ts 抽樣日期逐一比對）。
// 不含：夏令時間（日本沒有）、地形遮蔽（山、高樓）、海拔（日出時刻提早約 1 分鐘／千公尺這種量級，城市海拔都很低所以忽略）。
// 純函式、沒有 server-only，可以在伺服器或瀏覽器跑。

const RAD = Math.PI / 180;
/** 日出日落的標準天頂角：90° ＋ 大氣折射 34′ ＋ 太陽半徑 16′ ＝ 90.833° */
const ZENITH = 90.833;

export interface SunTimes {
  /** 日出（當地時間，從 0:00 起算的分鐘數，小數）；極夜、永晝時為 null */
  sunrise: number | null;
  sunset: number | null;
  /** 太陽通過南中（正午）的時刻（分鐘） */
  solarNoon: number;
  /** 白天長度（分鐘）；極夜 0、永晝 1440 */
  daylight: number;
}

/** 這一天（UTC 的 0:00）的儒略日 */
const julianDay = (y: number, m: number, d: number) => Date.UTC(y, m - 1, d) / 86400000 + 2440587.5;

/** 某個儒略日的太陽赤緯（度）與時差（分鐘） */
function solarPosition(jd: number) {
  const T = (jd - 2451545) / 36525;
  const L0 = (((280.46646 + T * (36000.76983 + 0.0003032 * T)) % 360) + 360) % 360;
  const M = 357.52911 + T * (35999.05029 - 0.0001537 * T);
  const e = 0.016708634 - T * (0.000042037 + 0.0000001267 * T);
  const Mr = M * RAD;
  const C = Math.sin(Mr) * (1.914602 - T * (0.004817 + 0.000014 * T)) + Math.sin(2 * Mr) * (0.019993 - 0.000101 * T) + Math.sin(3 * Mr) * 0.000289;
  const omega = 125.04 - 1934.136 * T;
  const lambda = L0 + C - 0.00569 - 0.00478 * Math.sin(omega * RAD);
  const eps = 23 + (26 + (21.448 - T * (46.815 + T * (0.00059 - T * 0.001813))) / 60) / 60 + 0.00256 * Math.cos(omega * RAD);
  const decl = Math.asin(Math.sin(eps * RAD) * Math.sin(lambda * RAD)) / RAD;
  const y = Math.tan((eps * RAD) / 2) ** 2;
  const L0r = L0 * RAD;
  const eqTime = 4 * (y * Math.sin(2 * L0r) - 2 * e * Math.sin(Mr) + 4 * e * y * Math.sin(Mr) * Math.cos(2 * L0r) - 0.5 * y * y * Math.sin(4 * L0r) - 1.25 * e * e * Math.sin(2 * Mr)) / RAD;
  return { decl, eqTime };
}

/** 太陽上緣碰到地平線的時角（度）；NaN＝這天太陽不升（極夜）或不落（永晝）。sign：+1 永晝，-1 極夜 */
function hourAngle(lat: number, decl: number): { ha: number; polar: 0 | 1 | -1 } {
  const c = Math.cos(ZENITH * RAD) / (Math.cos(lat * RAD) * Math.cos(decl * RAD)) - Math.tan(lat * RAD) * Math.tan(decl * RAD);
  if (c > 1) return { ha: 0, polar: -1 };
  if (c < -1) return { ha: 180, polar: 1 };
  return { ha: Math.acos(c) / RAD, polar: 0 };
}

/**
 * 某地某一天的日出、日落、白天長度。
 * @param lat 緯度（北緯為正）　@param lon 經度（東經為正）　@param tz 與 UTC 的時差（小時），日本是 9
 */
export function sunTimes(lat: number, lon: number, year: number, month: number, day: number, tz = 9): SunTimes {
  const jd0 = julianDay(year, month, day); // 這天 UTC 0:00
  // 第一次：用當地正午估計；第二次：用第一次算出的日出／日落時刻重算赤緯與時差（誤差從約 1 分鐘降到幾秒）
  const noonUtc = (eq: number) => 720 - 4 * lon - eq; // 太陽南中，UTC 分鐘
  const first = solarPosition(jd0 + noonUtc(0) / 1440);
  const n0 = noonUtc(first.eqTime);
  const h0 = hourAngle(lat, first.decl);
  const at = (minUtc: number) => solarPosition(jd0 + minUtc / 1440);
  const rise = at(n0 - 4 * h0.ha);
  const set = at(n0 + 4 * h0.ha);
  const hr = hourAngle(lat, rise.decl);
  const hs = hourAngle(lat, set.decl);
  const noon = noonUtc(at(n0).eqTime);
  const local = (m: number) => m + tz * 60;
  if (h0.polar !== 0) return { sunrise: null, sunset: null, solarNoon: local(noon), daylight: h0.polar === 1 ? 1440 : 0 };
  const sunrise = local(noonUtc(rise.eqTime) - 4 * hr.ha);
  const sunset = local(noonUtc(set.eqTime) + 4 * hs.ha);
  return { sunrise, sunset, solarNoon: local(noon), daylight: sunset - sunrise };
}

/** 分鐘（0:00 起算，可超過 1440 或為負）→ "06:52"（四捨五入到分鐘） */
export function fmtClock(min: number): string {
  const t = ((Math.round(min) % 1440) + 1440) % 1440;
  return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
}

/** 白天長度 → 小時＋分鐘（四捨五入到分鐘） */
export function hoursMinutes(min: number): { h: number; m: number } {
  const t = Math.round(min);
  return { h: Math.floor(t / 60), m: t % 60 };
}

/** 一個月的「代表日」：月中（15 日）。每月頁的日出日落、白天長度都用這天 */
export const MID_MONTH_DAY = 15;
