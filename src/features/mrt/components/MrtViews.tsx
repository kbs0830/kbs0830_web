import PageShell from "@/shared/layout/PageShell";
import Phrase from "@/shared/ui/Phrase";
import { RelatedPostsForTool } from "@/features/blog/components/RelatedLinks";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import CodeLookup from "@/features/mrt/components/CodeLookup";
import PlatformGuide from "@/features/mrt/components/PlatformGuide";
import CrossPlatformTool from "@/features/mrt/components/CrossPlatformTool";
import Tabs from "@/shared/ui/Tabs";
import MethodNote from "@/shared/transport/MethodNote";
import TransportHeader from "@/shared/transport/TransportHeader";
import { ALL_STATIONS } from "@/features/mrt/lib/data";
import { SRC } from "@/features/mrt/lib/sources";
import type { Locale } from "@/shared/i18n/config";
import { toolPath, toolUiEn } from "@/shared/registry/tool-en";

// 捷運小工具的頁面本體（中英共用）：一個頁面三個分頁（站號、月台、平行轉乘），網址 #codes／#platforms／#cross 直接開某一頁。路由檔只剩 metadata。2026-12-02（使用者：「小工具可以合併的盡量合併」）
// 規則長文收進 <details>（頁長目標，parts/18.md §10.8）：摘要列寫最重要的那一條，展開才看全文；原生 details 沒有 JS，搜尋引擎照樣讀得到
function Fold({ title, hint, children }: { title: string; hint: string; children: React.ReactNode }) {
  return (
    <details className="group mt-8 border-y border-(--border)">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 py-3 text-sm text-(--text) [&::-webkit-details-marker]:hidden">
        <span>
          {title}
          <span className="ml-2 text-xs font-light text-(--muted)">{hint}</span>
        </span>
        <span aria-hidden className="font-mono text-(--muted) transition-transform duration-300 ease-(--ease-ma) group-open:rotate-45">+</span>
      </summary>
      <div className="pb-6">{children}</div>
    </details>
  );
}
const h3 = "mt-6 mb-3 text-xs text-(--muted) font-mono tracking-[0.2em] uppercase first:mt-0";
const ul = "space-y-2 text-sm text-(--text) font-light leading-relaxed list-disc pl-5";
const link = "underline underline-offset-2 hover:text-(--accent)";
// block：獨立成一行的連結（資料來源清單）加上下 padding，點擊範圍 ≥ 24px（axe target-size）；句子裡的連結不用
const A = ({ href, children, block }: { href: string; children: React.ReactNode; block?: boolean }) => (
  <a href={href} target="_blank" rel="noopener noreferrer" className={block ? `${link} inline-block py-2` : link}>
    {children}
  </a>
);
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
      <CodeLookup locale={locale} />

      <Fold title={en ? "How station codes are numbered" : "站號是怎麼編的"} hint={en ? "letters = line, digits = order along the line" : "字母是路線、數字是順序"}>
      {en ? (
        <>
          <h2 className={h3}>Taipei Metro codes · Rules</h2>
          <ul className={ul}>
            <li>A code is the line letters plus two digits: BR (Wenhu), R (Tamsui–Xinyi), G (Songshan–Xindian), O (Zhonghe–Xinlu), BL (Bannan). The letters come from the initial of the line colour in English and the digits run south to north and west to east, so G01 is Xindian and BL01 is Dingpu (<A href={SRC.trtcCodeRule.url}>City Gvm, relaying Taipei Metro</A>, in Chinese).</li>
            <li>Taipei Metro also numbers the lines 1 to 5 in the order they opened: brown, red, green, orange, blue (<A href={SRC.trtcLineNumber.url}>Newtalk, 2014</A>, in Chinese). The two short branches are not numbered separately.</li>
            <li>An interchange has one code per line, for example Taipei Main Station is BL12 and R10. In the station list the branches use an A suffix (R22A, G03A) or numbers from O50.</li>
          </ul>
          <h2 className={h3}>Kaohsiung codes · Rules</h2>
          <ul className={ul}>
            <li>The Red Line uses R, the Orange Line O and the Circular Light Rail C. Kaohsiung does not pad the number with a zero: it is R3, not R03 (<A href={SRC.krtcStations.url}>official station list</A>). That is why R10 is Taipei Main Station on the Red Line in Taipei and Formosa Boulevard in Kaohsiung: the same code can exist in both cities.</li>
            <li>The official list is not continuous: the Red Line starts at R3 and there is no O3. R4A, R22A and C21A are stations added between two numbers, and Gangshan Station (RK1) and Daliao (OT1) carry their own letter prefixes.</li>
            <li>Formosa Boulevard has two codes, R10 and O5, because the Red and Orange lines cross there.</li>
          </ul>
        </>
      ) : (
        <>
          <h2 className={h3}>臺北捷運的站號 · Rules</h2>
          <ul className={ul}>
            <li>站號＝路線字母＋兩位數字：BR 文湖線、R 淡水信義線、G 松山新店線、O 中和新蘆線、BL 板南線。字母取自路線代表色的英文首字母，數字由南往北、由西向東編，所以 G01 是新店、BL01 是頂埔（<A href={SRC.trtcCodeRule.url}>城市學轉述北捷臉書說明</A>）。</li>
            <li>北捷另外用 1～5 替路線編號，依通車順序是棕、紅、綠、橘、藍；兩條單站支線（新北投、小碧潭）不另編（<A href={SRC.trtcLineNumber.url}>Newtalk，2014 年北捷公布</A>）。</li>
            <li>轉乘站一條線一個站號，例如台北車站是 BL12 和 R10。從站號表看得到：支線站用字尾 A（R22A、G03A），或從 O50 起編（蘆洲支線）。</li>
          </ul>
          <h2 className={h3}>高雄捷運的站號 · Rules</h2>
          <ul className={ul}>
            <li>紅線 R、橘線 O、環狀輕軌 C，數字<b className="font-medium">不補零</b>：是 R3 不是 R03（<A href={SRC.krtcStations.url}>高捷官網站號表</A>）。所以 R10 在台北是台北車站、在高雄是美麗島，兩個城市都有同一個站號。</li>
            <li>官網站號表不是連續的：紅線從 R3 起、橘線沒有 O3；R4A（草衙）、R22A（橋頭糖廠）、C21A（內惟藝術中心）是插在兩個號碼之間的站；岡山車站 RK1、大寮 OT1 用自己的字母開頭。官網沒有解釋原因，這裡不猜。</li>
            <li>美麗島有兩個站號 R10 和 O5，因為紅線與橘線在這裡交會。</li>
          </ul>
        </>
      )}
      </Fold>
