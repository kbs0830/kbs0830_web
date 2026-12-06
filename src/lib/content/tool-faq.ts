// 工具頁的「常見問答」資料（待辦：流量：工具頁加常見問答，2026-12-02）。
// 給 ChatGPT 搜尋、Perplexity、Google AI 摘要直接引用：問題用大家真的會問的說法，答案 2～3 句、先給答案或數字。
// 規則：只寫工具本身做得到、頁面 ToolNote 已經寫過的事實；稅率、法規這類會變的，答案開頭標「截至 2026-12」並附官方出處（source）。
// 不放中文本名、雷達位置（CLAUDE.md Key Constraints 1）。
//
// 欄位：q／a 是中文；qEn／aEn 是英文版（英文工具頁的工人之後填，兩個都有才會顯示，空的不顯示）。
// key 是 /tools/ 後面的 slug。元件 components/tools/ToolFaq.tsx；FAQPage JSON-LD 在 lib/site/json-ld.ts；
// Markdown 版在 lib/content/markdown.ts（tools/<slug>）。

import { cityFaq, fukuokaTripFaq } from "@/lib/travel/city-guide";
import { SNOW_FAQ } from "@/lib/tools/sapporo-snow-festival";
import { JP_WEATHER_CITIES } from "@/lib/travel/weather-cities";
import { sakuraFaq } from "@/lib/travel/sakura-faq";
import { skiOverviewFaq } from "@/lib/travel/ski-faq";
import { WATER_FAQ } from "@/lib/water/faq";
import { THSR_FAQ } from "@/lib/thsr/faq";
import { TRA_CODES_FAQ, TRA_CROSSING_FAQ, TRA_NUMBERS_FAQ, TRA_TRAINS_FAQ } from "@/lib/tra/faq";
import { MRT_FAQ } from "@/lib/mrt/faq";
import { FREEWAY_FAQ } from "@/lib/freeway/faq";
import { NYH_FAQ } from "@/lib/tools/new-year-holiday";
import { KHH_TRANSIT_FAQ } from "@/lib/transit/khh-faq";
import { HUB_FAQ as INTERCITY_BUS_FAQ } from "@/lib/tools/intercity-bus";
import { khhFaq } from "@/lib/travel/khh-faq";

export interface FaqSource {
  label: string;
  /** 英文頁用的名稱（來源名稱常是日文漢字，英文頁不能有漢字） */
  labelEn?: string;
  url: string;
}

export interface FaqItem {
  q: string;
  a: string;
  qEn?: string;
  aEn?: string;
  /** 日文版（2026-12-02，日文版第一階段）：兩個都有才會在 /ja 的工具頁顯示 */
  qJa?: string;
  aJa?: string;
  /** 官方出處（稅率、規定這類一定要附） */
  source?: FaqSource;
}

const NTA_RATE: FaqSource = { label: "国税庁：消費税の軽減税率制度", url: "https://www.nta.go.jp/taxes/shiraberu/zeimokubetsu/shohi/keigenzeiritsu/index.htm" };
const NTA_REFUND: FaqSource = { label: "国税庁：輸出物品販売場制度（リファンド方式）", labelEn: "National Tax Agency: tax-free system, refund method", url: "https://www.nta.go.jp/publication/pamph/shohi/menzei/201805/format/002.htm" };
const NTA_QA1: FaqSource = { label: "国税庁：Q&A（リファンド方式・概要編）", labelEn: "National Tax Agency: Q&A (refund method, overview)", url: "https://www.nta.go.jp/publication/pamph/shohi/menzei/201805/pdf/0025012-025_02.pdf" };
const NTA_QA2: FaqSource = { label: "国税庁：Q&A（リファンド方式・詳細編）", labelEn: "National Tax Agency: Q&A (refund method, detailed)", url: "https://www.nta.go.jp/publication/pamph/shohi/menzei/201805/pdf/0026006-152_01.pdf" };
const DGPA: FaqSource = { label: "行政院人事行政總處：政府行政機關辦公日曆表", labelEn: "Taiwan DGPA: government office calendar", url: "https://www.dgpa.gov.tw/" };
const BUNKA_JOYO: FaqSource = { label: "文化庁：常用漢字表（2010年内閣告示）", labelEn: "Agency for Cultural Affairs: Joyo kanji list (2010)", url: "https://www.bunka.go.jp/kokugo_nihongo/sisaku/joho/joho/kijun/naikaku/kanji/index.html" };
const METI_FREQ: FaqSource = { label: "資源エネルギー庁：電気の周波数（東日本50Hz・西日本60Hz）", labelEn: "Agency for Natural Resources and Energy: grid frequency (50 Hz east, 60 Hz west)", url: "https://energy-kyoiku.meti.go.jp/assets/114/m_energy_p48-51.pdf" };
const CAO_HOLIDAY: FaqSource = { label: "内閣府：「国民の祝日」について", url: "https://www8.cao.go.jp/chosei/shukujitsu/gaiyou.html" };
const FAA_AIM: FaqSource = { label: "FAA Aeronautical Information Manual 4-1（Transponder）", url: "https://www.faa.gov/air_traffic/publications/atpubs/aim_html/chap4_section_1.html" };
const RFC7519: FaqSource = { label: "RFC 7519：JSON Web Token", url: "https://www.rfc-editor.org/rfc/rfc7519" };
const RFC4648: FaqSource = { label: "RFC 4648：Base64", url: "https://www.rfc-editor.org/rfc/rfc4648" };
const CF_TUNNEL: FaqSource = { label: "Cloudflare：Tunnel configuration file", url: "https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/do-more-with-tunnels/local-management/configuration-file/" };
const NOAA_METAR: FaqSource = { label: "NOAA Aviation Weather Center：METAR", url: "https://aviationweather.gov/data/metar/" };
const CEC: FaqSource = { label: "中央選舉委員會", url: "https://www.cec.gov.tw/" };
const JNTO: FaqSource = { label: "日本政府観光局（JNTO）：訪日外客統計", url: "https://www.jnto.go.jp/statistics/data/visitors-statistics/" };
const CAA: FaqSource = { label: "交通部民用航空局", url: "https://www.caa.gov.tw/" };
const OPEN_METEO: FaqSource = { label: "Open-Meteo", url: "https://open-meteo.com/" };
const MLIT_FEE: FaqSource = { label: "国土交通省：宅地建物取引業者が受けることのできる報酬の額（告示）", url: "https://www.mlit.go.jp/notice/noticedata/sgml/1970/26197000/26197000.html" };
const MOFA_HEBON: FaqSource = { label: "外務省：ヘボン式ローマ字綴方表", url: "https://www.ezairyu.mofa.go.jp/passport/hebon.html" };
const MS_TASK: FaqSource = { label: "Microsoft Learn：Task Scheduler Schema Elements", url: "https://learn.microsoft.com/en-us/windows/win32/taskschd/task-scheduler-schema" };
const OURAIRPORTS: FaqSource = { label: "OurAirports", url: "https://ourairports.com/data/" };

export interface FaqEntry {
  q: string;
  a: string;
  source?: FaqSource;
}

