import type { Route } from "next";
import DotList from "@/shared/ui/DotList";
import Link from "next/link";
import { dataFile } from "@/shared/server/data-file";
import PageShell from "@/shared/layout/PageShell";
import SectionHeading from "@/shared/ui/SectionHeading";
import BulletList from "@/shared/ui/BulletList";
import CollapsePanel from "@/shared/ui/CollapsePanel";
import RadarLive from "@/features/radar/components/RadarLive";
import RadarHourly from "@/features/radar/components/RadarHourly";
import RadarCapture from "@/features/radar/components/RadarCapture";
import RadarFlightLookup from "@/features/radar/components/RadarFlightLookup";
import { BarChart, ShareList, Tiles } from "@/shared/ui/StatCharts";
import { detail, dex, readState } from "@scripts/lib/radar.js";
import { DEX_HIDDEN } from "@/features/radar/lib/aircraft-dex";
import { ensureRadarReport, readRadarReport } from "@/features/radar/lib/radar-report";
import { captureSummary } from "@/features/radar/lib/radar-capture";
import { airlineIcaoName } from "@/features/travel/lib/airline-icao-en";
import { nf, monthDay as md, twHour } from "@/shared/format";
import { Suspense } from "react";
import { after, connection } from "next/server";
import LoadingBlock from "@/shared/ui/LoadingBlock";
import { RADAR_LIVE_URL, SITE_URL } from "@/shared/site/site";
import JsonLd from "@/shared/ui/JsonLd";
import { loadLiveJsonLd } from "@/features/now/lib/live-stream";
import { localeHref, type Locale } from "@/shared/i18n/config";
import { BookOpenIcon, RadarIcon } from "@/shared/ui/icons";

// /radar 跟 /en/radar 共用的畫面（2026-12-02）。metadata 在各自的 page.tsx。
// ⚠️ 隱私：接收器在使用者家。這一頁只放數字、航空公司、時段——不放座標、涵蓋範圍、最遠距離，也不寫離哪個機場多近（CLAUDE.md「自家 FR24 雷達」）。
//    英文版一樣：翻譯時沒有加任何位置資訊（「高雄周邊的地圖」是直播畫面本來就公開的描述，原文就有）。
// 英文版沒放：AI 日報（本地 AI 用中文寫的，一句連回中文頁）。
// Cache Components：頁首是外殼、數字串流進來（先 connection()）。

const radarFile = () => dataFile("RADAR_FILE", "radar.json");
// 讀檔＋算現在的數字放在元件外面：元件裡直接呼叫 Date.now() 會被 React 的 purity 規則擋（每次請求重算本來就是這頁要的）
const loadRadar = () => detail(readState(radarFile()), Date.now());
// 第一屏那句話用的「近 7 天捕捉率」：只有比例，沒有位置（Date.now 一樣放在元件外面）
// 台灣現在幾點（0 架時的說明依時段改；Date.now 放在元件外面）
const loadHour = () => twHour(Date.now());
const loadWeekCapture = () => captureSummary(Date.now()).week.capturePct;
/** detail().flightsNow 的一筆（radar.js 是 JS，型別在這裡補） */
type DailyRow = { date: string; unique: number | null; peak: number | null; uptime: number | null };
type NowFlight = { flight: string; airline?: string | null; alt: number | null; airlineName: string | null; typeName: string | null };

