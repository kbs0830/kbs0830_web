import PageShell from "@/shared/layout/PageShell";
import { RelatedPostsForTool } from "@/features/blog/components/RelatedLinks";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import DatasetJsonLd from "@/features/tool-catalog/components/DatasetJsonLd";
import WaterApp from "@/features/water-hardness/components/WaterApp";
import type { Locale } from "@/shared/i18n/config";
import { toolPath, toolUiEn } from "@/shared/registry/tool-en";
import { CLASS_SOURCE, DATA, LIMIT_MG_L, LIMIT_SOURCE, summary, WHO_SOURCE } from "@/features/water-hardness/lib/hardness";

// 台灣自來水硬度地圖（2026-12-02）：中英共用的頁面本體，路由檔只剩 metadata。
// 資料：scripts/gen-water-hardness.js 產生 src/features/water-hardness/data/hardness.json；地圖共用選舉地圖的底圖與元件。
const h2 = "mt-10 mb-3 text-xs text-(--muted) font-mono tracking-[0.2em] uppercase";
const link = "underline underline-offset-2 hover:text-(--accent)";
const A = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <a href={href} target="_blank" rel="noopener noreferrer" className={link}>
    {children}
  </a>
);

export default function WaterView({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  const s = summary();
  const href = "/tools/water-hardness";
  return (
    <PageShell
      locale={locale}
      narrow={false}
      backHref={toolPath(locale, "/tools")}
      backLabel={en ? toolUiEn.backToTools : "返回小工具"}
      eyebrow="Tools · Water Hardness"
      title={en ? <>Is my tap water soft or hard?</> : <>台灣自來水硬度地圖</>}
      intro={en ? <>Start from the county map, tap a county to see its average and range, then see its townships. <span className="wh-intro-more">Or pick your township straight away to see the total hardness Taiwan Water publishes, whether that counts as soft or hard, and how it compares with the legal limit.</span></> : <>先看全台縣市地圖，點縣市看平均與範圍，再點進去看各鄉鎮市區；<span className="wh-intro-more">知道自己住哪也可以直接搜尋或選鄉鎮，看台灣自來水公司公布的總硬度、是軟水還是硬水、離法定上限還有多遠。資料照實呈現，沒有數字的地方不猜。</span></>}
    >
      <ToolJsonLd href={href} locale={locale} />
      <DatasetJsonLd tool="water-hardness" locale={locale} />

      <WaterApp locale={locale === "en" ? "en" : "zh-Hant"} />

      {en ? (
        <>
          <h2 className={h2}>What it shows · What</h2>
          <ul className="space-y-2 text-sm text-(--text) font-light leading-relaxed list-disc pl-5">
            <li>Total hardness (mg/L as calcium carbonate) for {s.n} townships in {s.counties} counties and cities, on a map you can tap, with a legend that also uses words, not just colour. The first map is by county; tap a county, then “See townships”.</li>
            <li>County colour and number = the <b className="font-medium">simple average of that county&apos;s townships</b> (each township counts the same; the data has no served population or sample counts, so it cannot be weighted). It is not the water the average resident drinks. Every county also shows its lowest to highest township, because an average hides differences.</li>
            <li>Classes follow the general USGS scale: up to 60 soft, 61–120 moderately hard, 121–180 hard, above 180 very hard (<A href={CLASS_SOURCE.url}>USGS</A>). This is not Taiwanese regulation.</li>
            <li>The legal ceiling in Taiwan is {LIMIT_MG_L} mg/L (<A href={LIMIT_SOURCE.url}>Drinking Water Quality Standards, Article 3</A>); every value here is below it.</li>
          </ul>
          <h2 className={h2}>What hardness means · Notes</h2>
          <ul className="space-y-2 text-sm text-(--muted) font-light leading-relaxed list-disc pl-5">
            <li>Hardness is not a safety rating. The <A href={WHO_SOURCE.url}>WHO background document</A> treats it mainly as taste acceptability and an economic and operational matter: more soap needed and scale in heating equipment. It notes that studies linking hardness with health have design limits and cannot show cause. This page makes no health claims.</li>
            <li>Whether to treat hard water at home is a comfort and upkeep decision. This page recommends no products and carries no affiliate links.</li>
            <li>No sampling dates: the source CSV has none. Values are per-township representative figures from Taiwan Water, not tap measurements, and a township can have several sources.</li>
            <li>Taipei City is supplied by the Taipei Water Department, which publishes only three treatment plants ({DATA.taipei.plants.map((p) => `${p.value}`).join(", ")} mg/L, all soft) with no district breakdown; Kinmen and Lienchiang have no data. They stay grey.</li>
          </ul>
        </>
      ) : (
        <>
          <h2 className={h2}>可以看什麼 · What</h2>
          <ul className="space-y-2 text-sm text-(--text) font-light leading-relaxed list-disc pl-5">
            <li>{s.counties} 個縣市、<b className="font-medium">{s.n} 個鄉鎮市區</b>的自來水總硬度（毫克／公升，以碳酸鈣計）；預設先看縣市地圖，點縣市再點「看各鄉鎮」；知道自己鄉鎮時可直接搜尋鄉鎮名或用下拉選單。</li>
            <li>
              <b className="font-medium">縣市的數字＝該縣市鄉鎮市區數值的簡單平均</b>（每個鄉鎮同權）。資料沒有供水人口、用戶數或採樣筆數，不能加權，所以這不是「住在這個縣市的人平均喝到的水」；平均會蓋住差異，每個縣市因此同時寫出最低到最高的鄉鎮，要看自己住的地方請點進去。
            </li>
            <li>
              分類用美國地質調查所（<A href={CLASS_SOURCE.url}>USGS</A>）的通用分級：60 以下<b className="font-medium">軟水</b>、61–120 <b className="font-medium">中等硬度</b>、121–180 <b className="font-medium">硬水</b>、180 以上<b className="font-medium">很硬</b>。這是國際常用分級，<b className="font-medium">不是台灣法規</b>。顏色由淡到濃、圖例每格都有文字，不靠顏色分辨。
            </li>
            <li>
              台灣的法定上限是 {LIMIT_MG_L} mg/L（<A href={LIMIT_SOURCE.url}>飲用水水質標準第 3 條</A>）；資料裡每個鄉鎮都在上限以下。
            </li>
          </ul>
          <h2 className={h2}>讀圖前要知道 · Notes</h2>
          <ul className="space-y-2 text-sm text-(--muted) font-light leading-relaxed list-disc pl-5">
            <li>
              硬度<b className="font-medium">不是安全等級</b>。<A href={WHO_SOURCE.url}>WHO 的硬度背景文件</A>把它主要當作口感接受度與經濟、設備面的問題：肥皂用量增加、加熱設備（熱水器、水壺）結水垢；文件也提到硬度與健康的研究有設計限制、不能下因果結論。本頁不做健康判斷。
            </li>
            <li>要不要在家處理硬水，是舒適與維護成本的取捨。本頁不推薦特定商品、沒有聯盟連結。咖啡、茶的風味影響沒有找到可引用的官方說法，所以不寫。</li>
            <li>資料<b className="font-medium">沒有採樣日期</b>（來源 CSV 沒附），是台水公布的鄉鎮代表值，不是你家水龍頭的實測；同一個鄉鎮可能有不同水源，精確數字請看水費單上的供水單位。</li>
            <li>
              台北市由臺北自來水事業處供水，只公布 3 座淨水場的數值（{DATA.taipei.plants.map((p) => p.value).join("、")} mg/L，都是軟水），沒有各行政區的對照，所以 12 區畫灰色；金門、連江沒有數值。<b className="font-medium">沒有資料就是灰色，不內插、不猜。</b>
            </li>
            <li>鄉鎮界是 2010 年版、經過簡化，之後的行政區微調沒反映（桃園、頭份、員林等已升格或改名的，資料用新名稱對到舊界）；離島位置與大小是示意。</li>
          </ul>
        </>
      )}

      <ToolFaq href={href} locale={locale} />
      <ToolNote href={href} locale={locale} related={<RelatedPostsForTool href="/tools/water-hardness" inFold locale={locale} />}>
        {en ? (
          <>
            <p>
              Sources: Taiwan Water Corporation, <A href="https://data.gov.tw/dataset/36605">“Water Quality Information Disclosure”</A> (township-level total hardness; the platform lists it as updated every 3 months, last updated {DATA.sourceUpdated.taiwater}) and Taipei Water Department, <A href="https://data.gov.tw/dataset/139258">“Treated Water Quality by Plant”</A> (updated {DATA.sourceUpdated.taipei}). Both are open data under the <A href="https://data.gov.tw/license">Open Government Data License, version 1.0</A>. Processed by this site: matched to township boundaries, classified, and plotted. This page is not endorsed by either agency.
            </p>
            <p>
              Boundaries: <A href="https://github.com/g0v/twgeojson">g0v/twgeojson</A> (CC0 1.0), simplified; shared with the <a href={toolPath("zh-Hant", "/tools/election-map")} lang="zh-Hant" className={link}>Taiwan election map</a> (in Chinese). Data processed {DATA.generated}.
            </p>
          </>
        ) : (
          <>
            <p>
              資料來源：台灣自來水公司「<A href="https://data.gov.tw/dataset/36605">用戶水質資訊公開</A>」（鄉鎮市區層級的總硬度，政府資料開放平臺登記每 3 個月更新，最近更新 {DATA.sourceUpdated.taiwater}）；臺北自來水事業處「<A href="https://data.gov.tw/dataset/139258">各淨水場清水水質</A>」（最近更新 {DATA.sourceUpdated.taipei}）。兩份都依<A href="https://data.gov.tw/license">政府資料開放授權條款－第 1 版</A>釋出。
            </p>
            <p>
              顯名聲明：台灣自來水股份有限公司，用戶水質資訊公開；臺北自來水事業處，各淨水場清水水質。此開放資料依政府資料開放授權條款 (Open Government Data License) 進行公眾釋出，使用者於遵守本條款各項規定之前提下，得利用之。政府資料開放授權條款：<A href="https://data.gov.tw/license">https://data.gov.tw/license</A>。本頁已將資料對到鄉鎮底圖、分類並畫成地圖，不構成上述機關的推薦、同意或核准。
            </p>
            <p>
              地圖邊界：<A href="https://github.com/g0v/twgeojson">g0v/twgeojson</A>（CC0 1.0），與<a href="/tools/election-map" className={link}>台灣選舉地圖</a>共用底圖與地圖元件。資料整理於 {DATA.generated}（<code>scripts/gen-water-hardness.js</code>，來源 CSV 有任何一個鄉鎮對不到底圖就直接失敗）。
            </p>
          </>
        )}
      </ToolNote>
    </PageShell>
  );
}
