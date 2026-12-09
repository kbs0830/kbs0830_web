import { Suspense } from "react";
import { headers } from "next/headers";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import PageShell from "@/shared/layout/PageShell";
import LoadingBlock from "@/shared/ui/LoadingBlock";
import { listPublicHistory, listPublicRadarCsv, publicDailyHistoryFile, publicHistoryDaily, RADAR_CSV_KEEP_DAYS } from "@/features/radar-data/lib/radar-csv";
import { HISTORY_SOURCE } from "@/features/radar-data/lib/history";
import RadarKeyPanel from "@/features/radar-data/components/RadarKeyPanel";
import { whoCanReadRadarData } from "@/features/radar-data/lib/access";
import { activeKeyOf } from "@/features/radar-data/lib/api-keys";
import { SITE_URL } from "@/shared/site/site";
import { twStamp } from "@/shared/format";
import type { Locale } from "@/shared/i18n/config";

// /radar-data、/en/radar-data（2026-12-03）：只列雷達 CSV 的公開版下載，給 @nkust.edu.tw 的 Google 帳號（跟站長）。
// 門禁：proxy.ts 先擋、這裡再驗；其他後台頁面這個身分都看不到。欄位已拿掉接收器位置相關的（見 features/radar-data/lib/public-csv.ts）。

