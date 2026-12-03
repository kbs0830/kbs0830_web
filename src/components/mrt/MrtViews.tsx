import { Suspense } from "react";
import PageShell from "@/components/layout/PageShell";
import Phrase from "@/components/ui/Phrase";
import ToolNote from "@/components/tools/ToolNote";
import ToolFaq from "@/components/tools/ToolFaq";
import ToolJsonLd from "@/components/tools/ToolJsonLd";
import CodeLookup from "@/components/mrt/CodeLookup";
import PlatformGuide from "@/components/mrt/PlatformGuide";
import CrossPlatformTool from "@/components/mrt/CrossPlatformTool";
import Tabs from "@/components/ui/Tabs";
import { ALL_STATIONS } from "@/lib/mrt/data";
import { SRC } from "@/lib/mrt/sources";
import type { Locale } from "@/lib/i18n/config";
import { toolPath, toolUiEn } from "@/lib/tools/tool-en";

// 捷運小工具的頁面本體（中英共用）：一個頁面三個分頁（站號、月台、平行轉乘），網址 #codes／#platforms／#cross 直接開某一頁。路由檔只剩 metadata。2026-12-02（使用者：「小工具可以合併的盡量合併」）
const h2 = "mt-10 mb-3 text-[11px] text-(--muted) font-mono tracking-[0.2em] uppercase";
const ul = "space-y-2 text-sm text-(--text) font-light leading-relaxed list-disc pl-5";
const link = "underline underline-offset-2 hover:text-(--accent)";
// block：獨立成一行的連結（資料來源清單）加上下 padding，點擊範圍 ≥ 24px（axe target-size）；句子裡的連結不用
const A = ({ href, children, block }: { href: string; children: React.ReactNode; block?: boolean }) => (
  <a href={href} target="_blank" rel="noopener noreferrer" className={block ? `${link} inline-block py-2` : link}>
    {children}
  </a>
);
// CodeLookup 要等 useSearchParams 才出來；佔位高度＝預設 BL12 載入後的實測高度（390 寬 1105px、桌機 780px），不然後面的標題會被推下去（CLS 0.025）
const fallback = <div className="min-h-[1105px] min-[700px]:min-h-[780px]" aria-hidden="true" />;

function Sources({ en, ids }: { en: boolean; ids: (keyof typeof SRC)[] }) {
  return (
    <ul className="list-disc pl-5 space-y-1">
      {ids.map((id) => (
        <li key={id}>
          <A href={SRC[id].url} block>{en ? SRC[id].labelEn : SRC[id].label}</A>
        </li>
      ))}
    </ul>
  );
}