</>
  );
  const platformsPanel = (
<>
      <PlatformGuide locale={locale} />

      <Fold title={en ? "Island or side platforms?" : "島式、側式是什麼"} hint={en ? "stacked island = same-platform change" : "島式疊式＝同月台轉乘"}>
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
      </Fold>
</>
  );
  const crossPanel = (
<>
      <CrossPlatformTool locale={locale} />

      <Fold title={en ? "Why only these four stations" : "為什麼只有這 4 站"} hint={en ? "Dongmen is the exception" : "東門是例外"}>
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
      </Fold>
</>
  );
  const methodZh = `表裡共 ${ALL_STATIONS.length} 站（臺北捷運、高雄捷運、高雄環狀輕軌）。北捷站號與站名 2026-12-02 從維基百科列表整理，高捷資料同日從官網逐站頁讀取。北捷的月台型式與方向取自維基百科各站條目（條目引註臺北市政府捷運工程局），北捷官網沒有我們讀得到的月台欄位，所以台北車站寫「請看站內指標」、非轉乘站不列。色塊的路線色碼來自維基百科模板，只當小色塊用。不含新北捷運（環狀線、淡海輕軌、安坑輕軌）與桃園、台中。施工會改變月台配置，以站內標示為準。示意圖只畫月台與軌道的相對位置，不是實際尺寸或方位。`;
  const methodEn = `${ALL_STATIONS.length} stations in the tables (Taipei Metro, Kaohsiung MRT, Kaohsiung Circular LRT). Taipei codes and names were organised on 2026-12-02 from the Wikipedia list; Kaohsiung data was read from the official station pages the same day. Taipei platform types and directions come from the Wikipedia article of each station (which cite the Department of Rapid Transit Systems); the operator's own Taipei pages do not state them in a form we could read, so Taipei Main Station is left as “follow the signs”, and non-interchange stations are not listed. Colour squares use the line colour codes from Wikipedia's template and appear only as small squares. The New Taipei Metro lines (Circular, Danhai LRT, Ankeng LRT), Taoyuan and Taichung are not included. Platform layouts change with works: the signs in the station win. The diagrams show how platforms sit next to the tracks, not real sizes or compass directions.`;
  const stamp = en ? (
    <>
      Data organised <b className="font-medium text-(--text)">2026-12-02</b> · {ALL_STATIONS.length} stations · sources: <A href={SRC.krtcStations.url}>Kaohsiung Rapid Transit</A>, <A href={SRC.trtcList.url}>Wikipedia (Chinese)</A>
    </>
  ) : (
    <>
      資料 <b className="font-medium text-(--text)">2026-12-02 整理</b>・共 {ALL_STATIONS.length} 站・來源：<A href={SRC.krtcStations.url}>高雄捷運官網</A>、<A href={SRC.trtcList.url}>維基百科</A>
    </>
  );
  return (
    <PageShell locale={locale} backHref={toolPath(locale, "/tools")} backLabel={en ? toolUiEn.backToTools : "返回小工具"}>
      <TransportHeader
        locale={locale}
        current="mrt"
        eyebrow="Tools · Metro"
        title={en ? <>Metro: station codes, platforms, transfers</> : <Phrase>捷運：站號、月台、平行轉乘</Phrase>}
        intro={en ? "Which station is BL12 or R10, whether a platform is island or side, and where you can change lines without changing platforms. Taipei and Kaohsiung." : "BL12、R10 是哪一站、月台是島式還是側式、哪些站換線不用換月台。台北、高雄都有。"}
        stamp={stamp}
      />
      <ToolJsonLd href={href} locale={locale} />
      <Tabs
        label={en ? "Metro tools" : "捷運工具"}
        syncHash
        panelClassName="[&:not([hidden])]:min-h-[480px]"
        items={[
          { key: "codes", label: en ? "Station codes" : "站號查詢", labelEn: en ? "Station codes" : "Codes", panel: codesPanel },
          { key: "platforms", label: en ? "Platforms" : "月台介紹", labelEn: "Platforms", panel: platformsPanel },
          { key: "cross", label: en ? "Same-platform transfers" : "平行轉乘", labelEn: en ? "Same-platform transfers" : "Transfers", panel: crossPanel },
        ]}
      />
      <ToolFaq href={href} locale={locale} />
      <ToolNote href={href} locale={locale} related={<RelatedPostsForTool href="/tools/mrt" inFold locale={locale} />}>
        <MethodNote summary={en ? "How it is worked out · sources · data of 2026-12-02" : "怎麼整理的・資料出處（2026-12-02）"}>
          <p>{en ? "Sources:" : "資料來源："}</p>
          <Sources en={en} ids={["krtcStations", "klrtStations", "trtcList", "trtcCodeRule", "trtcLineNumber", "crossPlatform", "colors"]} />
          <p>{en ? methodEn : methodZh}</p>
        </MethodNote>
      </ToolNote>
    </PageShell>
  );
}
