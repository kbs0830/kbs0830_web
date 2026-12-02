import { Suspense } from "react";
import PageShell from "@/components/layout/PageShell";
import Phrase from "@/components/ui/Phrase";
import ToolNote from "@/components/tools/ToolNote";
import ToolFaq from "@/components/tools/ToolFaq";
import ToolJsonLd from "@/components/tools/ToolJsonLd";
import CodeLookup from "@/components/mrt/CodeLookup";
import PlatformGuide from "@/components/mrt/PlatformGuide";
import CrossPlatformTool from "@/components/mrt/CrossPlatformTool";
import MrtNav from "@/components/mrt/MrtNav";
import { ALL_STATIONS } from "@/lib/mrt/data";
import { SRC } from "@/lib/mrt/sources";
import type { Locale } from "@/lib/i18n/config";
import { toolPath, toolUiEn } from "@/lib/tools/tool-en";

// 捷運三個小工具的頁面本體（中英共用），路由檔只剩 metadata。2026-12-02
const h2 = "mt-10 mb-3 text-[11px] text-(--muted) font-mono tracking-[0.2em] uppercase";
const ul = "space-y-2 text-sm text-(--text) font-light leading-relaxed list-disc pl-5";
const link = "underline underline-offset-2 hover:text-(--accent)";
const A = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <a href={href} target="_blank" rel="noopener noreferrer" className={link}>
    {children}
  </a>
);
const fallback = <div className="min-h-64" />;

function Sources({ en, ids }: { en: boolean; ids: (keyof typeof SRC)[] }) {
  return (
    <ul className="list-disc pl-5 space-y-1">
      {ids.map((id) => (
        <li key={id}>
          <A href={SRC[id].url}>{en ? SRC[id].labelEn : SRC[id].label}</A>
        </li>
      ))}
    </ul>
  );
}