export function MrtView({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  const href = "/tools/mrt";
  const codesPanel = (
<>
      <Suspense fallback={fallback}>
        <CodeLookup locale={locale} />
      </Suspense>

      {en ? (
        <>
          <h2 className={h2}>Taipei Metro codes · Rules</h2>
          <ul className={ul}>
            <li>A code is the line letters plus two digits: BR (Wenhu), R (Tamsui–Xinyi), G (Songshan–Xindian), O (Zhonghe–Xinlu), BL (Bannan). The letters come from the initial of the line colour in English and the digits run south to north and west to east, so G01 is Xindian and BL01 is Dingpu (<A href={SRC.trtcCodeRule.url}>City Gvm, relaying Taipei Metro</A>, in Chinese).</li>
            <li>Taipei Metro also numbers the lines 1 to 5 in the order they opened: brown, red, green, orange, blue (<A href={SRC.trtcLineNumber.url}>Newtalk, 2014</A>, in Chinese). The two short branches are not numbered separately.</li>
            <li>An interchange has one code per line, for example Taipei Main Station is BL12 and R10. In the station list the branches use an A suffix (R22A, G03A) or numbers from O50.</li>
          </ul>
          <h2 className={h2}>Kaohsiung codes · Rules</h2>
          <ul className={ul}>
            <li>The Red Line uses R, the Orange Line O and the Circular Light Rail C. Kaohsiung does not pad the number with a zero: it is R3, not R03 (<A href={SRC.krtcStations.url}>official station list</A>). That is why R10 is Taipei Main Station on the Red Line in Taipei and Formosa Boulevard in Kaohsiung: the same code can exist in both cities.</li>
            <li>The official list is not continuous: the Red Line starts at R3 and there is no O3. R4A, R22A and C21A are stations added between two numbers, and Gangshan Station (RK1) and Daliao (OT1) carry their own letter prefixes.</li>
            <li>Formosa Boulevard has two codes, R10 and O5, because the Red and Orange lines cross there.</li>
          </ul>
        </>
      ) : (
        <>
          <h2 className={h2}>臺北捷運的站號 · Rules</h2>
          <ul className={ul}>
            <li>站號＝路線字母＋兩位數字：BR 文湖線、R 淡水信義線、G 松山新店線、O 中和新蘆線、BL 板南線。字母取自路線代表色的英文首字母，數字由南往北、由西向東編，所以 G01 是新店、BL01 是頂埔（<A href={SRC.trtcCodeRule.url}>城市學轉述北捷臉書說明</A>）。</li>
            <li>北捷另外用 1～5 替路線編號，依通車順序是棕、紅、綠、橘、藍；兩條單站支線（新北投、小碧潭）不另編（<A href={SRC.trtcLineNumber.url}>Newtalk，2014 年北捷公布</A>）。</li>
            <li>轉乘站一條線一個站號，例如台北車站是 BL12 和 R10。從站號表看得到：支線站用字尾 A（R22A、G03A），或從 O50 起編（蘆洲支線）。</li>
          </ul>
          <h2 className={h2}>高雄捷運的站號 · Rules</h2>
          <ul className={ul}>
            <li>紅線 R、橘線 O、環狀輕軌 C，數字<b className="font-medium">不補零</b>：是 R3 不是 R03（<A href={SRC.krtcStations.url}>高捷官網站號表</A>）。所以 R10 在台北是台北車站、在高雄是美麗島，兩個城市都有同一個站號。</li>
            <li>官網站號表不是連續的：紅線從 R3 起、橘線沒有 O3；R4A（草衙）、R22A（橋頭糖廠）、C21A（內惟藝術中心）是插在兩個號碼之間的站；岡山車站 RK1、大寮 OT1 用自己的字母開頭。官網沒有解釋原因，這裡不猜。</li>
            <li>美麗島有兩個站號 R10 和 O5，因為紅線與橘線在這裡交會。</li>
          </ul>
        </>
      )}

</>
  );
  const platformsPanel = (
<>
      <PlatformGuide locale={locale} />

      <h2 className={h2}>{en ? "Island or side · Terms" : "島式、側式是什麼 · Terms"}</h2>
      <ul className={ul}>
        {en ? (
          <>
            <li>Island platform: one platform between the two tracks, so trains going both ways stop on either side of it. Side platforms: two platforms, one outside each track, so you must pick the right side.</li>
            <li>The stacked island platforms at Guting, Chiang Kai-Shek Memorial Hall, Dongmen and Ximen put one island on each of two levels, with a different line on each side of the island.</li>
          </>
        ) : (
          <>
            <li>島式月台：一座月台夾在兩條軌道中間，兩個方向的列車停在月台兩側。側式月台：兩座月台各在軌道外側，上車前要先確定站對邊。</li>
            <li>古亭、中正紀念堂、東門、西門是「島式疊式」：上下兩層各一座島式月台，同一座月台的兩側停不同路線——這就是同月台轉乘。</li>
          </>
        )}
      </ul>

</>
  );
  const crossPanel = (
<>
      <CrossPlatformTool locale={locale} />

      <h2 className={h2}>{en ? "Why these four · Notes" : "為什麼是這 4 站 · Notes"}</h2>
      <ul className={ul}>
        {en ? (
          <>
            <li>Taipei Metro built four same-platform interchanges: Chiang Kai-Shek Memorial Hall, Guting, Dongmen and Ximen. At all four the upper platform serves the up direction and the lower platform the down direction (<A href={SRC.crossPlatform.url}>Wikipedia, in Chinese</A>).</li>
            <li>At Guting, Chiang Kai-Shek Memorial Hall and Ximen, the two sides of one platform run in the same direction. Dongmen is the exception: the two sides of a level run different ways, so only some pairs are across the platform, and the rest need a change of level.</li>
            <li>The same article says Beitou (R22) also has a cross-platform transfer, only for southbound Tamsui–Xinyi Line trains. Follow the announcements and signs there.</li>
            <li>Any other interchange in Taipei, and Formosa Boulevard in Kaohsiung, means changing platforms.</li>
          </>
        ) : (
          <>
            <li>北捷共蓋了 4 座同月台平行轉乘站：中正紀念堂、古亭、東門、西門。這 4 站上層月台是上行方向、下層月台是下行方向（<A href={SRC.crossPlatform.url}>維基百科「跨月台轉車站」</A>）。</li>
            <li>古亭、中正紀念堂、西門：同一座月台兩側是相同行車方向。<b className="font-medium">東門是例外</b>：同一層兩側方向不同，所以只有部分組合走到對面，其餘要上下樓。</li>
            <li>同一篇條目也提到北投站（R22）有跨月台轉車，只限淡水信義線南行。實際以站內廣播與指標為準。</li>
            <li>台北其他轉乘站、高雄美麗島都要換月台。</li>
          </>
        )}
      </ul>

</>
  );
  return (
    <PageShell
      locale={locale}
      narrow
      backHref={toolPath(locale, "/tools")}
      backLabel={en ? toolUiEn.backToTools : "返回小工具"}
      eyebrow="Tools · Metro"
      title={en ? "Taipei and Kaohsiung metro: station codes, platforms, same-platform transfers" : <Phrase>捷運小工具：站號、月台、平行轉乘</Phrase>}
      intro={en ? "Look up a station code such as BL12 or R10, see island or side platforms station by station, and find where you can change lines across the same platform. Every fact comes with a source." : "查 BL12、R10 這樣的站號是哪一站，看每站是島式還是側式月台，還有哪些站可以同月台換線。台北、高雄都有，每項資料附出處。"}
    >
      <ToolJsonLd href={href} locale={locale} />
      <Tabs
        label={en ? "Metro tools" : "捷運工具"}
        items={[
          { key: "codes", label: en ? "Station codes" : "站號查詢", labelEn: en ? "Station codes" : "Codes", panel: codesPanel },
          { key: "platforms", label: en ? "Platforms" : "月台介紹", labelEn: "Platforms", panel: platformsPanel },
          { key: "cross", label: en ? "Same-platform transfers" : "平行轉乘", labelEn: en ? "Same-platform transfers" : "Transfers", panel: crossPanel },
        ]}
      />
      <ToolFaq href={href} locale={locale} />
      <ToolNote href={href} locale={locale}>
        <p>{en ? "Sources:" : "資料來源："}</p>
        <Sources en={en} ids={["krtcStations", "klrtStations", "trtcList", "trtcCodeRule", "trtcLineNumber", "crossPlatform", "colors"]} />
        <p>
          {en
            ? `${ALL_STATIONS.length} stations in the tables (Taipei Metro, Kaohsiung MRT, Kaohsiung Circular LRT). Taipei codes and names were organised on 2026-12-02 from the Wikipedia list; Kaohsiung data was read from the official station pages the same day. Taipei platform types and directions come from the Wikipedia article of each station (which cite the Department of Rapid Transit Systems); the operator's own Taipei pages do not state them in a form we could read, so Taipei Main Station is left as “follow the signs”, and non-interchange stations are not listed. Colour squares use the line colour codes from Wikipedia's template and appear only as small squares. The New Taipei Metro lines (Circular, Danhai LRT, Ankeng LRT), Taoyuan and Taichung are not included. Platform layouts change with works: the signs in the station win.`
            : `表裡共 ${ALL_STATIONS.length} 站（臺北捷運、高雄捷運、高雄環狀輕軌）。北捷站號與站名 2026-12-02 從維基百科列表整理，高捷資料同日從官網逐站頁讀取。北捷的月台型式與方向取自維基百科各站條目（條目引註臺北市政府捷運工程局），北捷官網沒有我們讀得到的月台欄位，所以台北車站寫「請看站內指標」、非轉乘站不列。色塊的路線色碼來自維基百科模板，只當小色塊用。不含新北捷運（環狀線、淡海輕軌、安坑輕軌）與桃園、台中。施工會改變月台配置，以站內標示為準。`}
        </p>
      </ToolNote>
    </PageShell>
  );
}