async function RadarContent({ locale }: { locale: Locale }) {
  const en = locale === "en";
  await connection(); // Cache Components：下面讀的都是即時資料（TODO C13）
  // AI 日報（TODO H6）：昨天的還沒寫就在回應送出後寫一份（features/radar/lib/radar-report.ts），這次先顯示已有的
  after(() => ensureRadarReport());
  const report = readRadarReport();
  const d = loadRadar();
  const weekCapture = loadWeekCapture();
  const todayAircraft = d.today?.unique ?? 0;
  const liveLd = loadLiveJsonLd(en, `${SITE_URL}${localeHref(locale, "/radar")}`);
  // 「近 30 天」只畫有資料的天數（2026-12-07，U9）：記錄是 11/21 才開始，前兩週整片空白看起來像壞掉；等滿 30 天自然變回 30 天。
  // 只去掉最前面還沒開始記錄的日子，中間漏記的日子照樣留空（那是真的沒資料）
  const daily: DailyRow[] = "daily" in d ? d.daily : [];
  const firstData = daily.findIndex((v) => v.unique != null);
  const recorded = firstData > 0 ? daily.slice(firstData) : daily;
  const dailyTop = Math.max(0, ...recorded.map((v) => v.unique ?? 0));
  const dexCount = (dex(readState(radarFile())) as { code: string }[]).filter((e) => !DEX_HIDDEN.has(e.code)).length;

  // 看直播入口（資料讀不到時也要有）
  const watchLive = (
    <>
      {liveLd && <JsonLd data={liveLd} />}
      {/* 看直播的入口放在第一屏（2026-12-08）：原本只在頁尾「怎麼看」區塊裡 */}
      <p className="mb-6">
        <a href={RADAR_LIVE_URL} target="_blank" rel="noopener noreferrer" data-testid="radar-watch-live" className="inline-block py-3 -my-3 text-sm text-(--accent) font-mono tracking-wide underline underline-offset-4">
          {en ? "24-hour live map stream · YouTube ↗" : "24 小時即時地圖直播 · YouTube Live ↗"}
        </a>
      </p>
    </>
  );
  // 3D 立體雷達（2026-12-15）入口：只有中文版（英文頁不能有漢字，/en/radar/3d 還沒做）；統計讀不到時也放（3D 頁自己抓座標 API）
  const entry3d = !en && (
    <Link
      href="/radar/3d"
      data-testid="radar-3d-entry"
      className="group mb-4 flex items-center justify-between border border-(--border) rounded-sm px-5 py-4 hover:border-(--accent) transition-colors"
    >
      <span>
        <span className="flex items-center gap-2 text-base font-light text-(--text) group-hover:text-(--accent) transition-colors"><RadarIcon size={16} className="shrink-0 text-(--muted) group-hover:text-(--accent) transition-colors" />3D 立體 · 3D Radar</span>
        <span className="block mt-0.5 text-[13px] font-light text-(--muted)">以小港機場為中心，把收到的飛機畫成立體航跡，看起飛爬升、進場下滑</span>
      </span>
      <span aria-hidden className="text-(--muted) group-hover:text-(--accent) transition-colors">→</span>
    </Link>
  );
  // 航班號查詢（2026-12-09）：只要有索引就能查，雷達統計讀不到時也放。只有日期與天數（規則在 RadarFlightLookup.tsx）
  const lookup = (
    <section className="mb-12">
      <SectionHeading en={en ? undefined : "Flight lookup"}>{en ? "Has it received this flight?" : "查班號：收到過這班嗎"}</SectionHeading>
      <RadarFlightLookup en={en} />
      <p className="mt-4 text-xs text-(--muted) font-light leading-relaxed">
        {en
          ? "Only airline flights are recorded — the callsign and the date, kept for 120 days, nothing about the time, position or altitude. Private aircraft are not recorded."
          : "只記航空公司航班的呼號和日期，保留 120 天；不記時間、位置、高度，私人飛機不記。"}
      </p>
    </section>
  );
  return (
    <Shell locale={locale}>
      {!("daily" in d) ? (
        <>
          <p className="mb-6 text-sm text-(--muted) font-light">{en ? "The radar data is unavailable right now. Please check back later." : "雷達資料暫時讀不到，晚點再來看看。"}</p>
          {watchLive}
          {entry3d && <div className="mb-12">{entry3d}</div>}
          {lookup}
        </>
      ) : (
        <>
          {/* 第一屏的一句話（UX 包 G）：大數字與圖之前先講結論。「現在幾架」是上面的即時大數字，這句不重複，避免跟 2 秒更新的數字對不上 */}
          <p className="mb-6 text-base font-light text-(--text) leading-relaxed text-pretty" data-testid="radar-summary">
            {en
              ? `${nf.format(todayAircraft)} aircraft received today${weekCapture == null ? "." : `; over the last 7 days the receiver picked up ${weekCapture}% of the scheduled flights.`}`
              : `今天收到 ${nf.format(todayAircraft)} 架飛機${weekCapture == null ? "。" : `，近 7 天時刻表上的航班收到了 ${weekCapture}%（捕捉率）。`}`}
          </p>
          {watchLive}
          <RadarLive locale={locale} initialHour={loadHour()} initial={{ online: Boolean(d.online), aircraftNow: d.aircraftNow ?? 0, lastAircraftAt: d.lastAircraftAt ?? null }} />

          <Tiles
            items={[
              [
                en ? nf.format(d.today?.unique ?? 0) : `${nf.format(d.today?.unique ?? 0)} 架`,
                en ? `Aircraft today · ${nf.format(d.today?.flights ?? 0)} flights` : `今天收到 · 航班 ${nf.format(d.today?.flights ?? 0)}`,
                en
                  ? "Every different aircraft received today, counted once each. “Flights” are the ones that sent an airline flight number; the rest are private planes, military aircraft, helicopters, or planes whose callsign has not arrived yet."
                  : "今天收到的所有飛機（每架只算一次）。「航班」是其中有航空公司班號的；其餘是私人機、軍機、直升機，或呼號還沒收到的。",
              ],
              [en ? nf.format(d.today?.peak ?? 0) : `${nf.format(d.today?.peak ?? 0)} 架`, en ? "Peak at once today" : "今天最多同時 · Peak"],
              [
                en ? nf.format(d.week?.unique ?? 0) : `${nf.format(d.week?.unique ?? 0)} 架次`,
                en ? "Last 7 days" : "近 7 天 · 7 days",
                en
                  ? "The number of different aircraft received each day, added up over 7 days. The same aircraft flying past again the next day is counted again, so these are aircraft-days."
                  : "每天收到幾架不同的飛機，7 天加起來。同一架飛機隔天又飛過會再算一次，所以叫「架次」。",
              ],
              [
                d.week?.uptime != null ? `${d.week.uptime}%` : "–",
                en ? "Uptime" : "在線率 · Uptime",
                en
                  ? "The site asks the receiver every 2 seconds; this is the share of the last 7 days in which it answered and was receiving signals."
                  : "網站每 2 秒問一次接收器，近 7 天裡有回應、而且有在接收訊號的比例。",
              ],
            ]}
          />

          {/* 日報（TODO H6）：數字由程式算好，本機 Gemma 負責寫成句子；Ollama 沒開時是固定句型。只有數量、時段、航空公司、機型 */}
          {en && (
            <p className="mb-12 text-xs text-(--muted) font-light leading-relaxed">
              A short daily note about the day&apos;s traffic is written each day by a local AI in Chinese; you can read it on the{" "}
              <Link href="/radar" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">
                Chinese radar page
              </Link>
              .
            </p>
          )}
          {!en && report && (
            <section className="mb-12" aria-label="日報">
              <SectionHeading en="Daily note">{md(report.date)}の日報</SectionHeading>
              <p className="text-[15px] sm:text-sm font-light leading-[1.9] sm:leading-relaxed text-(--text)">{report.text}</p>
              <p className="mt-2 text-xs text-(--muted) font-light">
                {report.by === "ai"
                  ? "這段話是跑在站長桌機上的本地 AI（Gemma 3）寫的，數字都是程式先算好再交給它，寫完會檢查有沒有冒出沒給它的數字。"
                  : "這段話是程式用固定句型寫的（本地 AI 當時沒開）。"}
                每天第一位來看的人會觸發當天的日報。
              </p>
            </section>
          )}

          {entry3d}

          {/* 機體図鑑（2026-11-25）入口 */}
          <Link
            href={localeHref(locale, "/radar/zukan")}
            className="group mb-12 flex items-center justify-between border border-(--border) rounded-sm px-5 py-4 hover:border-(--accent) transition-colors"
          >
            <span>
              <span className="flex items-center gap-2 text-base font-light text-(--text) group-hover:text-(--accent) transition-colors"><BookOpenIcon size={16} className="shrink-0 text-(--muted) group-hover:text-(--accent) transition-colors" />{en ? "Aircraft Dex" : "機體図鑑 · Zukan"}</span>
              <span className="block mt-0.5 text-[13px] font-light text-(--muted)">{en ? `Aircraft types received are lit up: ${dexCount} so far` : `收到過的機型點亮，目前 ${dexCount} 種`}</span>
            </span>
            <span aria-hidden className="text-(--muted) group-hover:text-(--accent) transition-colors">→</span>
          </Link>

          {/* 現在收到的航班（決策表 Q1，2026-11-25）：航班代碼、機型、高度（四捨五入到 1,000 ft），不放位置、識別碼 */}
          {d.flightsNow.length > 0 && (
            <section className="mb-12">
              <SectionHeading en={en ? undefined : "Now"}>{en ? "Flights received now" : "現在收到的航班"}</SectionHeading>
              <ul className="divide-y divide-(--border) border-y border-(--border)">
                {(d.flightsNow as NowFlight[]).map((f) => (
                  <li key={f.flight} className="flex items-baseline gap-3 py-2.5 text-sm font-light">
                    <span className="font-mono text-(--text) w-20 shrink-0">{f.flight}</span>
                    {/* 手機上航空公司＋機型常常放不下：換行，不截斷（2026-11-30）；桌機照舊一行 */}
                    <span className="text-(--muted) min-w-0 flex-1 leading-snug sm:truncate">
                      {[en && f.airlineName && f.airline ? airlineIcaoName(f.airline, f.airlineName, true) : f.airlineName, f.typeName].filter(Boolean).join(" · ") || "–"}
                    </span>
                    <span className="font-mono text-(--muted) shrink-0">
                      {f.alt === null ? "–" : f.alt === 0 ? (en ? "Ground" : "地面") : `${nf.format(f.alt)} ft`}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-xs text-(--muted) font-light">
                {en ? "Altitude is rounded to the nearest 1,000 feet; no position, distance or aircraft identifier is shown. Updated each time the page is opened." : "高度四捨五入到 1,000 英尺；不顯示位置、距離跟飛機識別碼。頁面每次打開時更新。"}
              </p>
            </section>
          )}

          {lookup}

          <section className="mb-12">
            <SectionHeading en={en ? undefined : "Hourly"}>{en ? "Rhythm of the day" : "一天的節奏"}</SectionHeading>
            <RadarHourly hours={d.hours} en={en} showMax />
            <p className="text-xs text-(--muted) font-light mt-3">{en ? "The most aircraft received at once in each hour, averaged over the last 7 days. There are few flights late at night anyway." : "每小時最多同時收到幾架，近 7 天平均。深夜航班本來就少。"}</p>
          </section>

          <section className="mb-12">
            <SectionHeading en={en ? undefined : "Daily"}>{en ? (recorded.length < 30 ? `Last ${recorded.length} days` : "Last 30 days") : `近 ${recorded.length} 天`}</SectionHeading>
            <BarChart
              label={en ? `Aircraft received per day over the last ${recorded.length} days` : `近 ${recorded.length} 天每天收到幾架飛機`}
              maxLabel={dailyTop > 0 ? (en ? `Max ${nf.format(dailyTop)}` : `最多 ${nf.format(dailyTop)} 架`) : undefined}
              bars={recorded.map((v) => ({
                key: v.date,
                value: v.unique ?? 0,
                title: en
                  ? v.unique == null ? `${md(v.date)}: no data` : `${md(v.date)}: ${v.unique} aircraft, up to ${v.peak} at once, online ${v.uptime}%`
                  : v.unique == null ? `${md(v.date)}：沒有資料` : `${md(v.date)}：${v.unique} 架，最多同時 ${v.peak} 架，在線 ${v.uptime}%`,
              }))}
              caption={
                <>
                  <span>{md(recorded[0].date)}</span>
                  <span>{md(recorded.at(-1)!.date)}</span>
                </>
              }
            />
            <p className="text-xs text-(--muted) font-light mt-3">
              {en
                ? `The number of different aircraft received each day. ${d.since ? `Recording started on ${md(d.since)}; ` : ""}${nf.format(d.total.unique)} aircraft-days in total, up to ${nf.format(d.total.peak)} at once.`
                : `每天收到幾架不重複的飛機。${d.since ? `從 ${md(d.since)} 開始記錄，` : ""}累計 ${nf.format(d.total.unique)} 架次、最多同時 ${nf.format(d.total.peak)} 架。`}
            </p>
          </section>

          <RadarCapture locale={locale} />

          {d.weekAirlines.length > 0 && (
            <section className="mb-12">
              <SectionHeading en={en ? undefined : "Airlines"}>{en ? "Airlines (last 7 days)" : "航空公司（近 7 天）"}</SectionHeading>
              <ShareList
                entries={d.weekAirlines.map((a: { code: string; name: string; n: number }) => [airlineIcaoName(a.code, a.name, en), a.n] as [string, number])}
                total={d.weekAirlines.reduce((n: number, a: { n: number }) => n + a.n, 0)}
              />
              <p className="text-xs text-(--muted) font-light mt-3">{en ? "Worked out from the callsign (for example CAL = China Airlines); aircraft that broadcast no callsign, military aircraft and private aircraft are not counted." : "從呼號判斷（例：CAL＝中華航空）；沒有廣播呼號的、軍機、私人飛機不算在內。"}</p>
            </section>
          )}

          {d.weekTypes.length > 0 && (
            <section className="mb-12">
              <SectionHeading en={en ? undefined : "Aircraft"}>{en ? "Aircraft types (last 7 days)" : "機型（近 7 天）"}</SectionHeading>
              <ShareList
                entries={d.weekTypes.map((t: { code: string; name: string; n: number }) => [t.name === t.code ? t.code : en ? `${t.name} (${t.code})` : `${t.name}（${t.code}）`, t.n] as [string, number])}
                total={d.weekTypes.reduce((n: number, t: { n: number }) => n + t.n, 0)}
              />
              <p className="text-xs text-(--muted) font-light mt-3">
                {en ? "Looked up from the identifier the aircraft broadcasts in the " : "用飛機廣播的識別碼查 "}
                <a href="https://www.adsbdb.com/" className="underline underline-offset-4" target="_blank" rel="noopener noreferrer">adsbdb</a>
                {en ? " aircraft database; only the top 10 are counted, and ones that cannot be looked up are not counted." : " 的機型資料；只算前 10 名，查不到的不算。"}
              </p>
            </section>
          )}

          <CollapsePanel title={en ? "How to read the 24-hour live stream" : "24 小時直播怎麼看"}>
            <BulletList
              items={
                en
                  ? [
                      "Map: the area around Kaohsiung, drawn with coastlines, county boundaries, airport runways and navigation aids. The small white aircraft are the ones being received now, and the pale blue tail behind each is the route flown in the last 5 minutes, fading with age.",
                      "\u201cFeatured flight\u201d on the right: switches to another aircraft every 12 seconds, listing flight number, airline, aircraft type, altitude, ground speed, heading and climb rate; only normal commercial flight numbers are looked up for registration, manufacturer and operator, and private aircraft or flights without a flight number do not show these.",
                      "\u201cJust passed\u201d on the right: commercial flights that left more than 1 minute ago, kept for the last 24 hours with no limit on the count, as many rows as the screen can fit. Aircraft the receiver heard but only partly decoded (no coordinates) are also listed here if their flight number is normal; they just do not appear on the map.",
                      "Updates: the server reads the receiver every 2 seconds, so the picture lags the real position of the aircraft by about 4 to 6 seconds; between two readings movement is drawn continuously by interpolation, and when data is temporarily missing it is extrapolated from speed and heading for at most 75 seconds.",
                      "When there are no aircraft (Kaohsiung airport has a night curfew, so there are often no aircraft for a whole hour before dawn) or the receiver is offline: the map is blurred and dimmed, and four cards rotate in the middle: the Kaohsiung departure timetable, the Kaohsiung arrival timetable, the current weather report (METAR) for Kaohsiung airport with a plain-language translation below it, and the radar statistics for the last three days. It switches back to the map as soon as an aircraft appears.",
                      "The volume bar at the bottom left: the stream plays copyright-free music from the YouTube Audio Library, and the bar jumps with the sound.",
                    ]
                  : [
                      "地圖：高雄周邊，畫出海岸線、縣市界、機場跑道、導航台；白色小飛機是現在收到的飛機，後面的淡藍色尾巴是最近 5 分鐘飛過的路線，越舊越淡。",
                      "右邊「焦點航班」：每 12 秒輪流換一架，列出班號、航空公司、機型、高度、地速、航向、升降率；只有正常的商用班號才會查註冊號、製造商、所屬公司，私人機或沒有班號的不顯示這些。",
                      "右邊「剛剛經過」：飛走超過 1 分鐘的商用航班，保留最近 24 小時、沒有筆數上限，畫面放得下幾列就顯示幾列。接收器有聽到、但只收到一部分訊號（沒有座標）的飛機，只要班號正常也會列在這裡，只是不會出現在地圖上。",
                      "更新：伺服器每 2 秒向接收器讀一次，畫面比飛機實際位置大約慢 4 到 6 秒；兩次資料之間用內插畫成連續移動，資料暫時沒來時用速度和航向往前推算，最多推 75 秒。",
                      "沒有飛機（小港夜間有宵禁，凌晨常常整小時沒有飛機）或接收器離線時：地圖模糊壓暗，中間輪播四張卡片——小港起飛時刻表、小港降落時刻表、高雄機場現在的天氣電報（METAR，下面附白話翻譯）、近三天的雷達統計。有飛機一出現就自動切回地圖。",
                      "左下的音量條：直播放的是 YouTube 音訊庫的無版權音樂，音量條會跟著聲音跳。",
                    ]
              }
            />
          </CollapsePanel>

          <CollapsePanel title={en ? "How the numbers are counted" : "數字怎麼算"} className="-mt-px">
            <BulletList
              items={
                en
                  ? [
                      "Received today: the different aircraft seen today (deduplicated by the identifier each aircraft broadcasts); the same aircraft is counted once a day; midnight is by Taiwan time.",
                      "Peak at once: the largest number of aircraft received in the air at the same moment today; \u201cRhythm of the day\u201d is the maximum within each hour.",
                      "Airlines: worked out from the first three letters of the flight number (for example CAL = China Airlines, EVA = EVA Air); aircraft types are looked up by identifier in adsbdb, and ones that cannot be looked up are not counted.",
                      "Position: ADS-B means the aircraft works out its own position by GPS and broadcasts it, and the receiver just picks it up; the site coarsens coordinates to about 100 meters before drawing them.",
                      "Uptime: the share of times the site asked the receiver and the receiver answered and was receiving signals. The receiver sits at home on Wi-Fi and drops offline now and then, so it is never 100%.",
                    ]
                  : [
                      "今天收到：今天出現過的不同飛機（用飛機自己廣播的識別碼去重），同一架一天只算一次；零點以台灣時間為準。",
                      "最多同時：今天某個時刻同時在空中被收到的最大架數；「一天的節奏」是每個小時內的最大值。",
                      "航空公司：從班號開頭三個字母判斷（例如 CAL＝中華航空、EVA＝長榮）；機型是用識別碼去 adsbdb 查，查不到的不算。",
                      "位置：ADS-B 是飛機自己用 GPS 算出位置再廣播，接收器只是收下來；網站把座標粗化到約 100 公尺再給畫面。",
                      "在線率：網站問接收器、接收器有回應而且正在接收訊號的比例。接收器放在家裡、走 Wi-Fi，偶爾會斷線，所以不會是 100%。",
                    ]
              }
            />
          </CollapsePanel>

          <CollapsePanel title={en ? "About this radar" : "關於這台雷達"} className="-mt-px mb-4">
            <BulletList
              items={
                en
                  ? [
                      "A Raspberry Pi (Flightradar24's Pi24 system) with a DVB-T TV stick as the SDR receiver; fr24feed decodes the signal and sends it to Flightradar24 in real time",
                      "This site's server reads it over the home LAN every 2 seconds and keeps only numbers: how many aircraft now, today and per hour, plus airlines and aircraft types",
                      "The YouTube 24-hour stream draws the live position of aircraft on a map around Kaohsiung (coordinates coarsened to about 100 meters); but the map is not centered on the receiver, draws no distance rings and does not mark the receiver's position, and this page only shows numbers and does not work out coverage",
                      "If it is offline for more than 15 minutes, or no aircraft is received for 2 hours in the daytime, an email is sent to me automatically",
                    ]
                  : [
                      "樹莓派（Flightradar24 的 Pi24 系統）＋ DVB-T 電視棒當 SDR 接收器，fr24feed 解碼後即時送到 Flightradar24",
                      "這個網站的伺服器每 2 秒在家裡的區網讀一次，只留數字：現在、今天、每小時幾架，跟航空公司、機型",
                      "YouTube 24 小時直播畫面會在高雄周邊的地圖上畫出飛機即時的位置（座標粗化到約 100 公尺）；但地圖不以接收器為中心、不畫距離圈、不標接收器位置，這一頁也只放數字、不算涵蓋範圍",
                      "離線超過 15 分鐘，或白天 2 小時一架都沒收到，會自動寄信給我",
                    ]
              }
            />
            <div className="mt-8 flex flex-wrap gap-x-8 gap-y-3">
              <a href={RADAR_LIVE_URL} target="_blank" rel="noopener noreferrer" className="inline-block py-3.5 -my-3.5 text-xs text-(--accent) font-mono tracking-wide underline underline-offset-4">
                {en ? "YouTube 24-hour live stream ↗" : "YouTube 24 小時直播 · Live stream ↗"}
              </a>
              <Link href={localeHref(locale, "/projects/fr24-receiver" as Route)} className="inline-block py-3.5 -my-3.5 text-xs text-(--accent) font-mono tracking-wide underline underline-offset-4">
                {en ? "How I built it and debugged it →" : "怎麼架的、怎麼除錯的 · How I built it →"}
              </Link>
              <Link href={localeHref(locale, "/flights")} className="inline-block py-3.5 -my-3.5 text-xs text-(--muted) hover:text-(--accent) transition-colors font-mono tracking-wide">
                {en ? "Flights I have taken myself · Flight Log →" : "我自己搭過的航班 · Flight Log →"}
              </Link>
            </div>
          </CollapsePanel>
        </>
      )}
    </Shell>
  );
}

// 頁首（標題、說明）是 build 時就畫好的外殼；內容讀即時資料，訪客打開時才串流補進來（Cache Components，TODO C13）
function Shell({ children, locale }: { children: React.ReactNode; locale: Locale }) {
  const en = locale === "en";
  return (
    <PageShell
      locale={locale}
      // 2026-11-29：原本「返回飛行紀錄」，但多數人是從首頁小卡或右上角選單進來的，改回首頁（跟其他頁一致）
      eyebrow="My Radar"
      title={en ? "My Radar" : <DotList items={["自家雷達", "My Radar"]} />}
      intro={en ? "An ADS-B receiver I built at home: it picks up the position and altitude aircraft broadcast on 1090 MHz, decodes them, and draws them here; it also feeds Flightradar24." : "家裡自己架的 ADS-B 接收器：收下飛機在 1090 MHz 廣播的位置和高度，解碼後畫在這裡，也分享給 Flightradar24。"}
    >
      {children}
    </PageShell>
  );
}

export default function RadarView({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  return (
    <Suspense
      fallback={
        <Shell locale={locale}>
          <LoadingBlock label={en ? "Loading radar data…" : "讀取雷達資料中…"} minHeight={1100} />
        </Shell>
      }
    >
      <RadarContent locale={locale} />
    </Suspense>
  );
}