export const TOOL_FAQ: Record<string, FaqItem[]> = {
  jpy: [
    {
      q: "日幣換匯哪一家銀行最划算？",
      a: "輸入要換的台幣，工具會比較台灣銀行、玉山、兆豐、永豐、華南今天公告的日幣牌價（現鈔／帳戶），算出各家能換到多少日圓，換到最多的排在最上面。華南只有即期牌價、沒有現鈔。",
      qJa: "日本円への両替は、どの銀行がお得？",
      aJa: "両替したい台湾ドルを入力すると、台湾銀行・玉山・兆豊・永豊・華南が今日公表している日本円レート（現金・口座）を比べ、それぞれ受け取れる円の金額を計算します。いちばん多く受け取れる銀行が一番上に並びます。華南は即期レートのみで、現金レートはありません。",
    },
    {
      q: "日幣牌價多久更新一次？",
      a: "每 10 分鐘更新一次；哪一家當下抓不到，就不顯示那一家。實際換匯以銀行櫃台、網銀當下的價格為準。",
      qJa: "日本円のレートはどのくらいの頻度で更新されますか？",
      aJa: "10分ごとに更新されます。その時点で取得できなかった銀行は表示しません。実際の両替は、銀行の窓口やネットバンキングのその時点のレートが適用されます。",
    },
    {
      q: "這裡的牌價是買入還是賣出？",
      a: "是銀行公告的「本行賣出」價，也就是你拿台幣跟銀行買日幣的價格。走勢圖用的是 Yahoo Finance 的市場中價，用來判斷現在算便宜還是貴，不是銀行牌價。",
      qJa: "ここのレートは、買いレートですか、売りレートですか？",
      aJa: "銀行が公表している「売りレート」で、台湾ドルで銀行から日本円を買うときのレートです。推移のグラフは Yahoo Finance の市場の仲値で、いまが円安か円高かを見る目安です（銀行のレートではありません）。",
    },
    {
      q: "為什麼沒有國泰、中信、台新、富邦？",
      a: "這幾家的牌價是網頁用 JavaScript 算出來的，或有防爬機制，目前沒有找到穩定的資料來源，所以沒放。",
      qJa: "国泰・中信・台新・富邦が載っていないのはなぜですか？",
      aJa: "これらの銀行はレートを JavaScript で計算していたり、スクレイピングを防ぐ仕組みがあったりして、安定して取得できる情報源が見つからなかったため、載せていません。",
    },
    {
      q: "1000 日幣等於多少台幣？",
      a: "頁面上方的「常用金額對照表」用現在的銀行現鈔賣出牌價，列出 ¥100、500、1,000、3,000、5,000、10,000、30,000、50,000、100,000 各要多少台幣，可以切換成台幣換日幣；數字旁寫明用的是哪一家、哪一種牌價與更新時間。這是你向銀行買日幣的價格，不是網路上看到的市場中價，實際以銀行當下為準。",
      qJa: "1000円は台湾ドルでいくらですか？",
      aJa: "ページ上部の「よく使う金額の早見表」に、現在の銀行の現金売りレートで100円・500円・1,000円・3,000円・5,000円・1万円・3万円・5万円・10万円が台湾ドルでいくらになるかを一覧で表示します。台湾ドルから円への換算にも切り替えられ、使っている銀行・レートの種類・更新時刻も添えています。台湾ドルで銀行から円を買うときの価格で、ネットで見かける市場の仲値ではありません。実際のレートはその時点の銀行が優先されます。",
      qEn: "How much is ¥1,000 in Taiwan dollars?",
      aEn: "The quick-amount table near the top lists what ¥100, 500, 1,000, 3,000, 5,000, 10,000, 30,000, 50,000 and 100,000 cost in NT$ at the bank's current cash selling rate, and can be switched to NT$ into yen. The bank, rate type and update time are shown beside the numbers. This is the price you pay the bank for yen, not the mid-market rate you see online, and the bank's actual rate at that moment applies.",
    },
    {
      q: "日幣牌價算「買入」還是「賣出」？去日本旅遊用哪個？",
      a: "你拿台幣去銀行買日幣，看的是銀行的「賣出」價（對照表用的就是這個）；回台灣把剩下的日幣換回台幣，銀行用的是較低的「買入」價，所以來回換會有價差。",
      qJa: "日本旅行の両替は、銀行の買いレートと売りレートのどちらを使いますか？",
      aJa: "台湾ドルで円を買うときは銀行の「売りレート」が適用され、早見表もこちらを使っています。余った円を台湾ドルに戻すときは低めの「買いレート」になるため、往復すると差額の分だけ目減りします。",
      qEn: "Do I use the bank's buy or sell rate for a trip to Japan?",
      aEn: "When you buy yen with NT$, the bank's \"selling\" rate applies, and that is what the table uses. Changing leftover yen back to NT$ uses the lower \"buying\" rate, so a round trip always costs the spread.",
    },
    {
      q: "日圓速算卡的匯率是哪來的？",
      a: "取台灣銀行、玉山、兆豐、永豐、華南 5 家現金賣出價裡最低的那一家，跟日幣換匯比價是同一份資料。",
    },
    {
      q: "速算卡可以做什麼？",
      a: "把今天最優惠的匯率做成手機桌布：日圓標價換台幣、台幣換日圓的對照表，下載 PNG，在日本逛街不用一直開計算機。",
    },
    {
      q: "存下來的圖卡匯率會更新嗎？",
      a: "不會，存下來之後匯率就固定了，出發前一天重新做一張比較準。實際換匯、刷卡的價格以當下為準。",
    },
    {
      q: "圖卡會上傳到伺服器嗎？",
      a: "不會，圖卡在你的瀏覽器裡畫成 PNG。",
    },
  ],
  "japan-tax": [
    {
      q: "日本消費稅是多少？",
      a: "截至 2026-12，日本消費稅一般是 10%；外帶的食品、飲料（不含酒）適用 8% 軽減税率，同一家店內用就是 10%。",
      qJa: "日本の消費税はいくらですか？",
      aJa: "2026年12月時点で、日本の消費税（国税と地方消費税の合計）は標準税率10%です。酒類・外食を除く飲食料品（持ち帰り）と定期購読の新聞には軽減税率8%が適用され、同じ店でも店内で食べる場合は10%です。",
      source: NTA_RATE,
    },
    {
      q: "日本標價「税抜」1,000 日圓，含稅要付多少？",
      a: "稅率 10% 的話是 1,100 日圓，8% 的話是 1,080 日圓。標價寫「税抜」代表還沒加稅，結帳才加。",
      qJa: "税抜1,000円の商品は、税込でいくらになりますか？",
      aJa: "税率10%なら1,100円、8%なら1,080円です。「税抜」と書かれた価格は消費税が含まれておらず、会計のときに加算されます。",
      source: NTA_RATE,
    },
    {
      q: "含稅價要怎麼反推未稅價？",
      a: "10% 的含稅價除以 1.1，8% 除以 1.08。工具的稅額小數一律捨去，店家的算法可能差 1 日圓。",
      qJa: "税込価格から税抜価格を逆算するには？",
      aJa: "10%の税込価格は1.1で、8%は1.08で割ります。このツールは税額の端数を切り捨てて計算しているため、店によって1円ずれることがあります。",
    },
    {
      q: "外國旅客免稅也算在這個工具裡嗎？",
      a: "不算。這個工具只做稅抜／稅込換算，免稅門檻跟能退多少請看日本退稅試算。",
      qJa: "外国人旅行者の免税も、このツールで計算できますか？",
      aJa: "できません。このツールは税抜・税込の換算だけです。免税の基準や還付額は、免税（リファンド方式）計算をご利用ください。",
    },
    {
      q: "2026 年 11 月起日本免稅制度怎麼改？",
      a: "截至 2026-12，依国税庁公告，令和 8 年 11 月 1 日起改成退稅方式（リファンド方式）：先付含稅價，出境時海關確認帶出國後，再退消費稅。一般物品／消耗品的區分與消耗品 50 萬日圓上限同時廢止。",
      qEn: "How did Japan's tax-free shopping change in November 2026?",
      aEn: "As of December 2026, per the National Tax Agency, tax-free shopping became a refund method on 1 November 2026: you pay the tax-included price, and the consumption tax is refunded after customs confirms at departure that you took the goods out. The split between general goods and consumables, and the ¥500,000 consumables cap, were abolished.",
      qJa: "2026年11月から、日本の免税制度はどう変わりますか？",
      aJa: "2026年12月時点で、国税庁の案内によると、令和8年（2026年）11月1日から免税は「リファンド方式」になります。店頭ではまず税込の金額を支払い、出国時に税関で確認を受けたあと、消費税が戻ります。一般物品と消耗品の区分、消耗品の50万円の上限も廃止されます。",
      source: NTA_REFUND,
    },
    {
      q: "日本退稅的最低消費門檻是多少？",
      a: "同一位旅客、同一家店、同一天的稅抜合計要滿 5,000 日圓（截至 2026-12）。新制不再分一般物品與消耗品，合併一起算；用稅抜金額判斷，含稅 5,000 日圓不夠。",
      qEn: "What is the minimum spend for a tax refund in Japan?",
      aEn: "One traveler's purchases at one store on one day must total at least ¥5,000 before tax (as of December 2026). The new system no longer splits general goods and consumables; they are added together, and the test uses the pre-tax amount, so a ¥5,000 receipt with tax is not enough.",
      qJa: "免税になる最低金額はいくらですか？",
      aJa: "同じ旅行者が、同じ店で、同じ日に買った商品の税抜合計が5,000円以上であることが条件です（2026年12月時点）。新制度では一般物品と消耗品を分けずに合計し、判定は税抜金額で行うため、税込5,000円では足りません。",
      source: NTA_REFUND,
    },
    {
      q: "日本退稅有期限嗎？",
      a: "有。購買日的翌日起 90 天內，要從出境的機場或港口讓海關確認（截至 2026-12）。例：11/1 購買，隔年 1/30 截止。",
      qEn: "Is there a deadline for a tax refund in Japan?",
      aEn: "Yes. Customs must confirm the goods at the airport or port you leave from within 90 days, counting from the day after purchase (as of December 2026). Bought on 1 November, the deadline is 30 January.",
      qJa: "免税の手続きに期限はありますか？",
      aJa: "あります。購入日の翌日から90日以内に、出国する空港や港で税関の確認を受ける必要があります（2026年12月時点）。11月1日に購入した場合の期限は翌年1月30日です。",
      source: NTA_REFUND,
    },
    {
      q: "新制度要先付稅金嗎？退稅會比舊制麻煩嗎？",
      a: "要。新制是先付含稅價，出境時在機場的免稅手續端末刷護照（託運行李前先辦），海關確認後由店家或退稅業者退款。怎麼退、手續費誰出法令沒有規定，依店家與退稅業者（截至 2026-12）。",
      qEn: "Do I pay the tax up front under the new system?",
      aEn: "Yes. You pay the tax-included price, then scan your passport at the tax-free terminal at the airport before you check your bags. After customs confirms, the store or a refund operator pays you back. The law does not set how refunds are paid or who bears fees; that depends on the store and operator (as of December 2026).",
      qJa: "新制度では、先に税金を払うのですか？",
      aJa: "はい。まず税込の金額を支払い、出国する空港で、手荷物を預ける前に免税手続用の端末にパスポートをかざします。税関の確認後に、店舗または返金事業者が返金します。返金の方法や手数料は法令に定めがなく、店舗・返金事業者によります（2026年12月時点）。",
      source: NTA_QA2,
    },
    {
      q: "別送（寄送）的商品能退稅嗎？",
      a: "不能。依国税庁 Q&A，別送的商品拿不到退稅，要自己帶出國（截至 2026-12）。店家或退稅業者另收的手續費也會讓實際退回金額變少。",
      qEn: "Can goods I ship home get a refund?",
      aEn: "No. Per the National Tax Agency Q&A, goods shipped separately cannot be confirmed and get no refund; you have to carry them out yourself (as of December 2026). Fees charged by the store or refund operator can also reduce what you actually get back.",
      qJa: "別送した商品は免税になりますか？",
      aJa: "なりません。国税庁のQ&Aによると、別送した商品は免税の対象外です（2026年12月時点）。また、店舗や還付を扱う事業者が別に手数料を取る場合、実際に戻る金額は少なくなります。",
      source: NTA_QA1,
    },
  ],
  "japan-entry": [
    {
      q: "Visit Japan Web 是什麼？",
      a: "是デジタル庁的網路服務，可以事先登錄入國審查、海關申報與免稅購物需要的資料（截至 2026-12，依官方說明）。",
      qEn: "What is Visit Japan Web?",
      aEn: "It is a Digital Agency web service where you can register the information needed for immigration, customs declaration and tax-free shopping in advance (as of December 2026, per the official description).",
      source: { label: "Digital Agency: Visit Japan Web", url: "https://www.digital.go.jp/policies/visit_japan_web" },
    },
    {
      q: "去日本可以帶幾瓶酒、幾包菸、多少香水免稅？",
      a: "截至 2026-12，日本海關頁面寫每位成人：酒 3 瓶（每瓶約 760cc）、紙菸 200 支、雪茄 50 支、香水 2 盎司。",
      qEn: "How much alcohol, tobacco and perfume can I bring into Japan duty-free?",
      aEn: "As of December 2026, Japan Customs lists per adult: 3 bottles of alcohol (about 760cc each), 200 cigarettes, 50 cigars and 2 ounces of perfume.",
      source: { label: "Japan Customs: Passengers", url: "https://www.customs.go.jp/english/summary/passenger.htm" },
    },
    {
      q: "帶現金去日本要申報嗎？",
      a: "截至 2026-12，攜帶現金或其他支付工具超過 100 萬日圓要向海關申報。",
      qEn: "Do I need to declare cash when going to Japan?",
      aEn: "As of December 2026, you must declare cash or other means of payment worth more than ¥1,000,000 to Customs.",
      source: { label: "Japan Customs: Passengers", url: "https://www.customs.go.jp/english/summary/passenger.htm" },
    },
    {
      q: "其他物品免稅額度是多少？",
      a: "截至 2026-12，酒菸香水以外的物品，海外市價合計要在 20 萬日圓以下（單件低於 1 萬日圓的不計入）。",
      qEn: "What is the duty-free allowance for other goods?",
      aEn: "As of December 2026, the total overseas market value of everything other than alcohol, tobacco and perfume must be under ¥200,000 (items under ¥10,000 each are not counted).",
      source: { label: "Japan Customs: Passengers", url: "https://www.customs.go.jp/english/summary/passenger.htm" },
    },
  ],
  "japan-new-year": [
    {
      q: "日本跨年（12/29～1/3）官廳和銀行有開嗎？",
      a: "沒有。法律把 12/29～1/3 定為行政機關的休日；銀行法施行令把 12/31～1/3 定為銀行的休日，所以 12/29、12/30 銀行窗口還有開，12/31 起休到 1/3（截至 2026-12，依法令原文）。",
      qEn: "Are government offices and banks open in Japan from 29 Dec to 3 Jan?",
      aEn: "No. By law, 29 Dec to 3 Jan is a holiday for administrative organs, and 31 Dec to 3 Jan is a bank holiday under the Banking Act Enforcement Order, so bank counters are still open on 29 and 30 Dec and closed from 31 Dec to 3 Jan (as of December 2026, per the law text).",
      source: { label: "e-Gov: Act on Holidays of Administrative Organs", url: "https://laws.e-gov.go.jp/law/363AC0000000091" },
    },
    {
      q: "日本元旦（1/1）商店、超商有開嗎？",
      a: "沒有統一規定，依各店公告：百貨公司、超市、超商、藥妝的營業日與時間每家不同，到店前看官網或店頭告示。這一頁沒有讀到可引用的官方統一說明，所以不寫「一般都有開」。",
      qEn: "Are shops and convenience stores open in Japan on 1 January?",
      aEn: "There is no single rule: hours follow each store's notice. Department stores, supermarkets, convenience stores and drugstores differ, so check the store's site or in-store notice. I found no official overview to cite, so I do not claim that stores are generally open.",
    },
    {
      q: "日本元旦電車有跑嗎？跨年夜有終夜運轉嗎？",
      a: "各家鐵路不同，要看當年的公告。福岡市地下鐵去年（2025–26）12/30～1/4 走土曜・休日ダイヤ，並在 1/1 凌晨 0～2 點加開 30 班臨時列車；今年的公告還沒出，東京、大阪、JR 今年的公告也請查各家官網。",
      qEn: "Do trains run on New Year's Day in Japan, and is there all-night service on New Year's Eve?",
      aEn: "It differs by company and year, so check each notice. Last year (2025–26) Fukuoka City Subway ran its Saturday and holiday timetable from 30 Dec to 4 Jan and added 30 special trains between midnight and 2 a.m. on 1 Jan. This year's notice is not out yet; for Tokyo, Osaka and JR, check each company's site.",
      source: { label: "Fukuoka City: New Year's special trains (Dec 2025)", url: "https://www.city.fukuoka.lg.jp/shisei/kouhou-hodo/hodo-happyo/2025/documents/R7_toshikoshi_train.pdf" },
    },
    {
      q: "太宰府天滿宮初詣的開門時間？",
      a: "依官方公告（令和 8 年 12 月 1 日），12/31 6:30 開門，之後昼夜不閉門到 1/4 21:00；1/1～1/3 是 24 小時開門，1/5 起回到 6:30～18:30。",
      qEn: "What are the Dazaifu Tenmangu New Year opening hours?",
      aEn: "Per the shrine's notice dated 1 Dec 2026, it opens at 6:30 on 31 Dec and stays open day and night until 21:00 on 4 Jan: 24 hours from 1 to 3 Jan, then 6:30 to 18:30 from 5 Jan.",
      source: { label: "Dazaifu Tenmangu: New Year worship notice", url: "https://www.dazaifutenmangu.or.jp/archives/2005" },
    },
    {
      q: "日本郵局年末年始什麼時候休息？",
      a: "我沒有讀到日本郵便今年（2026–27）的官方窗口與配達公告，所以不寫日期。請看日本郵便的公告與各郵局的告示；ゆうちょ銀行去年 1/1～1/4 有開放約 14,000 處 ATM。",
      qEn: "When are Japan's post offices closed over the New Year?",
      aEn: "I could not read Japan Post's official counter and delivery notice for this year (2026–27), so I give no dates. Check Japan Post's announcements and the notice at each post office. Last year Japan Post Bank kept about 14,000 ATM sites open from 1 to 4 Jan.",
      source: { label: "Japan Post: news releases", url: "https://www.post.japanpost.jp/newsrelease/" },
    },
  ],
  "fukuoka-day-trips": [
    {
      q: "從天神到太宰府怎麼去？",
      a: "搭西鐵特急從西鐵福岡（天神）到西鐵二日市約 13 分鐘，在二日市換乘太宰府線（截至 2026-12，依西鐵官網）。太宰府線那段的時間與票價請查西鐵。",
      qEn: "How do I get from Tenjin to Dazaifu?",
      aEn: "Take the Nishitetsu limited express from Nishitetsu Fukuoka (Tenjin) to Nishitetsu Futsukaichi, about 13 minutes, then change to the Dazaifu Line (as of December 2026, per Nishitetsu). Check Nishitetsu for the Dazaifu Line leg's time and fare.",
      source: { label: "Nishitetsu: Sightseeing", url: "https://www.nishitetsu.jp/en/sightseeing/" },
    },
    {
      q: "從天神到柳川要多久？",
      a: "西鐵天神大牟田線特急約 45 分鐘到西鐵柳川站（截至 2026-12，依西鐵官網）。",
      qEn: "How long does it take to get from Tenjin to Yanagawa?",
      aEn: "The limited express on the Nishitetsu Tenjin Omuta Line takes about 45 minutes to Nishitetsu Yanagawa (as of December 2026, per Nishitetsu).",
      source: { label: "Nishitetsu: Sightseeing", url: "https://www.nishitetsu.jp/en/sightseeing/" },
    },
    {
      q: "福岡去糸島怎麼去？",
      a: "昭和巴士有直達的 West Coast Liner：從天神約 50～60 分鐘，從博多巴士總站約 60～70 分鐘（截至 2026-12，依福岡市觀光官網）。",
      qEn: "How do I get from Fukuoka to Itoshima?",
      aEn: "Showa Bus runs the direct West Coast Liner: about 50–60 minutes from Tenjin and 60–70 minutes from Hakata Bus Terminal (as of December 2026, per Fukuoka City's tourism site).",
      source: { label: "Fukuoka City tourism: transport guide", url: "https://yokanavi.com/trafficguide" },
    },
    {
      q: "福岡機場到博多站要多久？",
      a: "地鐵從福岡空港站到博多站約 5 分鐘、到天神約 11 分鐘（截至 2026-12，依福岡市觀光官網）。",
      qEn: "How long is the ride from Fukuoka Airport to Hakata Station?",
      aEn: "The subway from Fukuoka Airport Station to Hakata Station takes about 5 minutes, and to Tenjin about 11 minutes (as of December 2026, per Fukuoka City's tourism site).",
      source: { label: "Fukuoka City tourism: transport guide", url: "https://yokanavi.com/trafficguide" },
    },
  ],
  era: [
    {
      q: "令和 8 年是西元幾年？",
      a: "2026 年。令和元年是 2019 年，所以令和 N 年 = 西元 2018 + N 年。",
    },
    {
      q: "平成 31 年是西元幾年？",
      a: "2019 年。平成 31 年跟令和元年是同一年（2019），因為 2019-04-30 平成結束、2019-05-01 起是令和，所以換元號那一年兩種寫法都有人用。",
    },
    {
      q: "民國年怎麼換西元？",
      a: "民國年加 1911 就是西元，例如 115 年對應 2026 年。民國 1912 年以前叫「民前」。",
    },
    {
      q: "日本各元號從哪一天開始？",
      a: "明治 1868-01-25、大正 1912-07-30、昭和 1926-12-25、平成 1989-01-08、令和 2019-05-01。文件常見縮寫：R＝令和、H＝平成、S＝昭和、T＝大正、M＝明治。",
    },
  ],
  area: [
    {
      q: "1 坪等於幾平方公尺？",
      a: "1 坪 = 400/121 平方公尺，約 3.3058 ㎡，日本跟台灣的定義相同。",
    },
    {
      q: "日本租屋寫 6 畳，大概是幾坪？",
      a: "日本不動產廣告 1 畳以 1.62 ㎡ 以上計，所以 6 畳至少 9.72 平方公尺，約 2.9 坪起跳；實際依京間、江戸間等規格而不同。",
    },
    {
      q: "每個地方的 1 畳一樣大嗎？",
      a: "不一樣。京間、中京間、江戸間、団地間是常見的實際規格，大小各地不同，工具可以選規格換算。",
    },
    {
      q: "日本房子的面積可以直接跟台灣坪數比嗎？",
      a: "不能直接比。日本的專有面積一般不含陽台，台灣的坪數常含公設，看房時以平面圖標示的專有面積（㎡）為準、合約為準。",
    },
  ],
  "jp-holidays": [
    {
      q: "幾月去日本人比較少？",
      a: "用假日資料推，2027 年連假最少的是 6 月和 11 月（日本、台灣都沒有 3 天以上的連假），其次是 7 月、9 月（只有日本的海の日、敬老の日連休）。最擠的是 2 月（台灣春節 7 天加上 228 連假）；台日兩邊同時放假的有 1 月、5 月、10 月、12 月。6 月是日本多數地區的梅雨季，11 月是紅葉季，人潮還是會受這些影響。",
      qEn: "Which month is the least crowded to visit Japan?",
      aEn: "Going by holiday data, the quietest months in 2027 are June and November (neither Japan nor Taiwan has a 3-day-plus long weekend), then July and September (only Japan's Marine Day and Respect for the Aged Day weekends). The tightest is February (Taiwan's 7-day Lunar New Year plus the 228 weekend); both sides are off at the same time in January, May, October and December. June is the rainy season in most of Japan and November is foliage season, which also affect crowds.",
      qJa: "いつ行くと日本は空いていますか？",
      aJa: "祝日データで見ると、2027年に連休が最も少ないのは6月と11月（日本も台湾も3日以上の連休なし）、次いで7月・9月（日本の海の日・敬老の日の連休のみ）です。最も混みやすいのは2月（台湾の旧正月7連休と和平記念日の連休）で、台湾と日本の休みが重なるのは1月・5月・10月・12月です。6月は多くの地域で梅雨、11月は紅葉シーズンなので、その影響も加わります。",
      source: CAO_HOLIDAY,
    },
    {
      q: "日本黃金週跟台灣連假重疊嗎？2027 年呢？",
      a: "2027 年重疊 2 天：日本黃金週是 5/1（六）～5/5（三）共 5 天，台灣勞動節連假是 4/30（五）～5/2（日），只有 5/1～5/2 重疊。同年日本 4/29 昭和の日是單獨一天（星期四）。另外 10/9～10/11 台灣國慶連假跟日本スポーツの日連休完全重疊。台灣 2027 年的日期取自人事行政總處公布的辦公日曆。",
      qEn: "Does Japan's Golden Week overlap with Taiwan's long weekends? What about 2027?",
      aEn: "In 2027 they overlap by 2 days: Japan's Golden Week runs Sat May 1 to Wed May 5 (5 days), while Taiwan's Labor Day weekend is Fri Apr 30 to Sun May 2, so only May 1–2 coincide. Showa Day (Apr 29, Thursday) stands alone. Separately, Taiwan's National Day weekend (Oct 9–11) fully overlaps Japan's Sports Day weekend. Taiwan's 2027 dates come from the calendar published by the Directorate-General of Personnel Administration.",
      qJa: "ゴールデンウィークは台湾の連休と重なりますか？（2027年）",
      aJa: "2027年は2日重なります。日本のゴールデンウィークは5/1（土）〜5/5（水）の5連休、台湾の労働節の連休は4/30（金）〜5/2（日）で、5/1〜5/2だけが重なります。昭和の日（4/29・木）は単独の休みです。また、10/9〜10/11は台湾の国慶節の連休と日本のスポーツの日の連休が完全に重なります。台湾の日付は人事行政総処が公表した執務カレンダーにもとづきます。",
      source: DGPA,
    },
    {
      q: "2027 年日本盂蘭盆（お盆）是哪幾天？",
      a: "お盆是各公司的慣例休假，不是法定假日，約 8/13～16。2027 年 8/13 是星期五，所以約 8/13（五）～8/16（一）連休 4 天；實際放幾天各公司不同。",
      qEn: "When is Obon in Japan in 2027?",
      aEn: "Obon is a company custom, not a statutory holiday, usually around Aug 13–16. In 2027 Aug 13 is a Friday, so it makes a roughly 4-day break from Fri Aug 13 to Mon Aug 16; the actual days off vary by company.",
      qJa: "2027年のお盆休みはいつですか？",
      aJa: "お盆休みは法律で決まった祝日ではなく、会社ごとの慣習で、8/13〜16ごろです。2027年は8/13が金曜日なので、8/13（金）〜8/16（月）の4連休になる会社が多いと考えられます。実際の休みは会社によって違います。",
    },
    {
      q: "台灣 2027 年有幾個 3 天以上的連假？",
      a: "9 個：開國紀念日（1/1～1/3）、春節（2/4～2/10，7 天）、和平紀念日（2/27～3/1）、兒童節＋清明（4/3～4/6，4 天）、勞動節（4/30～5/2）、國慶日（10/9～10/11）、光復節（10/23～10/25）、行憲紀念日（12/24～12/26）、跨年（12/31～2028/1/2）。端午（6/9）、中秋（9/15）、教師節落在平日，沒有連假。日期取自人事行政總處 2026-05-21 公布的辦公日曆，請以官方為準。",
      qEn: "How many long weekends does Taiwan have in 2027?",
      aEn: "Nine of three days or more: Founding Day (Jan 1–3), Lunar New Year (Feb 4–10, 7 days), Peace Memorial Day (Feb 27 – Mar 1), Children's Day + Tomb Sweeping Day (Apr 3–6, 4 days), Labor Day (Apr 30 – May 2), National Day (Oct 9–11), Retrocession Day (Oct 23–25), Constitution Day (Dec 24–26) and the New Year weekend (Dec 31 – Jan 2, 2028). Dragon Boat (Jun 9), Mid-Autumn (Sep 15) and Teachers' Day fall midweek, so there is no long weekend. The dates come from the calendar published on 21 May 2026; confirm against the official notice.",
      qJa: "台湾の2027年の連休はいつですか？",
      aJa: "3日以上の連休は9回です：開国記念日（1/1〜1/3）、旧正月（2/4〜2/10の7連休）、和平記念日（2/27〜3/1）、児童節＋清明節（4/3〜4/6の4連休）、労働節（4/30〜5/2）、国慶節（10/9〜10/11）、光復節（10/23〜10/25）、行憲記念日（12/24〜12/26）、年またぎ（12/31〜2028/1/2）。端午節（6/9）・中秋節（9/15）・教師節は平日のため連休になりません。日付は2026年5月21日に公表された執務カレンダーにもとづきます。",
      source: DGPA,
    },
    {
      q: "日本黃金週是哪幾天？",
      a: "4/29 昭和の日、5/3 憲法記念日、5/4 みどりの日、5/5 こどもの日，這四個是祝日法規定的固定日期（截至 2026-12）。放幾天連假要看這幾天落在星期幾，選年份就能看到。",
      qEn: "Which days make up Golden Week in Japan?",
      aEn: "Apr 29 (Showa Day), May 3 (Constitution Memorial Day), May 4 (Greenery Day) and May 5 (Children's Day) are fixed by the holiday law (as of Dec 2026). How long the break lasts depends on which weekdays they fall on; pick a year to see it.",
      qJa: "ゴールデンウィークは何日から何日までですか？",
      aJa: "4月29日（昭和の日）、5月3日（憲法記念日）、5月4日（みどりの日）、5月5日（こどもの日）は、祝日法で日付が決まっています（2026年12月時点）。何連休になるかは、これらが何曜日にあたるかで変わります。年を選ぶと確認できます。",
      source: CAO_HOLIDAY,
    },
    {
      q: "振替休日是什麼？",
      a: "祝日剛好是星期日時，往後最近一個不是祝日的日子補放假，就是振替休日。前後都是祝日的平日也會變成「國民の休日」（依祝日法，截至 2026-12）。",
      qEn: "What is a substitute holiday (furikae kyujitsu)?",
      aEn: "When a national holiday falls on a Sunday, the next day that is not a holiday becomes a day off. A weekday between two holidays also becomes a Citizens' Holiday (Act on National Holidays, as of Dec 2026).",
      qJa: "振替休日とは何ですか？",
      aJa: "祝日が日曜日にあたるとき、その後の最初の祝日でない日が休みになる制度です。また、前日と翌日がどちらも祝日の平日は「国民の休日」になります（祝日法、2026年12月時点）。",
      source: CAO_HOLIDAY,
    },
    {
      q: "年末年始、盂蘭盆算法定假日嗎？",
      a: "不算。年末年始（12/29～1/3）是官廳的慣例休假，盂蘭盆（約 8/13～16）是各公司的慣例，都不是法定祝日；商店、景點的休息日各家不同，請看官網。",
      qEn: "Are the New Year break and Obon statutory holidays?",
      aEn: "No. The New Year break (Dec 29 – Jan 3) is a government-office custom and Obon (around Aug 13–16) is a company custom. Neither is a national holiday; shop and attraction closing days vary, so check their official sites.",
      qJa: "年末年始やお盆は、法律で決まった休みですか？",
      aJa: "いいえ。年末年始（12/29〜1/3）は官公庁の慣例の休みで、お盆（8/13〜16ごろ）は会社ごとの慣例です。どちらも国民の祝日ではありません。お店や観光施設の休業日はそれぞれ違うので、公式サイトでご確認ください。",
    },
    {
      q: "春分、秋分是哪一天？",
      a: "祝日法只寫「春分日」「秋分日」，實際日期每年由官方公布。工具用 1980–2099 年有效的近似公式算，2026、2027 年已對照內閣府公布的日期，支援 2022–2099 年。",
      qEn: "When are the vernal and autumnal equinox holidays?",
      aEn: "The law only says \"vernal equinox\" and \"autumnal equinox\"; the dates are officially announced each year. The tool uses an approximation valid for 1980–2099 and the 2026 and 2027 dates were checked against the Cabinet Office list; it supports 2022–2099.",
      qJa: "春分の日・秋分の日はいつですか？",
      aJa: "祝日法には「春分日」「秋分日」としか書かれておらず、実際の日付は毎年、国立天文台の発表をもとに決まります。このツールは1980〜2099年で使える近似式で計算していて、2026年と2027年は内閣府が公表した日付と照合済みです（対応は2022〜2099年）。",
      source: CAO_HOLIDAY,
    },
  ],
  "plug-check": [
    {
      q: "吹風機可以帶去日本用嗎？",
      a: "可以用，但會比較弱：台灣 110V 的吹風機插日本 100V，功率剩約 83%（1,200W 變約 1,000W），風力與熱度略低。標 220–240V 的不要直接插。三孔插頭要帶轉接頭，因為日本插座多是兩孔。",
      qEn: "Can I take a hair dryer to Japan?",
      aEn: "Yes, but it will be weaker: a 110V dryer on Japan's 100V runs at about 83% power (1,200W becomes roughly 1,000W). Do not plug in one rated for 220–240V. A three-pin plug needs an adapter because most Japanese sockets have two holes.",
      qJa: "日本のドライヤーは台湾で使えますか？",
      aJa: "使えますが熱くなりやすいです。100V用を台湾の110Vで使うと出力が約121%（1,200Wなら約1,450W）になります。「海外対応」「100–240V」表示のものが安心です。",
      source: METI_FREQ,
    },
    {
      q: "電鍋、電子鍋可以帶去日本嗎？",
      a: "110V 的電鍋可以用，但功率剩約 83%，煮得比較久、水量要自己抓；插頭多半是三孔，需要轉接頭。日本一般插座標示 15A（約 1,500W），不要同時插其他大功率電器。",
      qEn: "Can I take a rice cooker to Japan?",
      aEn: "A 110V cooker works but runs at about 83% power, so it cooks slower and you will need to judge the water yourself; most have a three-pin plug and need an adapter. A Japanese outlet is usually rated 15A (about 1,500W), so avoid running other high-power appliances on it.",
      qJa: "日本の炊飯器は台湾で使えますか？",
      aJa: "電圧が約10%高くなり、出力は約121%になります。IH式などマイコン制御の炊飯器は電圧の違いで誤作動・故障することがあるため、「海外対応」モデルをおすすめします。",
      source: METI_FREQ,
    },
    {
      q: "日本插座是幾孔？台灣的三孔插頭可以插嗎？",
      a: "日本的插座多是兩孔扁插（A 型），台灣的兩孔扁插頭可以直接插；三孔（有圓形接地腳的 B 型）插頭插不進兩孔插座，要帶三轉二轉接頭。",
      qEn: "What sockets does Japan use? Will my three-pin plug fit?",
      aEn: "Most Japanese sockets are two flat holes (type A), so a Taiwanese two-flat-pin plug fits directly. A three-pin plug with a round ground pin (type B) will not go into a two-hole socket; bring a 3-to-2 adapter.",
      qJa: "台湾のコンセントの形は日本と同じですか？",
      aJa: "台湾のコンセントは日本と同じ平行2ピン（A型）で、日本のプラグはそのまま差せます。アース付きの3本足（B型）のコンセントもあるため、アース付きプラグも使えます。",
    },
    {
      q: "日本的電壓是多少？",
      a: "日本一般家庭是 100V，頻率東日本（東京、仙台）50Hz、西日本（大阪、福岡）60Hz，台灣是 110V／60Hz。",
      qEn: "What is the voltage in Japan?",
      aEn: "Japanese homes run on 100V, at 50Hz in eastern Japan (Tokyo, Sendai) and 60Hz in western Japan (Osaka, Fukuoka). Taiwan is 110V/60Hz.",
      qJa: "台湾の電圧は何ボルトですか？",
      aJa: "台湾の家庭用は110V・60Hzです（日本は100V・東日本50Hz／西日本60Hz）。",
      source: METI_FREQ,
    },
    {
      q: "台灣的電器可以在日本用嗎？",
      a: "台灣是 110V／60Hz，日本是 100V（東日本 50Hz、西日本 60Hz）。電壓差 5% 內正常，10% 內可用，但電熱器具的功率跟電壓平方成正比，110V 電器插日本 100V 大約只剩 83% 的功率。",
      qEn: "Can Taiwanese appliances be used in Japan?",
      aEn: "Taiwan is 110V/60Hz and Japan is 100V (50Hz in the east, 60Hz in the west). A voltage difference within 5% is normal and within 10% is usable, but a heating appliance's power scales with the square of the voltage: a 110V appliance on Japan's 100V gets about 83% of its power.",
      qJa: "日本の家電は台湾で使えますか？",
      aJa: "台湾は110V・60Hz、日本は100V（東日本50Hz・西日本60Hz）で、日本のプラグ（A型）はそのまま差せます。日本の100V用の家電を台湾の110Vで使うと電圧は約10%高くなり、ドライヤーなどの電熱機器は出力が約121%になります。スマホやノートPCの充電器のように100〜240V対応のものは、そのまま使えます。",
    },
    {
      q: "日本的電源頻率是 50Hz 還是 60Hz？",
      a: "兩種都有：東日本 50Hz、西日本 60Hz，大致以新潟縣糸魚川到靜岡縣一帶為界。",
      qEn: "Is Japan's power 50Hz or 60Hz?",
      aEn: "Both: 50Hz in eastern Japan and 60Hz in western Japan, with the dividing line running roughly from Itoigawa in Niigata Prefecture to the Shizuoka area.",
      qJa: "日本の電源の周波数は50Hzと60Hzのどちらですか？",
      aJa: "両方あります。東日本は50Hz、西日本は60Hzで、おおよそ新潟県の糸魚川から静岡県のあたりが境です。",
    },
    {
      q: "手機、筆電的充電器去日本要帶變壓器嗎？",
      a: "多半不用。這類充電器常標 100–240V，只要插頭插得進去就能用，最好看一下充電器上的標示。",
      qEn: "Do phone and laptop chargers need a transformer in Japan?",
      aEn: "Usually not. These chargers are often marked 100–240V, so they work as long as the plug fits; check the label on the charger.",
      qJa: "スマホやノートPCの充電器は、変圧器が必要ですか？",
      aJa: "たいていは不要です。こうした充電器は「100–240V」と表示されていることが多く、プラグの形が合えばそのまま使えます。充電器の表示を確認してください。",
    },
    {
      q: "吹風機、電棒夾能帶去日本嗎？",
      a: "高瓦數電熱器具出國前請看說明書或問廠商。工具用的是電壓差的經驗法則，不是安規認證。",
      qEn: "Can I take a hair dryer or curling iron to Japan?",
      aEn: "For high-wattage heating appliances, read the manual or ask the manufacturer before you travel. The tool uses a voltage-difference rule of thumb, not a safety certification.",
      qJa: "ドライヤーやヘアアイロンは持っていけますか？",
      aJa: "消費電力の大きい電熱機器は、出発前に取扱説明書で確認するか、メーカーに問い合わせてください。このツールは電圧差の経験則で判定するもので、安全規格の認証ではありません。",
    },
  ],
  timestamp: [
    {
      q: "Unix 時間戳記是什麼？",
      a: "從 1970-01-01 00:00:00 UTC 起算的秒數；JavaScript 用毫秒。工具可以在時間戳記跟日期之間互換，顯示 UTC、台北、東京時間、ISO 8601 與幾小時前。",
    },
    {
      q: "時間戳記是秒還是毫秒，怎麼分？",
      a: "目前（2026 年）的時間戳記，秒是 10 位數、毫秒是 13 位數。工具兩種都支援。",
    },
    {
      q: "日期字串沒寫時區，會當哪個時區？",
      a: "當台北時間（+08:00）。要指定時區請寫成 2026-11-29T08:00:00Z 或 +09:00 這種格式。",
    },
    {
      q: "輸入的內容會被送出去嗎？",
      a: "不會，全部在你的瀏覽器裡計算。",
    },
    {
      q: "Base64 解碼中文會亂碼怎麼辦？",
      a: "工具一律把 Base64 當 UTF-8 文字處理，中文不會變亂碼；解出來不是有效 UTF-8（例如圖片的 Base64）會直接告訴你。也支援 URL-safe 的寫法。",
      source: RFC4648,
    },
    {
      q: "JWT 解碼會驗證簽章嗎？",
      a: "不會。工具只把 header 和 payload 解開來看，看到「還沒過期」不代表 token 是真的、沒被改過。header 與 payload 只是 Base64url 編碼，任何人都讀得到，不要把秘密放進去。",
      source: RFC7519,
    },
    {
      q: "JWT 的 exp 怎麼看？",
      a: "exp 是 Unix 秒數的到期時間。工具會把它轉成台北時間，並判斷現在是否過期。",
      source: RFC7519,
    },
    {
      q: "貼上的 JWT 或文字會被上傳嗎？",
      a: "不會，全部在瀏覽器本機運算。不過正式環境的 token 還是用完就換比較保險。",
    },
    {
      q: "*/5 * * * * 是什麼意思？",
      a: "每 5 分鐘執行一次。cron 的 5 個欄位依序是 分、時、日、月、週，貼上表達式，工具會翻成白話並列出接下來 5 次的執行時間。",
    },
    {
      q: "Cron 支援哪些寫法？",
      a: "標準 5 欄：*、*/n、範圍 a-b、清單 a,b、月份與星期的英文縮寫（週日可寫 0 或 7），以及 @yearly、@monthly、@weekly、@daily、@hourly。不支援 6 欄（含秒）或 Quartz 的 L、W、#。",
    },
    {
      q: "「日」跟「週」同時設定，是兩個都要符合嗎？",
      a: "不是。依 Vixie cron 的慣例，兩個欄位都有限制時，任一個符合就會執行。",
    },
    {
      q: "Cron 的時間是哪個時區？",
      a: "排程實際跑在哪個時區，要看那台機器或服務的設定。工具提供台北、東京、UTC 三種時區來換算（這三個都沒有夏令時間），不會連線到任何排程。",
    },
  ],
  "power-cost": [
    {
      q: "家裡電腦 24 小時開機，一年電費多少？",
      a: "耗電瓦數 × 24 × 365 ÷ 1000 = 一年用電度數，再乘上每度電價。例如平均 50W 的電腦，一年約 438 度。工具讓你填瓦數跟電價直接算出一年的電費。",
    },
    {
      q: "電價要填多少？",
      a: "台電是累進電價、夏月跟非夏月不同，所以讓你自己填。拿最近一期帳單的「總金額 ÷ 用電度數」最準。",
    },
    {
      q: "耗電瓦數怎麼知道？",
      a: "建議用插座電表實際量，閒置跟滿載差很多。",
    },
    {
      q: "自己架站一定比租 VPS 省嗎？",
      a: "工具會把電費跟 VPS 費用並排比較，但電費以外還有成本：要自己顧停電、斷網、硬體壞掉。",
    },
  ],
  vram: [
    {
      q: "跑一個 7B 的 LLM 要多少 VRAM？",
      a: "權重 = 參數量 × 量化平均位元數 ÷ 8，7B 以 4-bit 估約 3.5 GB；再加 KV cache（隨 context 長度增加）和約 0.8 GB 的執行環境開銷。選顯存、量化、context，工具直接算出總量。",
    },
    {
      q: "KV cache 佔多少顯存？",
      a: "KV cache = 2 × 層數 × KV head 數 × head 維度 × context 長度 × 2 bytes（FP16），context 越長越大。",
    },
    {
      q: "工具用的模型架構數字從哪來？",
      a: "取自各模型公開的 config.json。",
    },
    {
      q: "這是估算還是實測？",
      a: "是用公式估算，不是實測；實際用量以你跑的程式為準。",
    },
  ],
  "kanji-jp": [
    {
      q: "「發」的日文漢字怎麼寫？怎麼唸？",
      a: "寫成「発」，音讀ハツ・ホツ，例詞「出発（しゅっぱつ）」是「出發」。「發」是台灣繁體字形，「発」是日本常用漢字表的新字體。",
      qEn: "How is 發 written and read in Japanese?",
      aEn: "It is written 発 and read ハツ or ホツ (on'yomi); for example 出発 (しゅっぱつ) means departure. 發 is the Traditional Chinese form and 発 is the simplified form in Japan's Jōyō Kanji List.",
      source: BUNKA_JOYO,
    },
    {
      q: "台灣跟日本寫法不同的漢字有哪些？",
      a: "常見的有：學→学、國→国、會→会、體→体、鐵→鉄、點→点、變→変、讀→読、驛→駅、號→号、臺→台、灣→湾、圓→円。工具收了 200 多組，其中常見 100 字可以點選看讀音跟例詞。",
      qEn: "Which characters are written differently in Taiwan and Japan?",
      aEn: "Common ones include 學→学, 國→国, 會→会, 體→体, 鐵→鉄, 點→点, 變→変, 讀→読, 驛→駅, 號→号, 臺→台, 灣→湾 and 圓→円. The tool covers 200+ pairs, and 100 common ones can be tapped to see readings and example words.",
      source: BUNKA_JOYO,
    },
    {
      q: "為什麼日本的漢字跟繁體中文寫法不一樣？",
      a: "戰後日本公布當用漢字（1946）與字體表（1949），把一部分字形簡化，後來改為常用漢字表（1981，2010 年修訂）；台灣則維持傳統字形，所以像「學／学」、「發／発」會不一樣。簡體中文又是另一套簡化，例如「发」，跟日本的「発」也不同。",
      qEn: "Why are Japanese kanji different from Traditional Chinese?",
      aEn: "After the war Japan announced the Tōyō Kanji list (1946) and its character forms (1949), simplifying some shapes; this became the Jōyō Kanji List (1981, revised 2010). Taiwan kept the traditional forms, so pairs like 學/学 and 發/発 differ. Simplified Chinese is a separate simplification (for example 发), different from Japan's 発.",
      source: BUNKA_JOYO,
    },
    {
      q: "「學」的日文漢字怎麼寫？",
      a: "寫成「学」。同類的還有「發→発」。工具收的是台灣繁體跟日本常用漢字寫法不同的字，200 多組，貼上文字就會換。",
      qEn: "How is 學 written in Japanese?",
      aEn: "It is written 学, like 發→発. The tool holds 200+ pairs of Taiwan Traditional forms that differ from Japan's standard kanji; paste text and it converts.",
    },
    {
      q: "為什麼有些字沒有被換？",
      a: "一個字在日文有好幾種對應、要看意思的（例如「著／着」「預／予」），為了避免換錯就不收。",
      qEn: "Why are some characters not converted?",
      aEn: "Characters with several Japanese equivalents that depend on meaning (for example 著/着 or 預/予) are left out to avoid wrong swaps.",
    },
    {
      q: "把中文換成日文漢字，就是翻譯了嗎？",
      a: "不是，這只是字形對照：「車站」換完還是「車站」，日文會說「駅」。",
      qEn: "Does converting to Japanese kanji translate the text?",
      aEn: "No, it only compares character shapes: 車站 stays 車站, while the Japanese word is 駅.",
    },
    {
      q: "N5 漢字卡片的學習進度存在哪？",
      a: "只存在你的瀏覽器裡，不會上傳。卡片收的是 N5 範圍常見漢字的主要讀法，不是全部讀法。",
      qEn: "Where is my N5 card progress stored?",
      aEn: "Only in your browser; nothing is uploaded. The cards list the main readings of common N5 kanji, not every reading.",
    },
  ],
  "ai-crawlers": [
    {
      q: "怎麼知道我的網站有沒有擋 GPTBot、ClaudeBot？",
      a: "輸入網域，工具會讀它的 robots.txt，列出 GPTBot、ClaudeBot、Google-Extended 等 AI 爬蟲跟搜尋引擎能不能抓，並順便看有沒有 llms.txt。",
    },
    {
      q: "robots.txt 擋了，AI 爬蟲就一定進不來嗎？",
      a: "不一定。robots.txt 是君子協定，只有守規矩的爬蟲會照做；Cloudflare 之類的防火牆另外擋的話，這個工具看不出來。",
    },
    {
      q: "怎麼知道 log 裡的 User-Agent 是誰？",
      a: "貼上那串 User-Agent，工具判斷是瀏覽器、搜尋引擎、AI 爬蟲還是其他機器人。",
    },
    {
      q: "查詢的網域會被記錄嗎？",
      a: "不會。由網站伺服器去讀你輸入網域的 robots.txt（不收 IP、不連內網），同一個網域 10 分鐘內只抓一次，不記錄誰查了什麼。",
    },
  ],
  csp: [
    {
      q: "CSP 的 unsafe-inline 為什麼有風險？",
      a: "script-src 加了 'unsafe-inline'，XSS 注入的行內腳本照樣會被放行，CSP 就幾乎擋不到東西。寫成 *、整個 https:，或沒加路徑的公共 CDN，也有同樣的問題。",
    },
    {
      q: "工具說沒有風險，代表我的 CSP 安全嗎？",
      a: "不代表。工具只看「寫法」，不會連線檢查網址是否存在，也不知道你的網站實際載入了什麼。",
    },
    {
      q: "要怎麼安全地收緊 CSP？",
      a: "先用 Content-Security-Policy-Report-Only 收違規報告、把誤擋的來源補進去，再切成會真的擋的正式標頭。框架（例如 Next.js 的行內腳本）有時必須先接受某些寫法。",
    },
    {
      q: "貼上的 CSP 會被送出去嗎？",
      a: "不會，全部在你的瀏覽器裡比對。",
    },
    {
      q: "Cloudflare Tunnel 的 ingress 最後一條要寫什麼？",
      a: "有 ingress 的設定檔必須以 catch-all 規則（沒有 hostname 也沒有 path）收尾，不然 cloudflared 會報錯。",
      source: CF_TUNNEL,
    },
    {
      q: "Tunnel 的 hostname 可以用萬用字元嗎？",
      a: "可以，但官方只支援開頭的 *.example.com，不能寫在中間。",
      source: CF_TUNNEL,
    },
    {
      q: "warp-routing 還能用嗎？",
      a: "cloudflared 2023.9.0 起不再支援 config.yml 裡的 warp-routing。",
      source: CF_TUNNEL,
    },
    {
      q: "怎麼在機器上驗證 Tunnel 設定？",
      a: "執行 cloudflared tunnel ingress validate；要看某個網址會比對到第幾條規則，用 cloudflared tunnel ingress rule https://你的網址。",
      source: CF_TUNNEL,
    },
    {
      q: "Windows 工作排程器的工作為什麼跑 3 天就自己停了？",
      a: "XML 裡沒有寫 ExecutionTimeLimit 時，預設是 72 小時，到了就會被停止（手動「執行」不受這個限制）。常駐的程式要設成 PT0S（不限時間）。",
      qEn: "Why does my Task Scheduler task stop by itself after 3 days?",
      aEn: "When ExecutionTimeLimit is missing from the XML, the default is 72 hours, and the task is stopped when it is reached (running it manually is not subject to the limit). Long-running programs need PT0S (no limit).",
      source: MS_TASK,
    },
    {
      q: "怎麼取得工作排程器的 XML？",
      a: "在工作排程器裡對工作按右鍵選「匯出」，或用命令列執行 schtasks /query /tn \"工作名稱\" /xml，把輸出貼進工具。",
      qEn: "How do I get a task's XML?",
      aEn: "In Task Scheduler, right-click the task and choose Export, or run schtasks /query /tn \"TaskName\" /xml on the command line, and paste the output into the tool.",
    },
    {
      q: "RestartOnFailure 的 Interval、Count 有什麼範圍？",
      a: "依微軟文件，Interval 要在 1 分鐘到 31 天之間，Count 是 1 到 255 的整數；超出範圍工具會標成錯誤。",
      qEn: "What range do RestartOnFailure's Interval and Count accept?",
      aEn: "According to Microsoft's documentation, Interval must be between 1 minute and 31 days and Count an integer from 1 to 255; the tool flags anything outside that as an error.",
      source: MS_TASK,
    },
    {
      q: "貼上的 XML 會被上傳嗎？",
      a: "不會，全部在你的瀏覽器裡解析。工具只做解讀，不會改動你的工作。",
      qEn: "Is the XML I paste uploaded?",
      aEn: "No. It is parsed entirely in your browser, and the tool only explains it; it never changes your tasks.",
    },
    {
      q: "PowerShell 腳本的中文變亂碼、出現「字串沒有結束字元」是為什麼？",
      a: "Windows 內建的 PowerShell 5.1 讀沒有 BOM 的檔案時不會猜 UTF-8，而是用系統語系，繁體中文 Windows 就是 Big5。UTF-8 的中文被當 Big5 讀會拆錯位，引號被吃掉，就出現這類跟程式邏輯無關的錯誤。",
    },
    {
      q: "怎麼修？",
      a: "把檔案存成「UTF-8 with BOM」：檔案最前面多 3 個 byte（EF BB BF），PowerShell 5.1 看到就知道是 UTF-8。工具可以檢查有沒有 BOM，並一鍵補上。",
    },
    {
      q: "PowerShell 7 也有這個問題嗎？",
      a: "沒有，PowerShell 7（pwsh）預設就是 UTF-8。但很多排程工作、舊伺服器還是用 5.1 跑。",
    },
    {
      q: "補 BOM 會改動腳本內容嗎？",
      a: "不會，只是在最前面加 3 個 byte，不改動任何一個字。檔案只在你的瀏覽器裡讀，不會上傳。",
    },
    {
      q: "升級 Tailwind v4 之後顏色不見了，為什麼？",
      a: "v4 把「方括號裡直接放 CSS 變數」的簡寫拿掉，改成小括號，例如 bg-(--accent)。舊寫法不會報錯，而是編譯成無效的 CSS，瀏覽器直接忽略，元素就像透明。",
    },
    {
      q: "Tailwind v4 的 CSS 變數要怎麼寫？",
      a: "用小括號：bg-(--accent)、text-(--muted)。方括號留給真正的字面值，例如 w-[1px]、text-[13px]，工具不會動它們。",
    },
    {
      q: "工具怎麼修？",
      a: "貼上程式碼，找出方括號變數寫法，一鍵改成小括號。",
    },
    {
      q: "貼上的程式碼會上傳嗎？",
      a: "不會，全部在你的瀏覽器裡比對。",
    },
  ],
  metar: [
    {
      q: "METAR 是什麼？",
      a: "機場的例行天氣電報，通常每半小時一次，全世界用同一套寫法：風、能見度、天氣、雲、氣溫露點、氣壓。貼上電報，工具逐欄翻成白話。",
      source: NOAA_METAR,
    },
    {
      q: "METAR 的 VFR、IFR 怎麼分？",
      a: "工具用常見的標準：能見度 1／3／5 英里、雲幕 500／1,000／3,000 呎分成 LIFR、IFR、MVFR、VFR。",
    },
    {
      q: "可以拿 METAR 翻譯結果做飛行決策嗎？",
      a: "不行。這只是方便閱讀的翻譯，不能拿來做飛行決策。",
    },
    {
      q: "解碼用 AI 嗎？資料哪來的？",
      a: "不用 AI，是純規則比對，結果一定跟電報對得上，看不懂的欄位會原樣標出來。「載入」的資料來自 NOAA 航空氣象中心，5 分鐘內只抓一次。",
      source: NOAA_METAR,
    },
    {
      q: "轉頻碼 7700 代表什麼？",
      a: "7700 代表緊急狀況。7500 是劫機、7600 是無線電通訊失效，這三個是 ICAO 標準，全世界通用。",
      source: FAA_AIM,
    },
    {
      q: "轉頻碼 1200 是什麼意思？",
      a: "1200 是美國、加拿大目視飛行（VFR）使用的代碼。其他國家的用法不一定相同，請看當地航空資料（AIP）。",
      source: FAA_AIM,
    },
    {
      q: "轉頻碼 7400 是什麼？",
      a: "7400 是美國用於失去控制連結的無人機。",
      source: FAA_AIM,
    },
    {
      q: "飛機雷達上的 4 位數是什麼？",
      a: "是應答機（transponder）回報給二次雷達的轉頻碼，管制員靠它分辨每一架飛機。每一位只會是 0～7，一共 4,096 個；大多數是臨時指派、本身沒有意義，只有少數代碼有固定用途。",
    },
  ],
  "airport-to-city": [
    {
      q: "日本哪個機場離市區最近？",
      a: "福岡機場最近：搭地下鐵到博多約 5 分鐘、到天神約 11 分鐘。羽田到東京站約 30 分鐘，那霸到縣廳前單軌約 10～12 分鐘；成田離東京較遠，最快的 N'EX 約 53 分鐘。",
      qEn: "Which airport in Japan is closest to the city?",
      aEn: "Fukuoka: the subway reaches Hakata in about 5 minutes and Tenjin in about 11. Haneda is about 30 minutes to Tokyo Station and Naha is about 10 to 12 minutes by monorail to Kencho-mae. Narita is farther, about 53 minutes at best on the N'EX.",
      source: { label: "Fukuoka Airport: access", url: "https://www.fukuoka-airport.jp/access/" },
    },
    {
      q: "成田和羽田到東京市區差多少？",
      a: "羽田官方標示到東京站約 30 分鐘、品川約 15 分鐘；成田到東京站最快約 53 分鐘（JR 成田特快），到日暮里最快約 36 分鐘（京成 Skyliner）。",
      qEn: "How much closer is Haneda to central Tokyo than Narita?",
      aEn: "The Haneda guide gives about 30 minutes to Tokyo Station and about 15 to Shinagawa; from Narita it is about 53 minutes to Tokyo Station at best on the JR Narita Express, or about 36 minutes to Nippori on the Keisei Skyliner.",
      source: { label: "Tokyo International Airport (Haneda): access by train and monorail", url: "https://tokyo-haneda.com/access/train/" },
    },
    {
      q: "落地後入境審查加領行李要預留多久？",
      a: "機場官方沒有公布固定時間，這個工具也不寫分鐘數。排隊時間看同時落地的班機數，要接下一段交通的話請多留一些緩衝，出發前可先用 Visit Japan Web 填好資料。",
      qEn: "How long should I allow for immigration and baggage claim after landing?",
      aEn: "Airports do not publish a fixed time and this tool does not give a number. The queue depends on how many flights land at once, so leave extra buffer for your next leg and fill in Visit Japan Web beforehand.",
      source: { label: "Visit Japan Web (Digital Agency)", url: "https://www.digital.go.jp/policies/visit_japan_web" },
    },
    {
      q: "這裡的時間和票價準嗎？",
      a: "都是概算。羽田的所要時間來自羽田機場官網、新千歲來自 JR 北海道、中部來自名古屋市觀光官網；有些票價是整理自乘換案內，來源不一致時寫成範圍，每張卡片都附官方來源與更新日，搭乘前請以鐵道公司公告為準。",
      qEn: "How accurate are the times and fares here?",
      aEn: "They are approximate. Haneda times come from the airport's site, New Chitose from JR Hokkaido and Chubu from the Nagoya city tourism site; some fares are compiled from transit searches and shown as a range when sources disagree. Every card links its official source and shows the update date, so check the operator before you ride.",
    },
  ],
  "airport-distance": [
    {
      q: "台灣 10 點起飛，日本幾點到？",
      a: "以高雄飛福岡為例：台灣 10:00 起飛、粗估飛 2 小時多，日本比台灣快 1 小時，大約 13:00 出頭抵達（日本時間）。頁面最上面的「幾點到」選好出發與目的地機場、輸入起飛時間，就直接算出降落當地時間，跨午夜會標「隔天」。飛行時間是估算，實際以航空公司時刻表為準。",
      qEn: "If I leave Taiwan at 10:00, what time do I land in Japan?",
      aEn: "For example, Kaohsiung to Fukuoka: leave at 10:00 Taiwan time, the flight is roughly two and a half hours by estimate, and Japan is 1 hour ahead of Taiwan, so you land a little after 13:00 Japan time. Use the \"What time do I land?\" box at the top of the page: pick the airports, enter the departure time, and it shows the local arrival time, with a next-day flag when you cross midnight. Flight time is an estimate; the airline's timetable is what counts.",
    },
    {
      q: "台灣跟日本差幾小時？要調時差嗎？",
      a: "日本比台灣快 1 小時，兩地都沒有夏令時間：台灣中午 12:00，日本是下午 1:00。機票上的起降時間都是當地時間，不用自己再加減；只有想自己推算幾點到時才需要這 1 小時。",
      qEn: "What is the time difference between Taiwan and Japan?",
      aEn: "Japan is 1 hour ahead of Taiwan, and neither has daylight saving time: 12:00 noon in Taiwan is 1:00 pm in Japan. Times on a ticket are already local, so you only need the 1 hour when working out the arrival time yourself.",
    },
    {
      q: "兩個機場之間的距離怎麼查？",
      a: "輸入兩個機場代碼（IATA），工具算出大圓距離（球面近似）。機場座標來自 OurAirports 的開放資料，只收有定期航班的大、中型機場。",
      source: OURAIRPORTS,
    },
    {
      q: "飛行時間是怎麼估的？",
      a: "用 800 km/h 的巡航速度加 30 分鐘起降時間粗估。實際會因風向、航路差不少，往東飛通常比較快。",
    },
    {
      q: "怎麼算降落地幾點到、隔不隔天？",
      a: "輸入起飛當地時間，工具加上飛行時間，再換成降落地的時區。時區用瀏覽器內建的 IANA 資料，美國、歐洲、澳洲的夏令時間會依日期自動換算；台灣、日本、韓國沒有夏令時間。",
    },
  ],
  "taiwan-fukuoka": [
    {
      q: "台灣到福岡有哪些直飛班機？",
      a: "工具列出今天台灣各機場跟福岡之間的直飛班機、時間與狀態，資料來自福岡空港官網的航班看板。",
      qJa: "台湾から福岡への直行便にはどんな便がありますか？",
      aJa: "今日の台湾の各空港と福岡空港を結ぶ直行便の一覧を、時刻と運航状況つきで表示します。データは福岡空港の公式サイトの運航情報です。",
    },
    {
      q: "班機資料多久更新一次？",
      a: "每 3 分鐘更新一次。延誤、取消以航空公司公告為準。",
      qJa: "運航情報はどのくらいの頻度で更新されますか？",
      aJa: "3分ごとに更新されます。遅延・欠航は各航空会社の発表が優先されます。",
    },
    {
      q: "聯營（共用班號）航班會重複列嗎？",
      a: "不會，同一班不同代碼的聯營航班只列主航班。",
      qJa: "共同運航便は重複して表示されますか？",
      aJa: "いいえ。同じ便に複数の便名がつく共同運航便は、運航する便だけを載せています。",
    },
  ],
  "fukuoka-weather": [
    {
      q: "福岡現在幾度？跟高雄差幾度？",
      a: "工具並排顯示福岡跟高雄現在的氣溫，算出溫差，並依未來幾天的預報建議要帶什麼衣服。",
      qJa: "福岡はいま何度？高雄（台湾）と何度違いますか？",
      aJa: "福岡と高雄の現在の気温を並べて表示し、その差を計算します。あわせて、これから数日の予報にもとづいて、何を着ていけばよいかの目安も出します。",
      qEn: "What is the temperature in Fukuoka right now, and how does it compare with Kaohsiung?",
      aEn: "The tool shows the current temperatures in Fukuoka and Kaohsiung side by side, works out the difference, and suggests what to pack based on the next few days' forecast.",
    },
    {
      q: "天氣資料多久更新？",
      a: "現在的溫度 30 分鐘更新一次，每日預報 3 小時更新一次。",
      qJa: "天気のデータはどのくらいの頻度で更新されますか？",
      aJa: "現在の気温は30分ごと、日ごとの予報は3時間ごとに更新されます。",
      qEn: "How often is the weather data updated?",
      aEn: "The current temperature is refreshed every 30 minutes and the daily forecast every 3 hours.",
    },
    {
      q: "天氣資料從哪來？",
      a: "來自 Open-Meteo，免費的開源氣象 API。",
      qJa: "天気のデータはどこから取得していますか？",
      aJa: "無料のオープンソース気象API「Open-Meteo」のデータです。",
      qEn: "Where does the weather data come from?",
      aEn: "From Open-Meteo, a free open-source weather API.",
      source: OPEN_METEO,
    },
  ],
  "osaka-weather": [
    {
      q: "大阪現在幾度？比高雄冷多少？",
      a: "工具即時顯示大阪現在的氣溫、體感溫度，並算出跟高雄的溫差，也列出接下來幾天的最高／最低溫。",
      qJa: "大阪はいま何度ですか？高雄（台湾）より何度低いですか？",
      aJa: "大阪の現在の気温と体感温度をリアルタイムで表示し、高雄との気温差を計算します。これから数日の最高・最低気温も一覧にします。",
      qEn: "What is the temperature in Osaka right now, and how much colder is it than Kaohsiung?",
      aEn: "The tool shows Osaka's current temperature and feels-like temperature, works out the difference from Kaohsiung, and lists the highs and lows for the next few days.",
    },
    {
      q: "去大阪要穿什麼？",
      a: "依接下來幾天預報的最高、最低溫，工具分區間給白天跟早晚的穿著建議；這是一般建議，每個人怕冷怕熱不同。",
      qJa: "大阪へ行くときは何を着ればいいですか？",
      aJa: "これから数日の最高・最低気温をもとに、日中と朝晩に分けて服装の目安を出します。あくまで一般的な目安で、寒がり・暑がりには個人差があります。台湾の人の体感（やや寒がり）で書いているので、日本にお住まいの方には少し厚着の提案に感じられるかもしれません。",
      qEn: "What should I wear for a trip to Osaka?",
      aEn: "Based on the highs and lows of the next few days, the tool gives separate suggestions for daytime and for morning and evening. It is general advice, and people feel hot and cold differently; it is written from a Taiwanese traveler's point of view (on the chilly side), so it may sound a little warm-clothing-heavy to people who live in Japan.",
    },
    {
      q: "大阪的天氣資料多久更新？從哪來？",
      a: "來自 Open-Meteo：現在的溫度 30 分鐘更新一次，每日預報 3 小時更新一次。",
      qJa: "大阪の天気のデータはどこから取得していて、どのくらいの頻度で更新されますか？",
      aJa: "Open-Meteo のデータです。現在の気温は30分ごと、日ごとの予報は3時間ごとに更新されます。",
      qEn: "Where does the Osaka weather data come from, and how often is it updated?",
      aEn: "From Open-Meteo: the current temperature is refreshed every 30 minutes and the daily forecast every 3 hours.",
      source: OPEN_METEO,
    },
  ],
  "tokyo-weather": [
    {
      q: "東京現在幾度？比高雄冷多少？",
      a: "工具即時顯示東京現在的氣溫、體感溫度，並算出跟高雄的溫差，也列出接下來幾天的最高／最低溫。",
      qJa: "東京はいま何度ですか？高雄（台湾）より何度低いですか？",
      aJa: "東京の現在の気温と体感温度をリアルタイムで表示し、高雄との気温差を計算します。これから数日の最高・最低気温も一覧にします。",
      qEn: "What is the temperature in Tokyo right now, and how much colder is it than Kaohsiung?",
      aEn: "The tool shows Tokyo's current temperature and feels-like temperature, works out the difference from Kaohsiung, and lists the highs and lows for the next few days.",
    },
    {
      q: "去東京要穿什麼？",
      a: "依接下來幾天預報的最高、最低溫，工具分區間給白天跟早晚的穿著建議；這是一般建議，每個人怕冷怕熱不同。",
      qJa: "東京へ行くときは何を着ればいいですか？",
      aJa: "これから数日の最高・最低気温をもとに、日中と朝晩に分けて服装の目安を出します。あくまで一般的な目安で、寒がり・暑がりには個人差があります。台湾の人の体感（やや寒がり）で書いているので、日本にお住まいの方には少し厚着の提案に感じられるかもしれません。",
      qEn: "What should I wear for a trip to Tokyo?",
      aEn: "Based on the highs and lows of the next few days, the tool gives separate suggestions for daytime and for morning and evening. It is general advice, and people feel hot and cold differently; it is written from a Taiwanese traveler's point of view (on the chilly side), so it may sound a little warm-clothing-heavy to people who live in Japan.",
    },
    {
      q: "東京的天氣資料多久更新？從哪來？",
      a: "來自 Open-Meteo：現在的溫度 30 分鐘更新一次，每日預報 3 小時更新一次。",
      qJa: "東京の天気のデータはどこから取得していて、どのくらいの頻度で更新されますか？",
      aJa: "Open-Meteo のデータです。現在の気温は30分ごと、日ごとの予報は3時間ごとに更新されます。",
      qEn: "Where does the Tokyo weather data come from, and how often is it updated?",
      aEn: "From Open-Meteo: the current temperature is refreshed every 30 minutes and the daily forecast every 3 hours.",
      source: OPEN_METEO,
    },
  ],
  "flight-poster": [
    {
      q: "怎麼把搭過的航線做成海報？",
      a: "貼上搭過的航線（機場代碼），工具畫成一張航線地圖海報，可以下載 PNG 或 SVG。",
    },
    {
      q: "我的航線資料會上傳嗎？",
      a: "不會，資料不上傳，在你的瀏覽器裡畫。",
    },
    {
      q: "海報上的弧線為什麼是彎的？",
      a: "弧線是大圓航線（地球表面最短的路），畫在等距圓柱投影上，所以看起來會彎。機場座標來自 OurAirports。",
      source: OURAIRPORTS,
    },
  ],
  "intercity-bus": INTERCITY_BUS_FAQ, // 西部國道客運（lib/tools/intercity-bus.ts，數字由資料算出）
  "water-hardness": WATER_FAQ, // 台灣自來水硬度地圖（lib/water/faq.ts）
  thsr: THSR_FAQ, // 高鐵待避、交會、車次編號（lib/thsr/faq.ts）
  tra: [...TRA_CROSSING_FAQ, ...TRA_NUMBERS_FAQ.filter((_, i) => [0, 1].includes(i)), ...TRA_CODES_FAQ.filter((_, i) => [0, 4].includes(i)), ...TRA_TRAINS_FAQ.slice(0, 1)], // 台鐵小工具各分頁挑幾題（共 8，上限；交會 3 題含即時誤點；lib/tra/faq.ts，2026-12-02）
  "new-year-holiday-2027": NYH_FAQ, // 2027 元旦連假交通（lib/tools/new-year-holiday.ts，2026-12-07）
  freeway: FREEWAY_FAQ, // 國道即時路況（lib/freeway/faq.ts，2026-12-06）
  "kaohsiung-transit-live": KHH_TRANSIT_FAQ, // 高雄捷運到站＋YouBike 即時（lib/transit/khh-faq.ts，2026-12-06）
  mrt: MRT_FAQ, // 捷運小工具（一頁三分頁，lib/mrt/faq.ts）
  "election-map": [
    {
      q: "台灣歷屆選舉結果在哪裡看？",
      a: "這個工具把縣市長、總統、立委、議員、村里長、公投的政黨版圖與投票率畫成地圖，點進每個縣市還能看到鄉鎮市區。資料來自中央選舉委員會選舉資料庫。",
      source: CEC,
    },
    {
      q: "資料是官方的嗎？可以直接用嗎？",
      a: "資料來自中選會選舉資料庫，屬政府開放資料（授權第 1 版），已整理、加總、重新計算占比與投票率。結果與通過與否以中選會公告為準。",
      source: CEC,
    },
    {
      q: "人口結構的資料哪來的？",
      a: "內政部戶政司的「村里戶數、單一年齡人口」，已加總到鄉鎮市區並換算占比、中位年齡。",
    },
  ],
  "kaohsiung-accidents": [
    {
      q: "高雄哪裡的交通事故最多？",
      a: "工具把警政署 A1、A2 逐案資料畫成高雄 2018 年起的事故熱點地圖與排行，也看得到一天與一週的時段、警方初判肇因與涉入車種。",
    },
    {
      q: "資料來源是什麼？",
      a: "警政署「傷亡道路交通事故資料」，政府資料開放平臺上逐年一個資料集。每一列原本是一位當事者，工具已先合併成事故再統計。",
    },
    {
      q: "所有事故都畫得出來嗎？",
      a: "不是。座標填錯的事故會被排除，不放進地圖。",
    },
  ],
  "air-travel-stats": [
    {
      q: "台灣人去日本的人數有多少？",
      a: "工具用日本政府観光局（JNTO）的官方統計，列出 2003 年起每月的訪日台灣旅客人次，並累計當年度、對比去年同期。",
      source: JNTO,
    },
    {
      q: "台灣機場的國際線旅客有恢復到疫情前嗎？",
      a: "工具用民航局各機場營運量，列出 2016 年起台灣各機場國際（含兩岸）線旅客，並換成相對 2019 年的指數，可以直接看出各機場回到多少。",
      source: CAA,
    },
    {
      q: "資料多久更新？會預測未來嗎？",
      a: "每月整理一次。工具只呈現資料，不做預測。",
    },
  ],
  "rent-cost": [
    {
      q: "日本租屋的仲介手續費（仲介手数料）上限是多少？",
      a: "截至 2026-12，居住用房屋的租賃，仲介向「一方」收的上限是月租 0.5 個月加消費稅（含稅 0.55 個月）；只有事前取得你的承諾，才能向借主多收，而且貸主＋借主合計不能超過月租 1 個月加稅（含稅 1.1 個月）。",
      qEn: "What is the legal cap on agent fees when renting in Japan?",
      aEn: "As of December 2026, for residential leases an agent may charge one party at most 0.5 month of rent plus consumption tax (0.55 month with tax). Charging the tenant more requires the tenant's prior consent, and the landlord and tenant fees together may not exceed 1 month of rent plus tax (1.1 months with tax).",
      qJa: "賃貸の仲介手数料の上限はいくらですか？",
      aJa: "2026年12月時点で、居住用建物の賃貸借では、依頼者の一方から受け取れる仲介手数料は家賃の0.5か月分＋消費税（税込0.55か月分）までです。依頼を受けるときに借主の承諾を得ていれば、それ以上受け取れますが、貸主と借主の合計は家賃1か月分＋消費税（税込1.1か月分）を超えられません。",
      source: MLIT_FEE,
    },
    {
      q: "敷金、礼金有上限嗎？",
      a: "沒有統一的法定上限，由合約與業者決定。敷金（押金）退租時扣掉原狀回復費後退還，礼金（禮金）是給房東的謝禮、不退還。礼金 0 的物件也很常見。",
      qEn: "Is there a limit on deposit (shikikin) and key money (reikin)?",
      aEn: "There is no common legal cap; the contract and the agent decide. The deposit is refunded at move-out minus restoration costs, while key money is a gift to the landlord and is not refunded. Listings with zero key money are also common.",
      qJa: "敷金・礼金に上限はありますか？",
      aJa: "共通の法定上限はなく、契約と不動産会社によって決まります。敷金は退去時に原状回復費を差し引いて返金され、礼金は大家さんへのお礼で返金されません。礼金ゼロの物件も多くあります。",
    },
    {
      q: "日本租屋初期費用大概是月租的幾倍？",
      a: "沒有官方統計。工具預設的填法（敷金 1、礼金 1、仲介 1 個月、保証會社 50%、火災保険 1.5 萬、鍵交換 2 萬、當月半個月）算出來約 5.8 倍，但那只是常見的填法；你的合約寫幾個月、哪些項目有，結果就不同。",
      qEn: "Roughly how many months of rent are the move-in costs in Japan?",
      aEn: "There is no official statistic. The tool's default entries (deposit 1, key money 1, agent 1 month, guarantor 50%, fire insurance 15,000 yen, lock exchange 20,000 yen, half a month of pro-rated rent) come to about 5.8 months, but those are just commonly seen entries; your contract's terms decide the real number.",
      qJa: "賃貸の初期費用は、家賃の何か月分くらいですか？",
      aJa: "公的な統計はありません。このツールの初期値（敷金1・礼金1・仲介手数料1か月・保証会社50%・火災保険1.5万円・鍵交換2万円・入居月は半月分の日割り）で計算すると約5.8か月分ですが、これは一般的な入力例にすぎません。実際は契約内容で変わります。",
    },
    {
      q: "仲介手数料是用月租還是月租＋管理費算？",
      a: "工具以「月租」算（不含管理費・共益費），一般居住用租賃照這個基準。實際用哪個金額請看業者的重要事項說明書或估價單。",
      qEn: "Is the agent fee based on rent alone or rent plus the management fee?",
      aEn: "The tool uses the monthly rent only (not the management fee), the usual basis for ordinary residential leases. Check the agent's explanation of important matters or estimate for the figure they actually used.",
      qJa: "仲介手数料は、家賃だけで計算しますか？管理費も含みますか？",
      aJa: "このツールは家賃のみ（管理費・共益費を除く）で計算します。一般的な居住用賃貸の基準です。実際の金額は、不動産会社の重要事項説明書や見積書で確認してください。",
    },
  ],
  romaji: [
    {
      q: "護照的日文姓名羅馬字怎麼拼？",
      a: "截至 2026-12，日本護照用外務省的ヘボン式（Hepburn）：全大寫；長音不寫（伊藤 ITO、大野 ONO）；B、M、P 前面的「ん」寫 M（難波 NAMBA）；促音重複子音、「ち」系前面寫 T（服部 HATTORI、八丁 HATCHO）。想寫 OH 這類拼法要先向旅券窗口申請。",
      qEn: "How do I spell a Japanese name in romaji for a passport?",
      aEn: "As of December 2026, Japanese passports use the Ministry of Foreign Affairs' Hepburn style: all capitals; long vowels are not written (ITO, ONO); the syllable n before B, M or P is written M (NAMBA); a doubled consonant repeats the consonant, and T is written before CHI sounds (HATTORI, HATCHO). Spellings such as OH must be requested at the passport office in advance.",
      source: MOFA_HEBON,
    },
    {
      q: "護照式、標準ヘボン式、訓令式有什麼不同？",
      a: "護照式不寫長音符號；標準ヘボン式用 macron（Tarō），ん 後面接母音或 y 時加撇號（Kan'ichi）；訓令式把し寫 si、ち寫 ti、つ寫 tu、ふ寫 hu，長音用 ^。申請護照、訂機票用護照式，姓名要跟護照一致。",
      qEn: "What is the difference between passport, standard Hepburn and Kunrei-shiki?",
      aEn: "The passport style writes no long-vowel marks; standard Hepburn uses macrons (Tarō) and an apostrophe after n before a vowel or y (Kan'ichi); Kunrei-shiki writes si, ti, tu and hu for し, ち, つ and ふ and uses a circumflex for long vowels. For flights and bookings, use the passport spelling so it matches your passport.",
    },
    {
      q: "可以直接輸入漢字轉羅馬字嗎？",
      a: "不行。同一個漢字可能有好幾種念法，所以要輸入本人登記的讀音（平假名或片假名），工具再轉成羅馬字。",
      qEn: "Can I type kanji directly?",
      aEn: "No. One kanji can be read several ways, so enter the reading registered for the person (hiragana or katakana) and the tool converts that.",
    },
    {
      q: "輸入的姓名會被上傳嗎？",
      a: "不會，全部在你的瀏覽器裡轉換。",
      qEn: "Is the name I type uploaded?",
      aEn: "No. Everything is converted in your browser.",
    },
  ],
};

