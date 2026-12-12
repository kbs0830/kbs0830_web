import PageShell from "@/shared/layout/PageShell";
import Phrase from "@/shared/ui/Phrase";
import Tabs from "@/shared/ui/Tabs";
import { RelatedPostsForTool } from "@/features/blog/components/RelatedLinks";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import MethodNote from "@/shared/transport/MethodNote";
import TransportHeader from "@/shared/transport/TransportHeader";
import OvertakingTool from "@/features/thsr/components/OvertakingTool";
import TrainNumberTool from "@/features/thsr/components/TrainNumberTool";
import TrainNumberRules from "@/features/thsr/components/TrainNumberRules";
import CrossingTool from "@/features/thsr/components/CrossingTool";
import SeatsTool from "@/features/thsr/components/SeatsTool";
import type { Locale } from "@/shared/i18n/config";
import { toolPath, toolUiEn } from "@/shared/registry/tool-en";
import { EFFECTIVE, PRINTED, SOURCE, ymdEn, ymdZh } from "@/features/thsr/lib/timetable";
import WidgetBoundary from "@/shared/ui/WidgetBoundary";

// 高鐵小工具合在一頁（2026-12-02，使用者：「能合併的盡量合併」）：待避、車次解讀、交會查詢、剩餘座位四個分頁，網址 #overtaking／#numbers／#crossing 可直接開某一頁。
// 資料：scripts/build-thsr-timetable.mjs（TDX 一般時刻表）→ features/thsr/data/timetable.json；剩餘座位是 /api/thsr/seats（TDX 即時）；算法在 features/thsr/lib/*.ts（有單元測試）。中英共用，路由檔只剩 metadata。
const link = "underline underline-offset-2 hover:text-(--accent)";

