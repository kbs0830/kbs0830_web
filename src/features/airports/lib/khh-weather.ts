import { decodeMetar, type FlightCategory } from "@/features/metar/lib/metar";
import type { Locale } from "@/shared/i18n/config";

// 小港機場「現在天氣、對起降的影響」（流量待辦 #15，2026-12-02）。輸入是 RCKH 的 METAR 原文（features/metar/lib/metar-live.ts），
// 輸出一句白話＋保守的影響說法。純函式、不連網。規則刻意保守、只講「可能」，不保證能飛或不能飛，
// 一律註明以航空公司與機場公告為準；電報本身不會寫「颱風」，所以不判斷颱風，只在風雨大時提醒去看氣象署。
// 門檻是這個頁面自己定的「提醒用」門檻，不是航空公司或民航局的起降標準（各機型、各公司的限制不同）。
// 跑道：RCKH 只有一條 09/27（東西向），側風＝風速 × sin(風向與跑道方向的夾角)；跑道真方向跟 90/270 差幾度，這裡不細算，所以寫「約」。

export type Impact = "ok" | "watch" | "warn";

export interface KhhWeather {
  /** 觀測時間（台灣時間 HH:MM）跟距離現在幾分鐘；讀不出來是 null */
  obsHm: string | null;
  ageMin: number | null;
  /** 一句白話：風、能見度、雲底、天氣現象 */
  sentence: string;
  /** 逐項白話（風／能見度／雲／天氣現象），給展開的細節 */
  parts: string[];
  impact: Impact;
  /** 影響的說法（保守） */
  impactText: string;
  category: FlightCategory | null;
  /** 側風約幾節（用陣風算的上限）；無風或風向不定是 null */
  crosswindKt: number | null;
}

const kt2kmh = (kt: number) => Math.round(kt * 1.852);

/** 風向 deg 對東西向跑道的側風分量（節） */
export function crosswind(dir: number, speedKt: number): number {
  return Math.round(Math.abs(Math.sin(((dir - 90) * Math.PI) / 180)) * speedKt);
}

const COMPASS_ZH = ["北", "東北偏北", "東北", "東北偏東", "東", "東南偏東", "東南", "東南偏南", "南", "西南偏南", "西南", "西南偏西", "西", "西北偏西", "西北", "西北偏北"];
const COMPASS_EN = ["north", "north-northeast", "northeast", "east-northeast", "east", "east-southeast", "southeast", "south-southeast", "south", "south-southwest", "southwest", "west-southwest", "west", "west-northwest", "northwest", "north-northwest"];
const compass = (deg: number, en: boolean) => (en ? COMPASS_EN : COMPASS_ZH)[Math.round((deg % 360) / 22.5) % 16];

/** 電報的觀測時間（日、時、分 UTC）換成「離 now 幾分鐘前」；day 對不上本月就往前一個月找 */
export function obsAge(raw: string, now: number): { ageMin: number; hm: string } | null {
  const m = raw.match(/\b(\d{2})(\d{2})(\d{2})Z\b/);
  if (!m) return null;
  const [day, h, min] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const d = new Date(now);
  for (let back = 0; back < 2; back++) {
    const t = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - back, day, h, min);
    if (new Date(t).getUTCDate() === day && t <= now + 5 * 60_000) {
      const tw = new Date(t + 8 * 3600_000);
      return { ageMin: Math.round((now - t) / 60_000), hm: `${String(tw.getUTCHours()).padStart(2, "0")}:${String(tw.getUTCMinutes()).padStart(2, "0")}` };
    }
  }
  return null;
}