// 2026-12-02 日本城市天氣頁（札幌、沖繩、京都、名古屋、廣島、仙台）的問答由每月資料算出（lib/travel/city-guide.ts）；福岡多兩題「幾月去」「幾天」
for (const c of JP_WEATHER_CITIES) if (c.data === "jma") TOOL_FAQ[c.slug] = cityFaq(c.id);
TOOL_FAQ["fukuoka-weather"].push(...fukuokaTripFaq());
// 2026-12-02 日本天氣與穿搭總覽（9 城合成一個入口）：城市頁自己的問答照舊，這裡是入口那一頁的
TOOL_FAQ["japan-weather"] = [
  {
    q: "日本哪些城市可以查現在幾度、要穿什麼？",
    a: "福岡、大阪、東京、札幌、沖繩、京都、名古屋、廣島、仙台 9 個城市。選一個城市，會顯示現在的氣溫、體感溫度、跟高雄差幾度，以及接下來幾天的最高最低溫與穿著建議；每個城市另有 12 個月的每月穿搭頁。",
    qJa: "日本のどの都市で、いまの気温と服装の目安を調べられますか？",
    aJa: "福岡・大阪・東京・札幌・沖縄・京都・名古屋・広島・仙台の9都市です。都市を選ぶと、いまの気温・体感温度、高雄（台湾）との差、これから数日の最高・最低気温と服装の目安を表示します。各都市には、12か月分の月別の服装ページもあります。",
    qEn: "Which Japanese cities can I check the temperature and what to wear for?",
    aEn: "Nine: Fukuoka, Osaka, Tokyo, Sapporo, Okinawa, Kyoto, Nagoya, Hiroshima and Sendai. Pick a city to see the current and feels-like temperature, how it compares with Kaohsiung, and the next few days' highs and lows with what to wear. Each city also has 12 monthly outfit pages.",
  },
  {
    q: "現在去日本，各城市差幾度？",
    a: "頁面有「9 城今天溫度一覽」：每個城市現在的氣溫、今天的最高與最低溫，以及比高雄高或低幾度，一眼看出北海道跟沖繩差多少。",
    qJa: "いま日本へ行くなら、都市ごとにどれくらい気温が違いますか？",
    aJa: "ページの「9都市の今日の気温」の表で、各都市のいまの気温、今日の最高・最低気温、高雄との差を一度に比べられます。北海道と沖縄の差もひと目で分かります。",
    qEn: "How different is the temperature between Japanese cities right now?",
    aEn: "The page has a \"Today in 9 cities\" table: each city's current temperature, today's high and low, and how many degrees warmer or colder it is than Kaohsiung, so you can see at a glance how far apart Hokkaido and Okinawa are.",
  },
  {
    q: "天氣資料從哪來、多久更新？",
    a: "來自 Open-Meteo（免費的開源氣象 API）：現在的溫度 30 分鐘更新一次，每日預報 3 小時一次。不是日本氣象廳的官方預報，出發前請再看一次最新預報。",
    qJa: "天気のデータはどこから取得し、どのくらいの頻度で更新されますか？",
    aJa: "無料のオープンソース気象API「Open-Meteo」のデータです。現在の気温は30分ごと、日ごとの予報は3時間ごとに更新されます。気象庁の発表ではないので、出発前に最新の予報もご確認ください。",
    qEn: "Where does the weather data come from, and how often is it updated?",
    aEn: "From Open-Meteo, a free open-source weather API. The current temperature is refreshed every 30 minutes and the daily forecast every 3 hours. It is not an official Japan Meteorological Agency forecast, so check the latest forecast before you go.",
    source: OPEN_METEO,
  },
  {
    q: "每個月要穿什麼、幾月去最好，在哪裡看？",
    a: "選好城市後，下面有 12 個月份按鈕，每個月一頁：平均最高最低溫、下雨天數、穿什麼、這個月的特色。城市自己的頁面也有「幾月去最好」。",
    qJa: "月ごとの服装や、何月に行くのがいいかはどこで見られますか？",
    aJa: "都市を選ぶと、その下に12か月分のボタンがあり、月ごとに平均最高・最低気温、雨の日数、服装の目安を見られます。各都市のページには「何月に行く？」もあります。",
    qEn: "Where can I see what to wear month by month, and the best time to visit?",
    aEn: "After you pick a city, 12 month buttons appear below it, one page per month with average highs and lows, rainy days and what to wear. Each city's own page also has a best-time-to-visit section.",
  },
];
// 2026-12-03 小工具整併第二輪：三個總覽入口的問答（成員頁各自的問答照舊在自己的 key 下）
TOOL_FAQ["air-tools"] = [
  {
    q: "機場與航班這一頁有哪些工具？",
    a: "六個：今天台灣飛福岡的直飛班機、高雄小港機場接下來一小時的航班與延誤、兩個機場的距離與飛行時間（含當地幾點到）、日本機場到市區的交通時間票價、METAR 天氣電報與 Squawk 轉頻碼翻成白話、把搭過的航線畫成海報。",
    qEn: "Which tools are on the Airports & Flights page?",
    aEn: "Six: today's nonstop flights between Taiwan and Fukuoka, Kaohsiung airport flights for the next hour with delays, distance and flight time between two airports with the local arrival time, transport times and fares from Japanese airports into the city, a METAR and squawk decoder, and a flight-route poster maker.",
  },
  {
    q: "從高雄、桃園、台中直飛日本有哪些城市？",
    a: "在「也可以看」有高雄、桃園、松山、台中、台南五個機場的直飛日本總表：每個機場直飛哪些日本城市、哪些航空公司、飛多久、距離多遠。",
    qEn: "Which Japanese cities can I fly to nonstop from Kaohsiung, Taoyuan or Taichung?",
    aEn: "Under \"Related\" there is a nonstop list for each of five Taiwan airports (Kaohsiung, Taoyuan, Songshan, Taichung and Tainan): the Japanese cities served, airlines, flight time and distance.",
  },
  {
    q: "這些工具的班機資料是即時的嗎？",
    a: "看工具：今天的直飛班機與小港機場航班每幾分鐘更新一次，來自機場公開的航班表；機場距離、飛行時間是用座標算的概略值，到市區的時間票價是官方資料整理、頁面標更新日。實際搭機以航空公司與機場公告為準。",
    qEn: "Is the flight data live?",
    aEn: "It depends on the tool: today's nonstop flights and Kaohsiung airport flights refresh every few minutes from the airports' public flight boards. Distance and flight time are rough values worked out from coordinates, and the city transport times and fares are compiled from official sources with an update date. For an actual trip, follow your airline and airport notices.",
  },
];
TOOL_FAQ["japan-guide"] = [
  {
    q: "日本旅行指南這一頁有哪些內容？",
    a: "七個頁面：入境懶人包與免稅額度、台灣電器能不能帶去日本用、日本國定假日與連假、年末年始店家有沒有開、日本櫻花開花時間、札幌雪祭與春節、福岡一日遊交通。每頁附官方來源與查證日。",
    qEn: "What is on the Japan Travel Guide page?",
    aEn: "Seven pages: the entry checklist with duty-free allowances, whether Taiwanese appliances work in Japan, Japanese public holidays and long weekends, what is open at New Year, cherry blossom dates, the Sapporo Snow Festival with Lunar New Year, and Fukuoka day trips. Each cites official sources and a check date.",
  },
  {
    q: "去日本旅行出發前最先該看哪一頁？",
    a: "先看入境懶人包（Visit Japan Web、海關申報、免稅額度），再看電器插頭檢查跟國定假日連假；如果是冬天或春天去，再加年末年始、櫻花或雪祭。",
    qEn: "Which page should I read first before a trip to Japan?",
    aEn: "Start with the entry guide (Visit Japan Web, customs declaration, duty-free allowances), then the plug check and the holidays calendar. If you travel in winter or spring, add the New Year, cherry blossom or Snow Festival pages.",
  },
  {
    q: "季節型的頁面（年末年始、櫻花、雪祭）內容會過期嗎？",
    a: "會。這幾頁標了查證日與年份（例如 2027 年櫻花、2027 年雪祭），活動日期與店家公告每年會變，出發前請再看官方網站。",
    qEn: "Do the seasonal pages (New Year, cherry blossoms, Snow Festival) go out of date?",
    aEn: "Yes. They state the year and the date they were checked (for example 2027 cherry blossoms and the 2027 Snow Festival). Event dates and store notices change every year, so confirm on the official sites before you go.",
  },
];
TOOL_FAQ["open-data"] = [
  {
    q: "台灣開放資料這一頁有哪些地圖與統計？",
    a: "四個：台灣選舉地圖（縣市長、總統、立委等的政黨版圖與投票率）、自來水硬度地圖、高雄交通事故熱點地圖、訪日台灣旅客與台灣機場旅客的逐月與逐年統計。",
    qEn: "Which maps and statistics are on the Taiwan Open Data page?",
    aEn: "Four: an election map (party maps and turnout), a tap-water hardness map, a Kaohsiung traffic-accident hot-spot map, and monthly and yearly statistics on Taiwanese visitors to Japan and passengers at Taiwan's airports. The election map is available in Chinese only.",
  },
  {
    q: "這些地圖的資料從哪裡來？",
    a: "都是政府機關公開的資料：選舉資料來自中央選舉委員會、自來水硬度來自台灣自來水公司、交通事故來自警政署、旅客統計來自民用航空局與日本政府觀光局。每一頁都標出資料來源與更新日。",
    qEn: "Where does the data come from?",
    aEn: "All of it is published by government agencies: election results from the Central Election Commission, water hardness from Taiwan Water Corporation, traffic accidents from the National Police Agency, and visitor statistics from the Civil Aeronautics Administration and the Japan National Tourism Organization. Each page names its source and update date.",
  },
  {
    q: "資料沒有的地方會不會用猜的補上？",
    a: "不會。沒有資料的鄉鎮、年份就標「沒有資料」，不內插、不估計；座標明顯填錯的事故會排除並在頁面說明。",
    qEn: "Does the site fill gaps in the data with guesses?",
    aEn: "No. Townships or years without data are marked as having none, with no interpolation or estimates, and accidents with obviously wrong coordinates are excluded and explained on the page.",
  },
];
TOOL_FAQ["sapporo-snow-festival"] = SNOW_FAQ; // 2027 札幌雪祭 × 春節（2026-12-02）
// 2026-12-02 櫻花開花時間總覽：問答由氣象廳平年值算出（lib/travel/sakura-faq.ts）
TOOL_FAQ.sakura = sakuraFaq();
TOOL_FAQ["ski-weather"] = skiOverviewFaq();