export default function ThsrView({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  const href = "/tools/thsr";
  const src = (
    <a href={SOURCE.url} target="_blank" rel="noopener noreferrer" className={link}>
      {en ? "MOTC TDX (Transport Data eXchange), THSR general timetable" : "交通部 TDX 高鐵一般時刻表"}
    </a>
  );
  return (
    <PageShell locale={locale} backHref={toolPath(locale, "/tools")} backLabel={en ? toolUiEn.backToTools : "返回小工具"}>
      <TransportHeader
        locale={locale}
        current="thsr"
        eyebrow="Tools · THSR"
        title={en ? <>Taiwan High Speed Rail: seats, overtaking, crossings</> : <Phrase>高鐵：剩餘座位、待避、交會</Phrase>}
        intro={
          en
            ? "Which trains still have seats, where a slow train waits for a faster one, which trains you cross on the way, and what a train number tells you."
            : "哪班還有座位、慢車在哪一站等快車、你搭的這班沿途會遇到哪些車，以及車次編號的規律。"
        }
        stamp={
          en ? (
            <>
              Timetable <b className="font-medium text-(--text)">effective {ymdEn(EFFECTIVE)}</b> · seats refreshed every 3 minutes · source: {src}
            </>
          ) : (
            <>
              時刻表 <b className="font-medium text-(--text)">{ymdZh(EFFECTIVE)} 起適用</b>・剩餘座位每 3 分鐘更新・來源：{src}
            </>
          )
        }
      />
      <ToolJsonLd href={href} locale={locale} />
      <Tabs
        label={en ? "THSR tools" : "高鐵小工具"}
        syncHash
        panelClassName="[&:not([hidden])]:min-h-[480px]"
        items={[
          { key: "overtaking", label: en ? "Overtaking" : "待避", labelEn: "Overtaking", panel: <OvertakingTool locale={locale} /> },
          { key: "seats", label: en ? "Seats" : "剩餘座位", labelEn: "Seats", panel: <WidgetBoundary><SeatsTool locale={locale} /></WidgetBoundary> },
          { key: "crossing", label: en ? "Crossings" : "交會查詢", labelEn: "Crossings", panel: <CrossingTool locale={locale} /> },
          {
            key: "numbers",
            label: en ? "Train numbers" : "車次編號",
            labelEn: "Train numbers",
            panel: (
              <>
                <TrainNumberTool locale={locale} />
                {/* 規律長文收起來（頁長目標），標題直接寫最重要的那條 */}
                <details className="group mt-12 border-y border-(--border)">
                  <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 py-3 text-sm text-(--text) [&::-webkit-details-marker]:hidden">
                    <span>
                      {en ? "Numbering patterns" : "車次編號的規律"}
                      <span className="ml-2 text-xs font-light text-(--muted)">{en ? "odd = southbound, even = northbound…" : "單數南下、雙數北上…"}</span>
                    </span>
                    <span aria-hidden className="font-mono text-(--muted) transition-transform duration-300 ease-(--ease-ma) group-open:rotate-45">+</span>
                  </summary>
                  <div className="pb-6">
                    <TrainNumberRules locale={locale} />
                  </div>
                </details>
              </>
            ),
          },
        ]}
      />
      <ToolFaq href={href} locale={locale} />
      <ToolNote locale={locale} related={<RelatedPostsForTool href="/tools/thsr" inFold locale={locale} />}>
        <MethodNote summary={en ? `How it is worked out · data effective ${ymdEn(EFFECTIVE)}` : `怎麼算的・資料出處（${ymdZh(EFFECTIVE)} 起適用）`}>
        {en ? (
          <>
            <p>
              Timetable data date: effective {ymdEn(EFFECTIVE)} (data updated {ymdEn(PRINTED)}), from the {src}. Seat availability comes from TDX&apos;s live seat-status endpoint and is cached for 3 minutes. Everything is worked out from scheduled times, with no live positions, so delays make it inaccurate; for reference only.
            </p>
            <p>
              <b className="font-medium">Overtaking:</b> a train is passed when, at two consecutive stations where both have a time, it leaves the first one earlier than the other train but is later at the second. The timetable gives departure times (arrival at the terminus), so waiting minutes are estimates, shown as extra time over the fastest train on the same leg. Stations a train skips have no time and are not compared, so real overtaking may be more than shown.
            </p>
            <p>
              <b className="font-medium">Crossings:</b> I could not get the official station mileage (the data.gov.tw file from the Railway Bureau is blocked from automated download), so distance is estimated by the fastest running time between neighbouring stations, and positions between stops are interpolated from departure times. Times are therefore approximate; stop times are not modelled. Extra holiday trains announced separately are not included.
            </p>
            <p>
              <b className="font-medium">Train numbers:</b> I found no published full numbering rule, so each pattern is something checked train by train against this timetable and re-checked when it is updated. A number not in the timetable can only be read by odd or even.
            </p>
          </>
        ) : (
          <>
            <p>
              時刻表資料日期：{ymdZh(EFFECTIVE)} 起適用（資料更新日 {ymdZh(PRINTED)}），來源是{src}（運輸資料流通服務平臺）。剩餘座位來自 TDX 即時座位狀態端點，伺服器快取 3 分鐘。其餘全部依表定時刻推算，沒有即時位置，誤點時會不準，僅供參考。
            </p>
            <p>
              <b className="font-medium">待避：</b>兩班同方向的車，在它們都有時刻的相鄰兩站，如果某班在前一站比另一班早出發、到下一站卻比它晚，就算被超過。時刻表只有出發時間（終點站是抵達時間），所以停等分鐘是推算值，寫成「比同區間最快的班次多花幾分」；一班車不停的站沒有時刻，不納入比較，實際待避可能比表上多。
            </p>
            <p>
              <b className="font-medium">交會：</b>沒有取得官方各站里程（交通部鐵道局放在政府資料開放平臺的「高鐵沿線里程座標」檔案，自動下載會被網站擋掉），所以距離用「相鄰兩站之間最短行駛分鐘」估算，兩個停靠站之間用出發時間線性插值，求兩班車位置相等的時間點。時間因此是「約」，停站時間沒有建模。連假另外公告的加開班次不在資料裡。
            </p>
            <p>
              <b className="font-medium">車次編號：</b>高鐵沒有公開完整的編號規則（查過官網與新聞），所以這裡每一條規律都是我對照這份時刻表逐班驗證過的，時刻表更新後會重新驗證。時刻表裡沒有的車次，只能看奇偶判斷方向。
            </p>
          </>
        )}
        </MethodNote>
      </ToolNote>
    </PageShell>
  );
}
