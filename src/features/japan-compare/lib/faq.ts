import type { FaqItem } from "@/shared/registry/faq-sources";
import { CAO_HOLIDAY, DGPA } from "@/shared/registry/faq-sources";

// 春節／228 去日本哪個城市比較器 FAQ（2026-12-14）。只寫頁面真的做的事：氣候常年值、表定直飛週班次、日本假期人潮、匯率。
export const JAPAN_COMPARE_FAQ: FaqItem[] = [
  {
    q: "春節去日本，福岡、札幌、大阪哪個比較好？",
    qEn: "For Lunar New Year, which is better: Fukuoka, Sapporo or Osaka?",
    aEn: "It depends on what you want. The February normals: Sapporo averages a high of 0.4°C and a low of -6.2°C with about 25 snow days; Fukuoka averages 10.2°C and 3.4°C; Osaka averages 10.0°C and 1.3°C. Snow scenery versus a trip that is easier to get around is exactly where they differ. The page compares these three by default; you can swap in any 2 to 3 of the 20 cities, and the figures follow the month of your dates.",
    qJa: "春節の旅行なら、福岡・札幌・大阪のどこがいいですか？",
    aJa: "何を重視するかで変わります。2月の平年値は、札幌が平均最高気温0.4°C・平均最低気温-6.2°Cで雪の日は約25日、福岡が平均最高気温10.2°C・平均最低気温3.4°C、大阪が平均最高気温10.0°C・平均最低気温1.3°Cです。雪景色を見たいのか、動きやすい旅程にしたいのかで差が出ます。初期設定ではこの3都市を比べていて、20都市から好きな2〜3都市に入れ替えられます。数字は選んだ日付の月に合わせて変わります。",
    a: "看你要什麼：2 月的常年值：札幌平均最高 0.4°C、最低 -6.2°C，雪日數約 25 天；福岡平均最高 10.2°C、最低 3.4°C；大阪平均最高 10.0°C、最低 1.3°C。想看雪景還是要好走的行程，差別就在這裡。頁面預設比這三個城市，可以換成其他城市中的任意 2～3 個，數字會跟著日期的月份一起換。",
    source: { label: "日本氣象廳：平年値（年・月ごとの値）", labelEn: "Japan Meteorological Agency: climate normals", labelJa: "気象庁：平年値（年・月ごとの値）", url: "https://www.data.jma.go.jp/stats/etrn/view/nml_sfc_ym.php" },
  },
  {
    q: "頁面上的氣溫、下雨天數是預報嗎？",
    qEn: "Are the temperatures and rainy days on the page a forecast?",
    aEn: "No, they are climate normals. Sapporo, Okinawa, Kyoto and similar cities use the Japan Meteorological Agency's 30-year averages for 1991 to 2020; Fukuoka, Osaka and Tokyo use Open-Meteo (ERA5 reanalysis) monthly averages for 2015 to 2024. They tell you how cold that month usually is and how many days it usually rains, not the weather on the days you travel. For the week before departure, check each city's weather page or the Japan Meteorological Agency forecast.",
    qJa: "ページの気温や雨の日数は予報ですか？",
    aJa: "いいえ、平年値です。札幌・沖縄・京都などは気象庁の1991〜2020年の30年平均（平年値）、福岡・大阪・東京はOpen-Meteo（ERA5再解析）の2015〜2024年の月平均を使っています。「その月はふつうどのくらい寒いか、何日くらい雨が降るか」を表すもので、出発する日の天気ではありません。出発の1週間前になったら、各都市の天気ページや気象庁の予報をご確認ください。",
    a: "不是。那是常年值：札幌、沖繩、京都等城市用日本氣象廳 1991～2020 年的 30 年平均（平年値），福岡、大阪、東京用 Open-Meteo（ERA5 再分析）2015～2024 年的月平均。意思是「這個月通常多冷、多少天會下雨」，不代表你出發那幾天的天氣；出發前一週請看各城市的天氣頁或氣象廳預報。",
  },
  {
    q: "直飛班次是有票的意思嗎？",
    qEn: "Does a scheduled direct flight mean tickets are available?",
    aEn: "No. The flight counts come from the international timetable published by Taiwan's Ministry of Transportation and Communications (TDX), converted into average departures per week. The timetable covers only about the next 4 weeks, so Lunar New Year schedules and extra flights appear only once they are published, and the page shows the date the data runs to. A scheduled flight does not mean there is a seat or a sensible fare, and tickets around Lunar New Year usually sell out fast, so check the airline's booking system. A city shown with 0 has no direct flight in the current schedule; you can still go, with a connection.",
    qJa: "直行便の便数は、座席があるという意味ですか？",
    aJa: "いいえ。台湾の交通部（TDX）が公表する国際線の運航予定から、週あたりの平均出発便数に換算した数字です。運航予定は直近約4週間分しかなく、春節期間のダイヤや臨時便は公表されてから載るため、ページにはデータがいつまでの分かを表示しています。運航予定があっても座席や手ごろな運賃があるとは限らず、春節前後の航空券はたいてい早く埋まりますので、航空会社の予約システムでご確認ください。0と表示された都市は、現在の運航予定に直行便がないという意味で、乗り継げば行けます。",
    a: "不是。班次是交通部 TDX 公布的國際航線表定，換算成每週平均起飛幾班（表定資料只涵蓋最近約 4 週，春節期間的班表與加班機公布後才會有，頁面會標出資料涵蓋到哪天）。有表定不等於有位子或票價合理，春節前後機票通常很快訂完，請以航空公司訂位系統為準。沒有直飛的城市顯示 0，代表目前的表定裡沒有，不代表不能去，只是要轉機。",
    source: { label: "交通部運輸資料流通服務平臺（TDX）航空國際航線班表", labelEn: "Taiwan MOTC Transport Data eXchange (TDX): international air schedule", labelJa: "台湾交通部 運輸データ流通サービス（TDX）：国際線の運航予定", url: "https://tdx.transportdata.tw/" },
  },
  {
    q: "「日本人潮」是怎麼算的？",
    qEn: "How is \"Japan crowds\" worked out?",
    aEn: "It only looks at Japan's own holidays: Golden Week (Apr 29 to May 5), Obon (Aug 13 to 16), the New Year break (Dec 29 to Jan 3), Silver Week and similar rush periods, plus ordinary long weekends, calculated from the national holiday law and checked against the dates published by Japan's Cabinet Office. Dates that overlap a rush period by 2 or more days are rated \"Avoid\"; 1 overlapping day, or 2 or more days of an ordinary long weekend, are \"So-so\"; everything else is \"Go\". Japan uses one set of dates nationwide, so all cities get the same rating. Local events, cherry-blossom or ski peaks and crowding from foreign visitors are not counted.",
    qJa: "「日本の混雑」はどう判定していますか？",
    aJa: "日本の連休・混雑期だけを見ています。ゴールデンウィーク（4/29〜5/5）、お盆（8/13〜16）、年末年始（12/29〜1/3）、シルバーウィークなどの混雑期と、通常の3連休が対象で、祝日法にもとづいて計算し、内閣府が公表する国民の祝日の日付と照合しています。選んだ日付が混雑期と2日以上重なると「避けたい」、1日重なる、または通常の3連休と2日以上重なると「ふつう」、それ以外は「おすすめ」です。日本は全国同じ日程なので、どの都市も評価は同じです。都市ごとの行事、お花見やスキーのピーク、外国人観光客による混雑は含めていません。",
    a: "只看日本自己的假期：黃金週（4/29～5/5）、お盆（8/13～16）、年末年始（12/29～1/3）、シルバーウィーク這些人潮期，以及一般的三連休。依祝日法計算，日期對照內閣府公布的國民祝日。你選的日期跟人潮期重疊 2 天以上標「避開」，重疊 1 天或一般三連休 2 天以上標「普通」，其他是「推薦」。日本全國同一組日期，所以三個城市看到的評等一樣；各城市的活動、賞櫻或滑雪旺季造成的擁擠沒有算進去。",
    source: CAO_HOLIDAY,
  },
  {
    q: "春節和 228 連假的日期是哪裡來的？",
    qEn: "Where do the Lunar New Year and 228 holiday dates come from?",
    aEn: "The 2027 Lunar New Year (Feb 4 to 10, 7 days) and the 228 long weekend (Feb 27 to Mar 1) come from the office calendar published by Taiwan's Directorate-General of Personnel Administration. You can also pick any departure date and trip length yourself.",
    qJa: "春節と228連休の日付はどこから取っていますか？",
    aJa: "2027年の春節（2/4〜2/10、7日間）と228連休（2/27〜3/1）は、台湾の行政院人事行政総処が公表している公式カレンダーによります。出発日と日数は、自由に選ぶこともできます。",
    a: "2027 年的春節（2/4～2/10，共 7 天）與 228 連假（2/27～3/1）取自行政院人事行政總處公告的辦公日曆。你也可以自己選任何出發日期和天數。",
    source: DGPA,
  },
  {
    q: "匯率是哪裡來的？",
    qEn: "Where does the exchange rate come from?",
    aEn: "It is the cash selling rate (the price for buying yen banknotes at a bank) from this site's yen rate tool, taking the cheapest of the banks right now; the chart shows the bank's name and when the rate was fetched. It is a reference price, and the bank's board rate at the time of exchange is what counts.",
    qJa: "円レートはどこから取っていますか？",
    aJa: "当サイトの日本円レート比較ツールの現金売りレート（銀行で日本円の現金を買うときの価格）のうち、比較対象の銀行の中で最も安いレートを使っています。図には銀行名と取得時刻を表示しています。参考価格であり、実際の両替にはその時点の銀行レートが適用されます。",
    a: "用本站日幣匯率工具的現金賣出牌價（去銀行換日幣現鈔），取目前幾家銀行裡最便宜的那家，圖上標了銀行名稱和抓取時間。它是參考價，實際換匯以銀行當下牌價為準。",
  },
];