export function MrtCodesView({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  const href = "/tools/mrt-codes";
  return (
    <PageShell
      locale={locale}
      narrow
      backHref={toolPath(locale, "/tools")}
      backLabel={en ? toolUiEn.backToTools : "返回小工具"}
      eyebrow="Tools · MRT Station Codes"
      title={en ? "Metro station codes: Taipei and Kaohsiung" : <Phrase>捷運站號查詢：台北、高雄</Phrase>}
      intro={en ? "Type a code such as BL12 or R10, or a station name, to see which station and line it is, its place on the line, and the rules behind the codes." : "輸入 BL12、R10 這樣的站號，或站名，看是哪一站、哪條線、第幾站，還有站號的編碼規則。"}
    >
      <ToolJsonLd href={href} locale={locale} />
      <MrtNav current={href} locale={locale} />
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

      <ToolFaq href={href} locale={locale} />
      <ToolNote href={href} locale={locale}>
        <p>{en ? "Sources:" : "資料來源："}</p>
        <Sources en={en} ids={["trtcList", "krtcStations", "klrtStations", "trtcCodeRule", "trtcLineNumber", "colors"]} />
        <p>
          {en
            ? `${ALL_STATIONS.length} stations in the table (Taipei Metro, Kaohsiung MRT, Kaohsiung Circular LRT). Taipei names and codes were organised on 2026-12-02 from the Wikipedia list; Kaohsiung data was read from the official station pages on the same day. The colour squares use the line colour codes from Wikipedia's template and appear only as small squares. The New Taipei Metro lines (Circular, Danhai LRT, Ankeng LRT) and Taoyuan, Taichung are not included. Station names in English follow the sources; check the station signs for the latest names.`
            : `表裡共 ${ALL_STATIONS.length} 站（臺北捷運、高雄捷運、高雄環狀輕軌）。北捷站號與站名 2026-12-02 從維基百科列表整理，高捷資料同日從官網逐站頁讀取。色塊的路線色碼來自維基百科模板，只當小色塊用。不含新北捷運（環狀線、淡海輕軌、安坑輕軌）與桃園、台中。站名以來源為準，最新名稱請看站內標示。`}
        </p>
      </ToolNote>
    </PageShell>
  );
}

export function MrtPlatformsView({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  const href = "/tools/mrt-platforms";
  return (
    <PageShell
      locale={locale}
      narrow
      backHref={toolPath(locale, "/tools")}
      backLabel={en ? toolUiEn.backToTools : "返回小工具"}
      eyebrow="Tools · MRT Platforms"
      title={en ? "Metro platforms: island or side, station by station" : <Phrase>捷運月台介紹：島式還是側式</Phrase>}
      intro={en ? "Platform type at every Taipei Metro interchange and at every Kaohsiung MRT and light rail station. Where no reliable source was found it says to follow the signs in the station." : "臺北捷運每個轉乘站、高雄捷運與輕軌每一站的月台型式。查不到可靠資料的地方，直接寫「請看站內指標」。"}
    >
      <ToolJsonLd href={href} locale={locale} />
      <MrtNav current={href} locale={locale} />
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

      <ToolFaq href={href} locale={locale} />
      <ToolNote href={href} locale={locale}>
        <p>{en ? "Sources:" : "資料來源："}</p>
        <Sources en={en} ids={["krtcStations", "klrtStations", "crossPlatform"]} />
        <p>
          {en
            ? "Kaohsiung: every station page of the operator's website gives the station type and platform type; this page reproduces them as read on 2026-12-02. Taipei: the platform types come from the Wikipedia article of each station (which cite the Department of Rapid Transit Systems); the operator's own station pages do not state them in a form we could read, so Taipei Main Station is left as “follow the signs” and non-interchange stations are not listed. Platform numbers and layouts change with works: the signs in the station win."
            : "高雄：高捷官網每個車站頁都寫「站體形式」「月台形式」，本頁照 2026-12-02 讀到的內容列出。臺北：月台型式取自維基百科各站條目（條目引註臺北市政府捷運工程局）；北捷官網的車站頁沒有我們讀得到的月台型式欄位，所以台北車站寫「請看站內指標」，非轉乘站不列。施工會改變月台配置，以站內標示為準。"}
        </p>
      </ToolNote>
    </PageShell>
  );
}

export function MrtCrossPlatformView({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  const href = "/tools/mrt-cross-platform";
  return (
    <PageShell
      locale={locale}
      narrow
      backHref={toolPath(locale, "/tools")}
      backLabel={en ? toolUiEn.backToTools : "返回小工具"}
      eyebrow="Tools · Same-platform Transfers"
      title={en ? "Taipei Metro same-platform transfers" : <Phrase>台北捷運平行轉乘（同月台轉乘）</Phrase>}
      intro={en ? "At four Taipei stations you change lines by stepping across the same platform. Pick your line and direction to see which transfer is across the platform and which means going up or down a level." : "台北有 4 站可以在同一座月台換線。選你搭的路線與方向，看轉哪一個方向是走到對面就好、哪一個要上下樓。"}
    >
      <ToolJsonLd href={href} locale={locale} />
      <MrtNav current={href} locale={locale} />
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

      <ToolFaq href={href} locale={locale} />
      <ToolNote href={href} locale={locale}>
        <p>{en ? "Sources:" : "資料來源："}</p>
        <Sources en={en} ids={["crossPlatform"]} />
        <p>
          {en
            ? "Platform directions and floors come from the platform tables in the Wikipedia articles on Guting, Chiang Kai-Shek Memorial Hall, Dongmen and Ximen (which cite the Department of Rapid Transit Systems). Read on 2026-12-02. Short-turn services (to Taipower Building) are folded into “Xindian / Taipower Building”. If the operator changes the service pattern, the signs in the station take precedence."
            : "月台方向與樓層取自維基百科古亭、中正紀念堂、東門、西門各站條目的月台表（條目引註臺北市政府捷運工程局），2026-12-02 讀取。往台電大樓的區間車併在「新店／台電大樓」。營運方式變動時，以站內指標為準。"}
        </p>
      </ToolNote>
    </PageShell>
  );
}
