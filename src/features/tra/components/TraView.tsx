import PageShell from "@/shared/layout/PageShell";
import Phrase from "@/shared/ui/Phrase";
import Tabs from "@/shared/ui/Tabs";
import DatasetJsonLd from "@/features/tool-catalog/components/DatasetJsonLd";
import { RelatedPostsForTool } from "@/features/blog/components/RelatedLinks";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import TransportHeader from "@/shared/transport/TransportHeader";
import { Suspense } from "react";
import { CodesPanel, CrossingPanel, NumbersPanel } from "@/features/tra/components/LazyPanels";
import LegacyHash from "@/features/tra/components/LegacyHash";
import LiveFirst from "@/features/tra/components/LiveFirst";
import LiveTool from "@/features/tra/components/LiveTool";
import TraNotes from "@/features/tra/components/TraNotes";
import type { Locale } from "@/shared/i18n/config";
import { toolPath, toolUiEn } from "@/shared/registry/tool-en";

// 台鐵小工具（2026-12-02 合併車次解讀、注音略號、車種辨識、交會、即時誤點；12-03 改「台灣交通共用版型」parts/18.md §10）。
// 4 個分頁，預設「即時誤點」（最多人要、不用輸入就有答案）：即時誤點、交會、車次與車種（車次解讀＋車種辨識併成一個）、注音略號。
// 網址 #live／#crossing／#numbers／#codes 直接開那一頁；舊的 #trains 由 LegacyHash 轉到 #numbers/type。中英共用，路由檔只剩 metadata。
// 資料與出處在 features/tra/lib/；班表來自政府資料開放平臺、即時誤點來自 TDX（兩個都只有伺服器去抓，瀏覽器不連）。
const link = "underline underline-offset-2 hover:text-(--accent)";

export default function TraView({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  const href = "/tools/tra";
  return (
    <PageShell locale={locale} backHref={toolPath(locale, "/tools")} backLabel={en ? toolUiEn.backToTools : "返回小工具"}>
      <TransportHeader
        locale={locale}
        current="tra"
        eyebrow="Tools · TRA"
        title={en ? <>Taiwan Railway: live delays, crossings, train numbers</> : <Phrase>台鐵：即時誤點、交會、車次</Phrase>}
        intro={
          en
            ? "Check which Taiwan Railway (TRA) trains are delayed right now, track your train's location and delay, or see the next trains at any station with expected times. You can also see which trains yours meets along the way, and decode train numbers, types and station codes."
            : "你搭的這班現在誤點幾分、在哪一站，沿途會跟哪些列車交會，以及車次、車種和站名旁的注音是什麼意思。"
        }
        stamp={
          en ? (
            <>
              Timetable <b className="font-medium text-(--text)">updated daily</b> from{" "}
              <a href="https://data.gov.tw/dataset/6138" target="_blank" rel="noopener noreferrer" className={link}>
                data.gov.tw
              </a>{" "}
              · live delays refreshed every 3 minutes · source:{" "}
              <a href="https://tdx.transportdata.tw/" target="_blank" rel="noopener noreferrer" className={link}>
                MOTC TDX
              </a>
            </>
          ) : (
            <>
              班表<b className="font-medium text-(--text)">每日更新</b>（
              <a href="https://data.gov.tw/dataset/6138" target="_blank" rel="noopener noreferrer" className={link}>
                政府資料開放平臺
              </a>
              ）・即時誤點每 3 分鐘更新・來源：
              <a href="https://tdx.transportdata.tw/" target="_blank" rel="noopener noreferrer" className={link}>
                交通部 TDX
              </a>
            </>
          )
        }
      />
      <ToolJsonLd href={href} locale={locale} />
      <DatasetJsonLd tool="tra-timetable" locale={locale} />
      <LegacyHash />
      <Tabs
        label={en ? "Taiwan Railway tools" : "台鐵小工具"}
        syncHash
        panelClassName="[&:not([hidden])]:min-h-[480px]"
        items={[
          { key: "live", label: en ? "Live delays" : "即時誤點", labelEn: "Live delays", panel: (
              // 預設分頁的 LCP 是全線概況那句結論：伺服器先算好串流送出（LiveFirst），外殼裡先放沒有資料的版本（讀取中）
              <Suspense fallback={<LiveTool locale={locale} />}>
                <LiveFirst locale={locale} />
              </Suspense>
            ),
          },
          { key: "crossing", label: en ? "Crossings" : "交會", labelEn: "Crossings", panel: <CrossingPanel locale={locale} /> },
          { key: "numbers", label: en ? "Numbers & types" : "車次與車種", labelEn: "Numbers & types", panel: <NumbersPanel locale={locale} /> },
          { key: "codes", label: en ? "Codes" : "注音略號", labelEn: "Codes", panel: <CodesPanel locale={locale} /> },
        ]}
      />
      <ToolFaq href={href} locale={locale} />
      <ToolNote href={href} locale={locale} related={<RelatedPostsForTool href="/tools/tra" inFold locale={locale} />}>
        <TraNotes en={en} />
      </ToolNote>
    </PageShell>
  );
}
