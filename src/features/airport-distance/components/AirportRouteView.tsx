import type { Route } from "next";
import Link from "next/link";
import Phrase from "@/shared/ui/Phrase";
import JsonLd from "@/shared/ui/JsonLd";
import PageShell from "@/shared/layout/PageShell";
import ToolNote from "@/shared/tool-kit/ToolNote";
import RouteTimetable from "@/features/airport-distance/components/RouteTimetable";
import RouteBothWays from "@/features/airport-distance/components/RouteBothWays";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import { breadcrumbLd } from "@/shared/site/json-ld";
import { CITY_AIRPORTS, destinationsOf, originsOf, routeInfo, routeSlug, withCode, withCodeEn, type RouteInfo } from "@/features/airport-distance/lib/popular-routes";
import { AIR_SCHEDULE_UPDATED } from "@/features/airport-distance/lib/air-schedule";
import { hm, roundDist } from "@/features/airport-distance/lib/flight-calc";
import type { Locale } from "@/shared/i18n/config";
import { toolPath } from "@/shared/registry/tool-en";
import AnswerLayout from "@/features/japan-weather/components/route-weather/AnswerLayout";
import RouteCards from "@/features/japan-weather/components/route-weather/RouteCards";
import { AsideLinks, AsideSummary } from "@/features/japan-weather/components/route-weather/cards";
import { minutesText, scheduledMinutes } from "@/features/japan-weather/lib/route-weather-links";

// 熱門航線的飛行距離頁（TODO V3，2026-11-27）：/tools/airport-distance/tpe-fuk。去程＋回程共 70 頁靜態產生，第一句就是答案；
// 2026-12-02：小港看板有資料的航線（高雄出發／飛往高雄，22 頁）首屏加時刻表（RouteTimetable，"use cache" 每 30 分鐘重讀記錄檔；整頁有 ensureStatic，不能每次請求才讀（不能串流）），標題改「X飛Y時刻表」。
// 2026-12-01 補那霸、回程頁、時差、直飛班次（2026-12-06 起班次來自 TDX 航空表定，見 features/airport-distance/lib/air-schedule.ts）。
// 資料與算法在 features/airport-distance/lib/popular-routes.ts、flight-calc.ts（跟互動工具共用）。沒有的航線 404。
// 中英文頁共用的畫面（2026-12-02 英文版）：兩個 page.tsx 只剩 metadata 跟 notFound 判斷
// 2026-12-07（流量分析：拿到答案就走、桌機訪客 44%）：答案下面接互連卡片（目的地天氣、日幣），桌機 ≥1024px 改雙欄、右側欄 sticky（AnswerLayout）
const nf = new Intl.NumberFormat("en-US");
const link = "inline-block py-2 text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";

