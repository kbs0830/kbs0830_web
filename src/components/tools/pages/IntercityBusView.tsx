import PageShell from "@/components/layout/PageShell";
import ToolNote from "@/components/tools/ToolNote";
import ToolFaq from "@/components/tools/ToolFaq";
import ToolJsonLd from "@/components/tools/ToolJsonLd";
import DatasetJsonLd from "@/components/tools/DatasetJsonLd";
import BusExplorer from "@/components/tools/IntercityBusClient";
import { DATA_FILE, DATA_UPDATED, HUB_FAQ, LICENSE, SOURCE, explorerData } from "@/lib/tools/intercity-bus";
import { toolPath } from "@/lib/tools/tool-en";
import type { Locale } from "@/lib/i18n/config";

// 國道客運（2026-12-02）：一個頁面，選兩個城市就列出直達的路線（業者、路線號、起訖站、途經、班次、首末班、行車時間、票價），可排序。
// 範圍＝六都＋桃園機場。手機優先：第一屏是兩個選單加一張結果卡。資料與規則在 lib/tools/intercity-bus.ts，互動在 IntercityBusClient.tsx。
const linkCls = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";
const BASE = "/tools/intercity-bus";

export function IntercityBusView({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  return (
    <PageShell
      narrow
      locale={locale}
      backHref={toolPath(locale, "/tools")}
      backLabel={en ? "Tools" : "返回小工具"}
      eyebrow="Tools · Intercity Bus"
      title={en ? "Highway buses between Taiwan's big cities: routes, times and fares" : "國道客運：六都與桃園機場之間有哪些路線、幾班、多久、多少錢"}
      intro={
        en
          ? "Pick two cities (Taipei, New Taipei, Taoyuan, Taoyuan Airport, Taichung, Tainan, Kaohsiung) to see every scheduled direct route: operator, route number, start and end stops, stops in between, departures, first and last bus, travel time and filed fares. Government open data."
          : "選兩個城市（台北、新北、桃園、桃園機場、台中、台南、高雄），列出表定直達的所有路線：業者、路線號、起訖站、途經站、一天幾班、首末班、行車時間、票價。政府開放資料。"
      }
    >
      <ToolJsonLd href={BASE} locale={locale} />
      <DatasetJsonLd tool="intercity-bus" locale={locale} />
      <BusExplorer data={explorerData(en)} en={en} />
      <ToolFaq
        href={BASE}
        locale={locale}
        items={HUB_FAQ.map((f) => ({ q: en ? (f.qEn ?? f.q) : f.q, a: en ? (f.aEn ?? f.a) : f.a, source: f.source && { ...f.source, label: en ? (f.source.labelEn ?? f.source.label) : f.source.label } }))}
      />
      <ToolNote locale={en ? "en" : "zh-Hant"}>
        <p>
          {en ? `Data dated ${DATA_UPDATED}. ` : `資料日期：${DATA_UPDATED}。`}
          {en
            ? "Scheduled departures and filed fares only, not live arrivals: holiday extra runs, suspensions, traffic and fare changes are not included. Weekday means a Wednesday timetable and Sunday a Sunday timetable. A route is counted from the first stop in the departure city to the first stop in the arrival city. Highway coaches only: routes tagged as using a national freeway, routes of 150 km or more, and segments of 25 km or more at a freeway-like average speed. Taipei and New Taipei are one metro area and are not treated as a pair. Fares appear only where the data has a price for exactly that pair of stops."
            : "只有表定班次與申報票價，不是即時資料：連假加班車、臨時停駛、塞車、票價調整都不在裡面。平日用週三的時刻表、假日用週日的。每條路線從出發城市的第一個站算到抵達城市的第一個站。只收國道客運：路線標示走國道、全程 150 公里以上、或這一段 25 公里以上且平均時速接近國道。台北與新北同一個生活圈，不當成城市對。票價只在資料裡剛好有那兩站的價格時才列。"}
        </p>
        <p>
          {en ? "Source: " : "資料來源："}
          <a href={SOURCE.url} target="_blank" rel="noopener noreferrer" className={linkCls}>
            {en ? SOURCE.labelEn : SOURCE.label}
          </a>
          {en ? "; license: " : "；授權："}
          <a href={LICENSE.url} target="_blank" rel="noopener noreferrer" className={linkCls}>
            {en ? LICENSE.labelEn : LICENSE.label}
          </a>
          {en ? ". Organized by PINGWEI LI: " : "。整理：PINGWEI LI，"}
          <a href={DATA_FILE} className={linkCls}>
            {en ? "download the JSON" : "下載整理後的 JSON"}
          </a>
          {en ? "." : "。"}
        </p>
      </ToolNote>
    </PageShell>
  );
}
