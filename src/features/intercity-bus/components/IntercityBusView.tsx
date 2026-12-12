import PageShell from "@/shared/layout/PageShell";
import Phrase from "@/shared/ui/Phrase";
import { RelatedPostsForTool } from "@/features/blog/components/RelatedLinks";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import DatasetJsonLd from "@/features/tool-catalog/components/DatasetJsonLd";
import BusTool from "@/features/intercity-bus/components/BusTool";
import MethodNote from "@/shared/transport/MethodNote";
import TransportHeader from "@/shared/transport/TransportHeader";
import { CITIES, DATA_FILE, DATA_UPDATED, HUB_FAQ, LICENSE, SOURCE, explorerData } from "@/features/intercity-bus/lib/intercity-bus";
import { railTable } from "@/features/intercity-bus/lib/intercity-bus-rail";
import { toolPath, toolUiEn } from "@/shared/registry/tool-en";
import type { Locale } from "@/shared/i18n/config";

// 國道客運（2026-12-02；12/03 改成交通共用版型 parts/18.md §10）：選兩個城市就列出直達的路線，先給一句結論，再用長條圖比各家的票價、時間、班次（有高鐵就一起比時間），點一家看細節。
// 範圍＝六都＋桃園機場。資料與規則在 features/intercity-bus/lib/intercity-bus.ts，結論句在 intercity-bus-answers.ts，互動在 features/intercity-bus/components/BusTool.tsx。
const linkCls = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";
const BASE = "/tools/intercity-bus";

export function IntercityBusView({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  const src = (
    <a href={SOURCE.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-(--accent)">
      {en ? "MOTC TDX highway bus data" : "交通部 TDX 公路客運資料"}
    </a>
  );
  return (
    <PageShell locale={locale} backHref={toolPath(locale, "/tools")} backLabel={en ? toolUiEn.backToTools : "返回小工具"}>
      <TransportHeader
        locale={locale}
        current="bus"
        eyebrow="Tools · Intercity Bus"
        title={en ? <>Highway buses between big cities: routes, times, fares</> : <Phrase>國道客運：路線、時間、票價</Phrase>}
        intro={
          en
            ? "Pick two cities (Taipei, New Taipei, Taoyuan, Taoyuan Airport, Taichung, Tainan, Kaohsiung) to see the cheapest and fastest scheduled direct bus, how operators compare, and every route."
            : "選兩個城市（台北、新北、桃園、桃園機場、台中、台南、高雄），看最便宜、最快的直達客運、各家怎麼比，以及每一條路線。"
        }
        stamp={
          en ? (
            <>
              Timetable <b className="font-medium text-(--text)">dated {DATA_UPDATED}</b> · scheduled, not live · source: {src}
            </>
          ) : (
            <>
              資料日期 <b className="font-medium text-(--text)">{DATA_UPDATED}</b>・表定時間，非即時・來源：{src}
            </>
          )
        }
      />
      <ToolJsonLd href={BASE} locale={locale} />
      <DatasetJsonLd tool="intercity-bus" locale={locale} />
      <BusTool data={explorerData(en)} rail={railTable(en, CITIES.map((c) => c.code))} en={en} />
      <ToolFaq
        href={BASE}
        locale={locale}
        items={HUB_FAQ.map((f) => ({ q: en ? (f.qEn ?? f.q) : f.q, a: en ? (f.aEn ?? f.a) : f.a, source: f.source && { ...f.source, label: en ? (f.source.labelEn ?? f.source.label) : f.source.label } }))}
      />
      <ToolNote locale={en ? "en" : "zh-Hant"} related={<RelatedPostsForTool href="/tools/intercity-bus" inFold locale={en ? "en" : "zh-Hant"} />}>
        <MethodNote summary={en ? `How it is worked out · data dated ${DATA_UPDATED}` : `怎麼算的・資料出處（${DATA_UPDATED}）`}>
          <p>
            {en ? `Data dated ${DATA_UPDATED}. ` : `資料日期：${DATA_UPDATED}。`}
            {en
              ? "Scheduled departures and filed fares only, not live arrivals: holiday extra runs, suspensions, traffic and fare changes are not included. Weekday means a Wednesday timetable and Sunday a Sunday timetable. A route is counted from the first stop in the departure city to the first stop in the arrival city. Highway coaches only: routes tagged as using a national freeway, routes of 150 km or more, and segments of 25 km or more at a freeway-like average speed. Taipei and New Taipei are one metro area and are not treated as a pair. Fares appear only where the data has a price for exactly that pair of stops. The THSR time in the comparison is the fastest scheduled train between the two cities' main stations (Taipei, Banqiao, Taoyuan, Taichung, Tainan, Zuoying) from the THSR timetable; there are no THSR fares in this tool, so fares are not compared."
              : "只有表定班次與申報票價，不是即時資料：連假加班車、臨時停駛、塞車、票價調整都不在裡面。平日用週三的時刻表、假日用週日的。每條路線從出發城市的第一個站算到抵達城市的第一個站。只收國道客運：路線標示走國道、全程 150 公里以上、或這一段 25 公里以上且平均時速接近國道。台北與新北同一個生活圈，不當成城市對。票價只在資料裡剛好有那兩站的價格時才列。比較圖裡的高鐵時間，是高鐵時刻表上兩個城市主要車站（台北、板橋、桃園、台中、台南、左營）之間最快的一班；這個工具沒有高鐵票價，所以不比票價。"}
          </p>
        </MethodNote>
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