export function describeKhhWeather(raw: string, now: number, locale: Locale = "zh-Hant"): KhhWeather {
  const en = locale === "en";
  // 只看「現在」的部分：BECMG／TEMPO（預報）、RMK（備註）之後不算
  const body = raw.split(/\b(?:BECMG|TEMPO|RMK)\b/)[0];
  const toks = body.split(/\s+/);

  let dir: number | null = null;
  let spd = 0;
  let gust = 0;
  for (const t of toks) {
    const w = t.match(/^(VRB|\d{3})(\d{2,3})(?:G(\d{2,3}))?(KT|MPS)$/);
    if (!w) continue;
    const k = w[4] === "MPS" ? 1.94384 : 1;
    dir = w[1] === "VRB" ? null : Number(w[1]);
    spd = Math.round(Number(w[2]) * k);
    gust = w[3] ? Math.round(Number(w[3]) * k) : 0;
    break;
  }
  const cavok = toks.includes("CAVOK");
  let vis: number | null = cavok ? 9999 : null;
  if (!cavok) {
    for (const t of toks.slice(2)) {
      if (/^\d{4}$/.test(t) && !/Z$/.test(t)) {
        vis = Number(t);
        break;
      }
    }
  }
  let ceiling: number | null = null;
  let cb = false;
  let lowest: number | null = null; // 最低的一層雲（含少量、疏雲）
  for (const t of toks) {
    const c = t.match(/^(BKN|OVC|VV)(\d{3})(CB|TCU)?$/);
    if (c) ceiling = Math.min(ceiling ?? Infinity, Number(c[2]) * 100);
    const l = t.match(/^(FEW|SCT|BKN|OVC|VV)(\d{3})/);
    if (l) lowest = Math.min(lowest ?? Infinity, Number(l[2]) * 100);
    if (/^(FEW|SCT|BKN|OVC)\d{3}(CB|TCU)$/.test(t)) cb = true;
  }
  const wx = toks.filter((t) => /^(RE)?(\+|-|VC)?(MI|PR|BC|DR|BL|SH|TS|FZ)?(DZ|RA|SN|SG|IC|PL|GR|GS|UP|BR|FG|FU|VA|DU|SA|HZ|PY|PO|SQ|FC|SS|DS)*$/.test(t) && /[A-Z]{2}/.test(t) && !/^(NSC|NSW|AUTO|COR|CAVOK|NOSIG|METAR|SPECI|NIL)$/.test(t) && !/^[A-Z]{4}$/.test(t) || /^(RE)?(\+|-|VC)?TS/.test(t));
  const has = (re: RegExp) => wx.some((t) => re.test(t) && !t.startsWith("RE"));
  const thunder = has(/TS/) || cb;
  const fog = has(/FG/);
  const heavyRain = has(/^\+(SH)?RA/) || has(/^\+TSRA/);
  const rain = has(/RA|DZ|SH/);

  // 影響評估（保守；只往「可能」說）
  const gustMax = Math.max(spd, gust);
  const xw = dir === null ? null : crosswind(dir, gustMax);
  const reasonsWarn: string[] = [];
  const reasonsWatch: string[] = [];
  if (thunder) reasonsWarn.push(en ? "thunderstorm activity nearby" : "附近有雷暴");
  if (vis !== null && vis < 1000) reasonsWarn.push(en ? "very low visibility (under 1 km)" : "能見度很低（不到 1 公里）");
  else if (vis !== null && vis < 5000) reasonsWatch.push(en ? `reduced visibility (${vis} m)` : `能見度偏低（${vis} 公尺）`);
  if (ceiling !== null && ceiling < 500) reasonsWarn.push(en ? `very low cloud base (${ceiling} ft)` : `雲底很低（${ceiling} 呎）`);
  else if (ceiling !== null && ceiling < 1000) reasonsWatch.push(en ? `low cloud base (${ceiling} ft)` : `雲底偏低（${ceiling} 呎）`);
  if (spd >= 25 || gust >= 35) reasonsWarn.push(en ? "strong wind" : "風很強");
  else if (spd >= 18 || gust >= 25) reasonsWatch.push(en ? "fairly strong wind" : "風偏強");
  if (xw !== null && xw >= 25) reasonsWarn.push(en ? `a strong crosswind (about ${xw} kt)` : `側風很大（約 ${xw} 節）`);
  else if (xw !== null && xw >= 15) reasonsWatch.push(en ? `a noticeable crosswind (about ${xw} kt)` : `側風偏大（約 ${xw} 節）`);
  if (heavyRain) reasonsWarn.push(en ? "heavy rain" : "雨很大");
  else if (rain) reasonsWatch.push(en ? "rain" : "有降雨");
  if (fog) reasonsWatch.push(en ? "fog or mist" : "有霧");

  const decoded = decodeMetar(raw, locale);
  const age = obsAge(raw, now);
  const windy = spd >= 25 || gust >= 35;
  const impact: Impact = reasonsWarn.length ? "warn" : reasonsWatch.length ? "watch" : "ok";
  const join = (xs: string[]) => xs.join(en ? ", " : "、");

  const typhoonHint = windy || heavyRain ? (en ? " The report itself does not say whether a typhoon is involved; check the Central Weather Administration and your airline." : " 電報本身不會寫是不是颱風，颱風消息請看中央氣象署與航空公司公告。") : "";
  const impactText =
    impact === "ok"
      ? en
        ? "Nothing in this report would obviously disrupt takeoffs and landings. Flights can still be delayed for other reasons; rely on your airline's notices."
        : "這份電報裡沒有看到會明顯影響起降的天氣。航班仍可能因其他原因延誤，一切以航空公司公告為準。"
      : impact === "watch"
        ? en
          ? `Worth watching: ${join(reasonsWatch)}. This may slow operations and cause some delays, but it does not mean flights cannot operate. Rely on your airline's notices.`
          : `需要留意：${join(reasonsWatch)}。可能讓部分航班延誤，但不代表不能飛，一切以航空公司公告為準。`
        : en
          ? `Weather that may well affect operations: ${join([...reasonsWarn, ...reasonsWatch])}. Delays or diversions are more likely than usual, but whether a flight operates is decided by the airline and the airport, so check their notices before leaving.${typhoonHint}`
          : `可能明顯影響起降：${join([...reasonsWarn, ...reasonsWatch])}。延誤或改降的機會比平常高，但能不能飛由航空公司與機場決定，出門前請先看他們的公告。${typhoonHint}`;

  // 一句白話
  const windPart = spd === 0 && gust === 0 ? (en ? "calm" : "無風") : dir === null
    ? en ? `variable wind ${spd} kt (${kt2kmh(spd)} km/h)${gust ? `, gusting ${gust} kt` : ""}` : `風向不定、風速 ${spd} 節（約 ${kt2kmh(spd)} km/h）${gust ? `，陣風 ${gust} 節` : ""}`
    : en ? `wind from the ${compass(dir, true)} at ${spd} kt (${kt2kmh(spd)} km/h)${gust ? `, gusting ${gust} kt` : ""}` : `${compass(dir, false)}風 ${spd} 節（約 ${kt2kmh(spd)} km/h）${gust ? `，陣風 ${gust} 節` : ""}`;
  const visPart = vis === null ? null : vis >= 9999 ? (en ? "visibility 10 km or more" : "能見度 10 公里以上") : en ? `visibility ${vis >= 1000 ? `${(vis / 1000).toFixed(1)} km` : `${vis} m`}` : `能見度 ${vis >= 1000 ? `${(vis / 1000).toFixed(1)} 公里` : `${vis} 公尺`}`;
  const cloudPart = lowest === null ? (cavok ? null : en ? "no significant cloud" : "沒有明顯的雲") : en ? `lowest cloud at ${lowest.toLocaleString("en-US")} ft${ceiling === null ? " (no ceiling)" : ""}` : `最低的雲在 ${lowest.toLocaleString("en-US")} 呎${ceiling === null ? "（沒有雲幕）" : ""}`;
  const wxPart = [thunder ? (en ? "thunderstorms" : "雷暴") : null, heavyRain ? (en ? "heavy rain" : "大雨") : rain ? (en ? "rain" : "降雨") : null, fog ? (en ? "fog" : "霧") : null, has(/BR|HZ/) ? (en ? "mist or haze" : "薄霧或霾") : null].filter((x): x is string => x !== null);
  const bits = [windPart, visPart, cloudPart, wxPart.length ? join(wxPart) : en ? "no rain or fog" : "沒有降雨或霧"].filter((x): x is string => x !== null);
  const sentence = `${bits.join(en ? "; " : "，")}${en ? "." : "。"}`.replace(/^./, (c) => c.toUpperCase());

  return {
    obsHm: age?.hm ?? null,
    ageMin: age?.ageMin ?? null,
    sentence,
    parts: decoded.summary.slice(1),
    impact,
    impactText,
    category: decoded.category,
    crosswindKt: xw,
  };
}