const T = {
  "zh-Hant": {
    eyebrow: "雷達資料 · Radar data",
    title: "雷達 CSV 下載",
    intro: (days: number) => `自家 ADS-B 雷達每小時更新的資料：每一架次一列、每小時彙總一列。只留 ${days} 天。`,
    download: "下載 · Download",
    empty: "還沒有檔案：整點後才會寫出上一小時。",
    historyTitle: "每日歷史（2026-11-21 起）",
    historyNote: "一天一列、舊到新，每天換日補上昨天，不受 90 天限制。逐架次資料從 2026-12-03 開始，更早的只有這份每日統計。",
    historyCols: "每日歷史：date、unique_aircraft（不重複幾架）、peak_concurrent（同時最多幾架）、uptime_pct、polls、airlines／types（「代碼:架數」空白分隔，多到少）、top_airline、top_type、hour_peak_00…hour_peak_23（每小時同時最多幾架，沒資料留空）。",
    flights: "每一架次",
    hourly: "每小時彙總",
    updated: "更新",
    columns: "欄位 · Columns",
    format: "UTF-8（含 BOM，Excel 直接開）、逗號分隔、第一列表頭。時間是台灣時間（UTC+8）。架次在整點切開，跨小時的飛機會有兩列；同一架隔 5 分鐘以上才再收到算新的一筆。",
    flightCols: "每一架次：first_seen（首次收到）、last_seen（最後收到）、callsign（呼號）、aircraft_type（機型）、airline_icao、airline_name（航空公司）、max_alt_ft（最高高度，英呎）、max_gs_kt（最高地速，節）、phase（飛行階段：ground 地面、takeoff 離場爬升、landing 進場落地、approach 下降途中、cruise 高空平飛、overflight 其他經過）、khh_op（arrival／departure＝小港起降，空白＝不是或推不出來）、runway（09／27，只在起降且航向對得上時填）、emergency（出現過 7500／7600／7700）、category（ADS-B 發射器類別，收得到才有）、manufacturer／model／built_year／aircraft_age_y（廠牌、型號、出廠年、機齡，來自 OpenSky 與 adsbdb 的機型資料庫，查不到留空）、flight_no／scheduled_time／actual_time／delay_min（對到小港官方時刻表的班號、表定、實際時間與延誤分鐘，對不到留空）。時間只到分鐘。2026-12-03 起才有新欄位，更早的列這些欄位是空的。",
    hourlyCols: "每小時彙總：hour_start、aircraft（不重複幾架）、commercial_aircraft（商業航班）、peak_concurrent（同時最多幾架）、max_alt_ft、max_gs_kt、airlines、types（「代碼:架數」空白分隔）、uptime_pct（接收器正常運作的比例）、khh_arrivals／khh_departures（該小時小港起降架數）、wind_dir／wind_kt／visibility_m／temp_c／qnh／metar_raw（該小時最近一份 RCKH 的 METAR：風向、風速節、能見度公尺、氣溫、QNH hPa、原文）。",
    privacy: "接收器位置不公開：資料沒有經緯度、距離、方位、涵蓋範圍，也拿掉了 ICAO 位址、起降地、最低高度、接收次數、Squawk、爬升率、航向、起訖高度、註冊號與擁有者（這些可以推算出接收器的位置）。逐點的航跡位置檔也只有站長能下載。請不要公開轉貼，需要完整資料請聯絡站長。",
    sources: "資料來源：機型資料庫為 OpenSky Network（opensky-network.org）的 aircraft database，授權與引用方式以該網站為準；時刻表為高雄國際航空站（kia.gov.tw）公開的即時航班資料；METAR 為 NOAA 航空氣象中心（aviationweather.gov）的公開資料。",
    rate: "每個檔案是一整天；今天的檔案每小時整點後更新。",
    histTitle: "歷史資料（高雄周邊）· History",
    histSource: "來源：adsb.lol 公開歷史資料，不是自家接收器收到的。",
    histLicense: "授權：ODbL 1.0（衍生資料庫，請註明出處 adsb.lol，並以相同授權分享）。",
    histScope: "範圍：以小港機場（公開機場座標）為中心、約 150 公里的方框內的飛機，由 adsb.lol 的全球志願接收網收到。時間與日期都是 UTC（adsb.lol 一個檔案就是一個 UTC 日），欄位跟上面相同，另加 source。起降地與航空公司全名沒有（空白）。",
    histRange: (a: string, b: string, n: number) => `日期範圍：${a} ～ ${b}（${n} 天）`,
    histDaily: "歷史每日統計",
    histNone: "還沒有回補資料。",
  },
  en: {
    eyebrow: "Radar data",
    title: "Radar CSV downloads",
    intro: (days: number) => `Hourly data from my home ADS-B receiver: one row per aircraft pass and one summary row per hour. Kept for ${days} days.`,
    download: "Download",
    empty: "No files yet: the previous hour is written shortly after each full hour.",
    historyTitle: "Daily history (since 2026-11-21)",
    historyNote: "One row per day, oldest first; yesterday is added after each day ends, with no 90-day limit. Per-aircraft data only starts on 2026-12-03; before that only these daily totals exist.",
    historyCols: "Daily history: date, unique_aircraft, peak_concurrent (most seen at once), uptime_pct, polls, airlines / types (\"code:count\", space-separated, most first), top_airline, top_type, hour_peak_00 … hour_peak_23 (most seen at once in each hour; blank = no data).",
    flights: "Per aircraft",
    hourly: "Hourly summary",
    updated: "updated",
    columns: "Columns",
    format: "UTF-8 (with BOM, opens directly in Excel), comma-separated, header in the first row. Times are Taiwan time (UTC+8). Passes are cut at the top of each hour, so an aircraft spanning two hours has two rows; the same aircraft seen again after a gap of 5 minutes or more counts as a new pass.",
    flightCols: "Per aircraft: first_seen, last_seen, callsign, aircraft_type, airline_icao, airline_name, max_alt_ft (highest altitude, feet), max_gs_kt (highest ground speed, knots), phase (flight phase: ground, takeoff = departure climb, landing = final approach to touchdown, approach = descending en route, cruise = level at high altitude, overflight = anything else passing through), khh_op (arrival / departure = a Kaohsiung airport movement; blank = no or unknown), runway (09 / 27, only filled for movements whose heading matches the runway), emergency (squawk 7500 / 7600 / 7700 seen), category (ADS-B emitter category, when received), manufacturer / model / built_year / aircraft_age_y (from the OpenSky and adsbdb aircraft databases; blank if unknown), flight_no / scheduled_time / actual_time / delay_min (matched to the official Kaohsiung airport timetable: flight number, scheduled and actual time, delay in minutes; blank if unmatched). Times are rounded down to the minute. New columns exist from 2026-12-03; older rows have them empty.",
    hourlyCols: "Hourly summary: hour_start, aircraft (distinct aircraft), commercial_aircraft, peak_concurrent (most seen at once), max_alt_ft, max_gs_kt, airlines, types (\"code:count\", space-separated), uptime_pct (share of time the receiver was running), khh_arrivals / khh_departures (Kaohsiung movements that hour), wind_dir / wind_kt / visibility_m / temp_c / qnh / metar_raw (the latest RCKH METAR for that hour: wind direction, wind speed in knots, visibility in metres, temperature, QNH in hPa, raw report).",
    privacy: "The receiver location is not public: there are no coordinates, distances, bearings or coverage figures, and the ICAO address, origin/destination, lowest altitude, message count, squawk, vertical rate, heading, start/end altitude, registration and owner are left out too (they could reveal where the receiver is). The point-by-point track file is available to me only. Please do not republish the data. Contact me if you need the full set.",
    sources: "Sources: the aircraft database is the OpenSky Network aircraft database (opensky-network.org; its own licence and citation terms apply); timetable data is the public live flight data of Kaohsiung International Airport (kia.gov.tw); METAR is public data from the NOAA Aviation Weather Center (aviationweather.gov).",
    rate: "Each file covers one day; today's file is updated shortly after each full hour.",
    histTitle: "Historical data (Kaohsiung area)",
    histSource: "Source: adsb.lol public history. It was not received by my own receiver.",
    histLicense: "Licence: ODbL 1.0 (derived database; credit adsb.lol and share alike under the same licence).",
    histScope: "Scope: aircraft inside a box of about 150 km around Kaohsiung airport (public airport coordinates), as received by adsb.lol's worldwide volunteer network. Dates and times are UTC (one adsb.lol file is one UTC day). Same columns as above plus source; origin/destination and full airline names are blank.",
    histRange: (a: string, b: string, n: number) => `Date range: ${a} to ${b} (${n} days)`,
    histDaily: "Historical daily totals",
    histNone: "No backfilled data yet.",
  },
} as const;