// 不在 /tools/ 底下的工具頁（2026-12-07）：問答在自己的檔，這裡只登記給 llms.txt 這類「全部工具一起列」的地方用
const OTHER_FAQ: Record<string, () => FaqEntry[]> = {
  "/airports/khh": () => khhFaq("zh-Hant"),
};

/** 任何工具頁（含 /airports/khh 這種不在 /tools/ 底下的）的中文問答；沒有回空陣列 */
export function faqFor(href: string): FaqEntry[] {
  return href.startsWith("/tools/") ? toolFaq(href) : (OTHER_FAQ[href]?.() ?? []);
}

/** 這個工具網址（/tools/xxx）的問答；沒有資料回空陣列。locale 是 en 時只回兩個英文欄位都有的 */
export function toolFaq(href: string, locale: "zh-Hant" | "en" | "ja" = "zh-Hant"): FaqEntry[] {
  const slug = href.replace(/^(\/(?:en|ja))?\/tools\//, "");
  const items = TOOL_FAQ[slug] ?? [];
  if (locale === "ja") return items.flatMap((i) => (i.qJa && i.aJa ? [{ q: i.qJa, a: i.aJa, source: i.source }] : []));
  if (locale === "en") return items.flatMap((i) => (i.qEn && i.aEn ? [{ q: i.qEn, a: i.aEn, source: i.source && { label: i.source.labelEn ?? i.source.label, url: i.source.url } }] : []));
  return items.map(({ q, a, source }) => ({ q, a, source }));
}

// 2026-12-02 小工具整併：元號換算併進 area（日本換算）、羅馬字併進 kanji-jp；兩頁的問答合在一起，舊的 key 拿掉（工具清單已經沒有這兩個網址）
TOOL_FAQ.area.push(...TOOL_FAQ.era);
TOOL_FAQ["kanji-jp"].push(...TOOL_FAQ.romaji);
delete TOOL_FAQ.era;
delete TOOL_FAQ.romaji;