export default function AirportRouteView({ r, locale = "zh-Hant" }: { r: RouteInfo; locale?: Locale }) {
  const en = locale === "en";
  const href = (slug: string) => toolPath(locale, `/tools/airport-distance/${slug}`) as Route;
  const lab = (a: { label: string; labelEn: string }) => (en ? a.labelEn : a.label);
  const flights = en ? r.en.flights : r.flights;
  // 同出發地的其他航點、同目的地的其他出發機場、反方向；回程頁（日本→台灣）兩邊角色對調
  // （2026-12-02：日本地方機場只有桃園出發，所以清單用 destinationsOf／originsOf 過濾，不會連到不存在的頁）
  const sameOrigin = (r.inbound ? originsOf(r.from) : destinationsOf(r.from)).filter((d) => d.code !== r.to.code).map((d) => routeInfo(routeSlug(r.from.code, d.code))!);
  const sameDest = (r.inbound ? destinationsOf(r.to) : originsOf(r.to)).filter((o) => o.code !== r.from.code).map((o) => routeInfo(routeSlug(o.code, r.to.code))!);
  const reverse = routeInfo(routeSlug(r.to.code, r.from.code))!;
  // 沒有資料、而且出發地是台南／台中：指到同目的地有班次資料的高雄頁
  const khhAlt = !r.inbound && r.flights.length === 0 && (r.from.code === "TNN" || r.from.code === "RMQ") ? routeInfo(routeSlug("KHH", r.to.code))! : null;
  const khhHasFlights = khhAlt && khhAlt.flights.length > 0;
  const sideLabel = r.inbound ? "台灣其他機場" : "其他日本城市";
  const sideLabelEn = r.inbound ? "other Taiwan airports" : "other Japanese cities";
  const airlines = [...new Set(flights.map((x) => x.airline).filter(Boolean))].join(en ? ", " : "、");
  // 同城市的另一個機場（桃園↔松山、成田↔羽田）：同樣的搜尋常常兩個都會點
  const jp = r.inbound ? r.from : r.to;
  const sibOrigin = r.from.sib ? routeInfo(routeSlug(r.from.sib, r.to.code)) : null;
  const sibDest = r.to.sib ? routeInfo(routeSlug(r.from.code, r.to.sib)) : null;
  const blurbs = [r.from, r.to].flatMap((a) => (en ? (a.blurbEn ? [a.blurbEn] : []) : a.blurb ? [a.blurb] : []));
  const code = `${r.from.code}→${r.to.code}`;
  const akaOf = (a: { aka: string[] }) => a.aka.join("、");
  // 相關工具：福岡 → 台灣⇄福岡直飛班機與福岡天氣；東京、大阪 → 天氣；日幣
  const wx = jp.code === "FUK" ? "/tools/fukuoka-weather" : jp.code === "NRT" || jp.code === "HND" ? "/tools/tokyo-weather" : jp.code === "KIX" ? "/tools/osaka-weather" : null;
  const wxName = jp.code === "FUK" ? "福岡" : jp.code === "KIX" ? "大阪" : "東京";
  // 桌機側欄：答案摘要＋同目的地的其他機場（表定時間，沒有直飛寫粗估）
  const sched = scheduledMinutes(r);
  const weekly = flights.reduce((n, f) => n + f.weekly, 0);
  // 第一屏（2026-12-14 CTR 換方向）：有班表的航線把「搜尋結果沒有的」放前面——班表時間、每週幾班、最早／最晚幾點飛幾點到；沒有班表的照舊（距離、粗估、時差）
  const s = r.sched;
  const first = s ? flights.find((f) => f.code === s.first)! : null;
  const last = s ? flights.find((f) => f.code === s.last)! : null;
  const toSn = en ? r.to.snEn : r.to.sn;
  // 落地後的下一步：日本 7 個大機場有「機場到市區」頁（slug＝小寫代碼）；回台灣的頁沒有
  // 路徑先存成 string 再交給 toolPath（Route 跟 null 放進同一個三元運算，帶 .next 型別的 tsc 會報 TS2590 union 太複雜；先當 string，用的時候再轉 Route）
  const cityPath: string = `/tools/airport-to-city/${r.to.code.toLowerCase()}`;
  const toCity: string | null = !r.inbound && CITY_AIRPORTS.has(r.to.code) ? (toolPath(locale, cityPath) as string) : null;
  const arrow = (x: RouteInfo) => (en ? `${x.from.snEn} → ${x.to.snEn}` : `${x.from.sn}→${x.to.sn}`);
  const sideTime = (x: RouteInfo) => {
    const m = scheduledMinutes(x);
    return m !== null ? minutesText(m, locale) : `${en ? "~" : "粗估 "}${minutesText(Math.round(x.hours * 60), locale)}`;
  };

  return (
    <PageShell
      locale={locale}
      backHref={toolPath(locale, "/tools/airport-distance")}
      backLabel={en ? "Airport Distance" : "返回機場距離計算"}
      eyebrow={`Tools · ${r.from.code} → ${r.to.code}`}
      title={en ? r.en.h1 : <Phrase>{r.h1}</Phrase>}
    >
      <JsonLd
        data={breadcrumbLd([
          { name: en ? "Home" : "首頁", path: en ? "/en" : "" },
          { name: en ? "Tools" : "小工具", path: toolPath(locale, "/tools") },
          { name: en ? "Airport Distance" : "機場距離計算", path: toolPath(locale, "/tools/airport-distance") },
          { name: en ? `${r.from.labelEn} to ${r.to.labelEn}` : `${r.from.label}飛${r.to.label}`, path: toolPath(locale, `/tools/airport-distance/${r.slug}`) },
        ])}
      />
      <AnswerLayout
        asideLabel={en ? "Summary and related" : "重點與相關"}
        top={
          <>
      <dl className="grid grid-cols-2 lg:grid-cols-3 gap-px bg-(--border) border border-(--border) rounded-sm overflow-hidden mb-6">
        {(s && first && last
          ? en
            ? [
                ["Scheduled flight time", hm(s.min / 60, "en"), s.other !== null ? `${r.inbound ? "from Taiwan" : "return"} ${hm(s.other / 60, "en")}` : "MOTC TDX timetable"],
                ["Direct flights a week", `${s.weekly}`, `${s.airlines} airline${s.airlines === 1 ? "" : "s"}`],
                ...(s.first === s.last
                  ? [["Departs (local time)", first.dep, `arrives ${toSn} ${first.arr}`], ["Straight-line distance", `${nf.format(roundDist(r.km))} km`, `rough estimate ${hm(r.hours, "en")}`]]
                  : [["First departure", first.dep, `arrives ${toSn} ${first.arr}`], ["Last departure", last.dep, `arrives ${toSn} ${last.arr}`]]),
                ["Time difference", "Japan +1 hour", "Japan is ahead of Taiwan"],
                ...(s.first === s.last ? [] : [["Straight-line distance", `${nf.format(roundDist(r.km))} km`, `${nf.format(roundDist(r.miles))} mi`]]),
              ]
            : [
                ["班表飛行時間", hm(s.min / 60), s.other !== null ? `${r.inbound ? "去程" : "回程"} ${hm(s.other / 60)}` : "交通部 TDX 表定"],
                ["直飛每週", `${s.weekly} 班`, `${s.airlines} 家航空`],
                ...(s.first === s.last
                  ? [["起飛（當地時間）", first.dep, `${first.arr} 到${toSn}`], ["直線距離", `${nf.format(roundDist(r.km))} km`, `粗估 ${hm(r.hours)}`]]
                  : [["最早起飛", first.dep, `${first.arr} 到${toSn}`], ["最晚起飛", last.dep, `${last.arr} 到${toSn}`]]),
                ["時差", "日本 +1 小時", "日本比台灣快"],
                ...(s.first === s.last ? [] : [["直線距離", `${nf.format(roundDist(r.km))} km`, `${nf.format(roundDist(r.miles))} mi`]]),
              ]
          : en
          ? [
              ["Straight-line distance", `${nf.format(roundDist(r.km))} km`, `${nf.format(roundDist(r.miles))} mi`],
              ["Approx. flight time", hm(r.hours, "en"), "incl. takeoff and taxiing"],
              ["Time difference", "Japan +1 hour", "Japan is ahead of Taiwan"],
              ["Direct flights", flights.length ? `${flights.length} flight number${flights.length === 1 ? "" : "s"}` : "No data", flights.length ? "see below" : "none on record here"],
              ["From", r.from.nameEn, r.from.code],
              ["To", r.to.nameEn, r.to.code],
            ]
          : [
              ["直線距離", `${nf.format(roundDist(r.km))} km`, `${nf.format(roundDist(r.miles))} mi`],
              ["粗估飛行時間", hm(r.hours), "含起降、滑行"],
              ["時差", "日本 +1 小時", "日本比台灣快"],
              ["直飛班次", r.flights.length ? `${r.flights.length} 個班號` : "無資料", r.flights.length ? "見下方" : "本站沒有紀錄"],
              ["出發", r.from.name, r.from.code],
              ["抵達", r.to.name, r.to.code],
            ]
        ).map(([term, value, sub]) => (
          <div key={term} className="bg-(--bg) px-4 py-4 flex flex-col-reverse">
            <dt className="text-[11px] text-(--muted) font-mono tracking-wide">
              {term}
              <span className="block mt-0.5">{sub}</span>
            </dt>
            <dd className="text-xl font-light text-(--text) font-mono mb-1">{value}</dd>
          </div>
        ))}
      </dl>

      <p className={`text-base sm:text-lg font-light text-(--text) leading-relaxed ${s ? "mb-4" : "mb-10"}`}>
        {en ? r.en.answer : r.answer}
        {en ? ` ${r.en.zone}. ` : `${r.zone}。`}
        {flights.length > 0
          ? en
            ? `Direct flights: ${airlines} (flight numbers below).`
            : `直飛班次：${airlines}（班號見下方）。`
          : en
            ? "This site has no direct-flight data for this route (see below)."
            : "本站沒有這條航線的直飛班次資料（見下方說明）。"}
      </p>
      {s && (
        <ul className="mb-10 text-sm font-light">
          <li>
            <a href="#direct-flights" className={link}>
              {en ? `All ${flights.length} flight numbers with times and days ↓` : `看全部 ${flights.length} 個班號的起降時刻與週幾飛 ↓`}
            </a>
          </li>
          {toCity && (
            <li>
              <Link href={toCity as Route} className={link}>
                {en ? `After landing: ${r.to.nameEn} to the city →` : `落地後：${r.to.name}到市區要多久 →`}
              </Link>
            </li>
          )}
        </ul>
      )}
      <RouteBothWays r={r} locale={locale} />
          </>
        }
        aside={
          <>
            <AsideSummary
              label={en ? "In short" : "重點 · Summary"}
              big={`${arrow(r)} ${en ? r.en.flightTime : r.flightTime}`}
              lines={[
                en ? `${nf.format(roundDist(r.km))} km in a straight line` : `直線 ${nf.format(roundDist(r.km))} km`,
                weekly > 0
                  ? en
                    ? `Direct: ${weekly} flights/week${sched !== null ? `, scheduled ${minutesText(sched, locale)}` : ""}`
                    : `直飛每週 ${weekly} 班${sched !== null ? `，表定約 ${minutesText(sched, locale)}` : ""}`
                  : en
                    ? "No direct flights on record here"
                    : "本站沒有直飛資料",
              ]}
            />
            <RouteCards r={r} locale={locale} />
            <AsideLinks
              title={en ? `Other airports → ${r.to.snEn}` : `其他機場→${r.to.sn}`}
              items={sameDest.map((x) => ({ href: href(x.slug), label: arrow(x), sub: sideTime(x), track: `side-route:${x.slug}` }))}
            />
          </>
        }
      >
      {r.board && <RouteTimetable r={r} locale={locale} />}

      <section id="direct-flights" className="mb-10 scroll-mt-24">
        <h2 className="mb-3 text-[11px] text-(--muted) font-mono tracking-[0.2em] uppercase">{en ? "Direct flights" : "直飛航空與班號 · Direct flights"}</h2>
        {flights.length > 0 ? (
          <>
            <ul className="mb-3 divide-y divide-(--border) border-y border-(--border)">
              {flights.map((f) => (
                <li key={f.code} className="flex items-baseline justify-between gap-4 py-2 text-sm font-light">
                  <span className="text-(--text)">
                    {f.airline ?? (en ? "(airline not in the lookup table)" : "（航空公司對照表沒有）")}
                    <span className="block text-xs text-(--muted)">
                      {f.days} · {f.dep}→{f.arr} · {en ? `${f.weekly}/wk` : `每週 ${f.weekly} 班`}
                    </span>
                  </span>
                  <span className="font-mono text-(--muted)">{f.code}</span>
                </li>
              ))}
            </ul>
            <p className="text-xs font-light text-(--muted) leading-relaxed">
              {en
                ? `Source: MOTC Transport Data eXchange (TDX) air timetable, updated ${AIR_SCHEDULE_UPDATED}. Flights per week is the average over the following four weeks; codeshare flight numbers are counted once. Times are local. Schedules change by season, so check the airline or airport website before booking.`
                : `資料：交通部 TDX 航空表定，更新於 ${AIR_SCHEDULE_UPDATED}。每週班次是之後四週的平均，共掛班號只算一次；時間為當地時間。班表會依季節調整，訂票前請以航空公司或機場官網為準。`}
            </p>
          </>
        ) : (
          <p className="text-sm font-light text-(--muted) leading-relaxed">
            {en
              ? `This site has no direct-flight data from ${withCodeEn(r.from)} to ${withCodeEn(r.to)}, so no airlines or flight numbers are listed (nothing uncertain is written down). Check the airline or airport website for whether a direct flight exists and who flies it.`
              : `本站沒有${withCode(r.from)}到${withCode(r.to)}的直飛班次資料，所以不列航空公司與班號（不確定的不寫）。實際有沒有直飛、哪幾家，請查航空公司或機場官網。`}
            {khhAlt && (
              <>
                {" "}
                {en ? `There are no direct Japan flights on record from ${r.from.labelEn} either; consider flying from Kaohsiung Airport instead: ` : `本站也沒有${r.from.label}出發的日本直飛紀錄，可以考慮改從高雄小港機場出發：`}
                <Link href={href(khhAlt.slug)} className={link}>
                  {en ? `Kaohsiung to ${r.to.labelEn}` : `高雄到${r.to.label}`}
                </Link>
                {khhHasFlights ? (en ? ", where the timetable lists direct flights." : "，表定有直飛班次。") : "."}
              </>
            )}
          </p>
        )}
      </section>

      <p className="text-sm font-light leading-relaxed mb-4">
        <Link href={toolPath(locale, `/tools/direct-flights-japan/${(r.inbound ? r.to : r.from).code.toLowerCase()}`)} className={link}>
          {en ? `All direct flights from ${(r.inbound ? r.to : r.from).snEn} to Japan →` : `${(r.inbound ? r.to : r.from).sn}直飛日本有哪些？全部城市與航空公司 →`}
        </Link>
      </p>
      {jp.code === "CTS" && (
        <p className="text-sm font-light leading-relaxed mb-4">
          <Link href={toolPath(locale, "/tools/sapporo-weather/2")} className={link}>
            {en ? "Sapporo in February: weather and what to wear →" : "北海道・札幌 2 月天氣與穿著（雪祭季）→"}
          </Link>
        </p>
      )}
      <p className="text-sm font-light text-(--muted) leading-relaxed mb-10">
        {en ? "Reverse direction: " : "反方向："}
        <Link href={href(reverse.slug)} className={link}>
          {en ? `${r.to.labelEn} to ${r.from.labelEn}` : `${r.to.label}飛${r.from.label}`}
        </Link>
        {en ? ". Want another route? Use " : "。想查別的航線？用"}{" "}
        {/* 不帶 ?from=&to=：帶參數的網址 canonical 指回計算機，Google 會把每條航線各算一個「替代頁面」（2026-12-03 Search Console 通知，182 個） */}
        <Link href={toolPath(locale, "/tools/airport-distance") as Route} className={link}>
          {en ? "Airport Distance" : "機場距離計算"}
        </Link>
        {en ? " with any two 3-letter airport codes (about 3,200 worldwide)." : "，輸入任兩個三碼機場代碼（全球約 3,200 個）。"}
      </p>

      <section className="mb-10">
        <h2 className="mb-3 text-[11px] text-(--muted) font-mono tracking-[0.2em] uppercase">
          {en ? `From ${r.from.labelEn} to ${sideLabelEn}` : `從${r.from.label}飛${sideLabel}`}
        </h2>
        <ul className="flex flex-wrap gap-x-6 gap-y-1">
          {sameOrigin.map((x) => (
            <li key={x.slug}>
              <Link href={href(x.slug)} className="inline-flex min-h-11 items-center text-sm font-light text-(--text) hover:text-(--accent) transition-colors">
                {lab(x.to)} <span className="text-(--muted) font-mono text-xs">{nf.format(roundDist(x.km))} km</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="mb-3 text-[11px] text-(--muted) font-mono tracking-[0.2em] uppercase">
          {en ? `To ${r.to.labelEn} from ${r.inbound ? "other Japanese airports" : "other Taiwan airports"}` : r.inbound ? `從日本其他機場飛${r.to.label}` : `從台灣其他機場飛${r.to.label}`}
        </h2>
        <ul className="flex flex-wrap gap-x-6 gap-y-1">
          {sameDest.map((x) => (
            <li key={x.slug}>
              <Link href={href(x.slug)} className="inline-flex min-h-11 items-center text-sm font-light text-(--text) hover:text-(--accent) transition-colors">
                {lab(x.from)} <span className="text-(--muted) font-mono text-xs">{nf.format(roundDist(x.km))} km</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="mb-10">
        <h2 className="mb-3 text-[11px] text-(--muted) font-mono tracking-[0.2em] uppercase">{en ? "Names and codes" : "別名與代碼 · Names & codes"}</h2>
        <div className="space-y-2 text-sm font-light text-(--muted) leading-relaxed">
          <p>
            {en
              ? `Code: ${code} (also written ${r.from.code} ${r.to.code} or ${r.from.code}${r.to.code}). ${r.from.nameEn} is ${r.from.code}; ${r.to.nameEn} is ${r.to.code}.`
              : `代碼：${code}（也寫成 ${r.from.code} ${r.to.code}、${r.from.code}${r.to.code}）。${r.from.name}是 ${r.from.code}，${r.to.name}是 ${r.to.code}。常見叫法：${akaOf(r.from)}＝${r.from.name}；${akaOf(r.to)}＝${r.to.name}。`}
          </p>
          {blurbs.map((t) => (
            <p key={t}>{t}</p>
          ))}
          {(sibOrigin || sibDest) && (
            <p>
              {en ? "Same city, other airport: " : "同城市的另一個機場："}
              {sibOrigin && (
                <Link href={href(sibOrigin.slug)} className={link}>
                  {en ? `${sibOrigin.from.labelEn} to ${sibOrigin.to.labelEn}` : `${sibOrigin.from.label}飛${sibOrigin.to.label}`}
                </Link>
              )}
              {sibOrigin && sibDest && (en ? ", " : "、")}
              {sibDest && (
                <Link href={href(sibDest.slug)} className={link}>
                  {en ? `${sibDest.from.labelEn} to ${sibDest.to.labelEn}` : `${sibDest.from.label}飛${sibDest.to.label}`}
                </Link>
              )}
              {en ? "." : "。"}
            </p>
          )}
        </div>
      </section>

      <section className="mb-4">
        <h2 className="mb-3 text-[11px] text-(--muted) font-mono tracking-[0.2em] uppercase">{en ? "Related tools" : "相關工具 · Related"}</h2>
        <ul className="flex flex-wrap gap-x-6 gap-y-1">
          {jp.code === "FUK" && (
            <li>
              <Link href={toolPath(locale, "/tools/taiwan-fukuoka")} className="inline-flex min-h-11 items-center text-sm font-light text-(--text) hover:text-(--accent) transition-colors">
                {en ? "Taiwan ⇄ Fukuoka direct flights" : "台灣 ⇄ 福岡直飛班機"}
              </Link>
            </li>
          )}
          {wx && !en && (
            <li>
              <Link href={wx as Route} className="inline-flex min-h-11 items-center text-sm font-light text-(--text) hover:text-(--accent) transition-colors">
                {wxName}天氣與穿著
              </Link>
            </li>
          )}
          <li>
            <Link href={toolPath(locale, "/tools/jpy")} className="inline-flex min-h-11 items-center text-sm font-light text-(--text) hover:text-(--accent) transition-colors">
              {en ? "JPY exchange rate" : "日幣匯率"}
            </Link>
          </li>
        </ul>
      </section>

      <ToolFaq href="" locale={locale} items={en ? r.en.faq : r.faq} />

      <ToolNote locale={locale}>
        {en ? (
          <>
            <p>
              {withCodeEn(r.from)} to {withCodeEn(r.to)}: distance is the great-circle distance between the two airports&apos; coordinates (the shortest path over the Earth&apos;s surface, spherical approximation), with coordinates from OurAirports (public-domain open data).
              Flight time is a rough estimate at 800 km/h plus 30 minutes for takeoff and landing; real flights differ quite a bit with wind, routing and aircraft (flying east is usually faster).
            </p>
            <p>Distance, time and time difference are computed; airlines and flight numbers are listed only where a source exists (stated in the &quot;Direct flights&quot; section), and routes without data list none rather than guessing from memory.</p>
          </>
        ) : (
          <>
            <p>
              {withCode(r.from)}到{withCode(r.to)}：距離是兩個機場座標之間的大圓距離（地球表面最短的路線，球面近似），座標來自 OurAirports（公共領域的開放資料）。
              飛行時間用 800 km/h 加 30 分鐘起降粗估，實際會因為風向、航路、機型差不少（往東飛通常比較快）。
            </p>
            <p>距離、時間、時差由程式計算；航空公司與班號只放查得到出處的（出處寫在「直飛航空與班號」那一段），沒有資料的航線不列，不靠記憶補。</p>
          </>
        )}
      </ToolNote>
      </AnswerLayout>
    </PageShell>
  );
}