export default function RadarDataView({ locale }: { locale: Locale }) {
  const t = T[locale === "en" ? "en" : "zh-Hant"];
  return (
    <Suspense fallback={<PageShell compact locale={locale} eyebrow={t.eyebrow} title={t.title} intro={t.intro(RADAR_CSV_KEEP_DAYS)}><LoadingBlock /></PageShell>}>
      <Content locale={locale} />
    </Suspense>
  );
}

async function Content({ locale }: { locale: Locale }) {
  await connection();
  const id = await whoCanReadRadarData(await headers());
  if (!id) notFound();
  const key = activeKeyOf(id.via === "local" ? "local" : id.email);
  const status = key ? { prefix: key.prefix, created: twStamp(key.created_at), lastUsed: key.last_used_at ? twStamp(key.last_used_at) : null, expires: twStamp(key.expires_at).slice(0, 10) } : null;
  const t = T[locale === "en" ? "en" : "zh-Hant"];
  const files = listPublicRadarCsv();
  const days = [...new Set(files.map((f) => f.date))];
  const history = publicDailyHistoryFile();
  const hist = listPublicHistory();
  const histDaily = publicHistoryDaily();
  return (
    <PageShell compact locale={locale} eyebrow={t.eyebrow} title={t.title} intro={t.intro(RADAR_CSV_KEEP_DAYS)}>
      <h2 className="mb-2 font-mono text-xs tracking-[0.2em] text-(--muted)">{t.download}</h2>
      {history && (
        <div className="mb-3 border-b border-(--border) pb-3 text-sm">
          <a
            href={`/api/radar-data?file=${history.name}`}
            download={`radar-${history.name}`}
            className="inline-flex min-h-11 items-center text-(--accent) underline-offset-4 hover:underline"
          >
            {t.historyTitle} ({Math.max(1, Math.round(history.bytes / 1024))} KB · {t.updated} {twStamp(history.mtimeMs)})
          </a>
          <p className="max-w-3xl text-[13px] font-light leading-relaxed text-(--muted)">{t.historyNote}</p>
        </div>
      )}
      {days.length === 0 ? (
        <p className="text-sm font-light text-(--muted)">{t.empty}</p>
      ) : (
        <ul className="divide-y divide-(--border) text-sm">
          {days.map((d) => (
            <li key={d} className="flex flex-wrap items-center gap-x-5 gap-y-1 py-2">
              <span className="w-28 font-mono text-(--text)">{d}</span>
              {files.filter((f) => f.date === d).map((f) => (
                <a
                  key={f.name}
                  href={`/api/radar-data?file=${f.name}`}
                  download={`radar-${f.name}`}
                  className="inline-flex min-h-11 items-center text-(--accent) underline-offset-4 hover:underline"
                >
                  {t[f.kind]} ({Math.max(1, Math.round(f.bytes / 1024))} KB · {t.updated} {twStamp(f.mtimeMs)})
                </a>
              ))}
            </li>
          ))}
        </ul>
      )}
      <h2 className="mt-8 mb-2 font-mono text-xs tracking-[0.2em] text-(--muted)">{t.histTitle}</h2>
      <div className="max-w-3xl space-y-1 text-[13px] font-light leading-relaxed text-(--muted)">
        <p className="text-(--text)">{t.histSource}</p>
        <p>
          {t.histLicense}{" "}
          <a href={HISTORY_SOURCE.url} className="text-(--accent) underline-offset-4 hover:underline" rel="noopener noreferrer">adsb.lol</a>
          {" · "}
          <a href={HISTORY_SOURCE.licenseUrl} className="text-(--accent) underline-offset-4 hover:underline" rel="noopener noreferrer">ODbL 1.0</a>
        </p>
        <p>{t.histScope}</p>
        {hist.length > 0 && <p>{t.histRange(hist.at(-1)!.date, hist[0]!.date, hist.length)}</p>}
      </div>
      {hist.length === 0 ? (
        <p className="mt-2 text-sm font-light text-(--muted)">{t.histNone}</p>
      ) : (
        <ul className="mt-2 divide-y divide-(--border) text-sm">
          {histDaily && (
            <li className="flex flex-wrap items-center gap-x-5 gap-y-1 py-2">
              <span className="w-28 font-mono text-(--text)">daily</span>
              <a href={`/api/radar-data?file=${histDaily.name}`} download={`radar-${histDaily.name}`} className="inline-flex min-h-11 items-center text-(--accent) underline-offset-4 hover:underline">
                {t.histDaily} ({Math.max(1, Math.round(histDaily.bytes / 1024))} KB)
              </a>
            </li>
          )}
          {hist.map((f) => (
            <li key={f.name} className="flex flex-wrap items-center gap-x-5 gap-y-1 py-2">
              <span className="w-28 font-mono text-(--text)">{f.date}</span>
              <a href={`/api/radar-data?file=${f.name}`} download={`radar-${f.name}`} className="inline-flex min-h-11 items-center text-(--accent) underline-offset-4 hover:underline">
                {t.flights} ({Math.max(1, Math.round(f.bytes / 1024))} KB · adsb.lol)
              </a>
            </li>
          ))}
        </ul>
      )}
      <h2 className="mt-8 mb-2 font-mono text-xs tracking-[0.2em] text-(--muted)">{t.columns}</h2>
      <div className="max-w-3xl space-y-2 text-[13px] font-light leading-relaxed text-(--muted)">
        <p>{t.format}</p>
        <p>{t.flightCols}</p>
        <p>{t.hourlyCols}</p>
        <p>{t.historyCols}</p>
        <p>{t.rate}</p>
        <p>{t.sources}</p>
        <p className="text-(--text)">{t.privacy}</p>
      </div>
      <RadarKeyPanel locale={locale === "en" ? "en" : "zh-Hant"} status={status} origin={SITE_URL} />
    </PageShell>
  );
}
