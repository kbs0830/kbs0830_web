import type { FaqItem, FaqSource } from "@/shared/registry/faq-sources";
import { routeInfo } from "@/features/airport-distance/lib/popular-routes";
import { AIRPORT_JA, routeJa } from "@/features/airport-distance/lib/popular-routes-ja";
import { cityMonthData, climateSource, MONTHS, outfitFor } from "@/features/japan-weather/lib/fukuoka-climate";
import jma from "@/features/japan-weather/data/jma-normals.json";
import { jpCity, type JpCityId } from "@/shared/registry/weather-cities";
import { MONTH_EN, OUTFIT_EN } from "@/features/japan-weather/lib/city-guide-en";

// 日本城市的「幾月去、那個月有什麼」（2026-12-02，流量待辦：札幌 十二月 穿著、沖繩 天氣 穿什麼、福岡 幾月去）。
// 兩種內容：
//  1. 從每月資料算出來的推薦（visitGuide）：不冷不熱又少雨的月份、最冷最熱最多雨的月份——全部是程式算的，不是主觀行銷話
//  2. 每月的特色（HIGHLIGHTS）：只寫確定、每年固定的活動日期，花期這類會變的一律寫「通常」，並附官方出處；實際日期每年不同
// 文字中日文一起放這裡（日文頁不能出現繁體中文獨有的字，e2e/i18n-ja.spec.ts）。

export const JMA_SAKURA: FaqSource = { label: "気象庁：生物季節観測（さくら・かえでなど）", labelEn: "JMA: phenological observations (cherry blossoms, maples and more)", url: "https://www.data.jma.go.jp/sakura/data/index.html" };
export const JMA_BAIU: FaqSource = { label: "気象庁：梅雨入りと梅雨明け（確定値・平年）", labelEn: "JMA: start and end of the rainy season (confirmed dates and normals)", url: "https://www.data.jma.go.jp/cpd/baiu/" };

/** 氣象廳「平年値」這個城市測站的頁面 */
export function jmaNormalsUrl(id: JpCityId): string | null {
  if (jpCity(id).data !== "jma") return null;
  const c = jma.cities[id as keyof typeof jma.cities];
  return `https://www.data.jma.go.jp/stats/etrn/view/nml_sfc_ym.php?prec_no=${c.precNo}&block_no=${c.stationNo}`;
}

type Hl = { zh: string; ja: string };
const h = (zh: string, ja: string): Hl => ({ zh, ja });

/** 每月特色：id → 月 → 條列。沒寫的月份就不顯示這一段。花期、紅葉寫「通常」，活動只寫每年固定的日期或時期 */
const HIGHLIGHTS: Partial<Record<JpCityId, Partial<Record<number, Hl[]>>>> = {
  sapporo: {
    1: [h("積雪最深的時期，滑雪季（通常 12 月到 3 月）", "雪が深い時期で、スキーシーズン（通常12月〜3月）")],
    2: [h("札幌雪祭（大通公園，通常 2 月上旬舉辦約一週）", "さっぽろ雪まつり（大通公園、通常2月上旬に1週間ほど）"), h("滑雪季", "スキーシーズン")],
    3: [h("積雪還在，月底前後開始融雪、路面濕滑", "まだ雪が残り、下旬ごろから融雪で路面が滑りやすくなる")],
    4: [h("櫻花通常 4 月底到 5 月初開（氣象廳生物季節觀測）", "桜の開花は通常4月下旬〜5月上旬（気象庁 生物季節観測）")],
    5: [h("新綠與丁香，大通公園的丁香花祭通常在 5 月下旬前後", "新緑とライラックの季節。大通公園のライラックまつりは通常5月下旬ごろ")],
    6: [h("YOSAKOI 索朗祭（通常 6 月上旬）、北海道神宮例大祭（6 月 14～16 日）", "YOSAKOIソーラン祭り（通常6月上旬）、北海道神宮例祭（6月14〜16日）")],
    7: [h("薰衣草通常 7 月中旬到下旬盛開（富良野一帶）", "ラベンダーは通常7月中旬〜下旬が見ごろ（富良野周辺）"), h("大通公園的夏日啤酒花園通常 7 月下旬開始", "大通公園のビアガーデンは通常7月下旬から")],
    8: [h("大通公園的啤酒花園通常到 8 月中旬", "大通公園のビアガーデンは通常8月中旬まで")],
    9: [h("秋天來得早，月底前後山區開始變紅", "秋の訪れが早く、下旬ごろから山あいで紅葉が始まる")],
    10: [h("市區楓葉通常 10 月中旬到下旬；下旬起可能初雪", "市街地の紅葉は通常10月中旬〜下旬。下旬から初雪の可能性")],
    11: [h("11 月下旬起，大通公園白色燈節（ホワイトイルミネーション）點燈到 12 月下旬", "11月下旬から大通公園でホワイトイルミネーション（12月下旬まで）")],
    12: [h("白色燈節、慕尼黑聖誕市集（通常 11 月下旬到 12 月 25 日）", "ホワイトイルミネーション、ミュンヘン・クリスマス市（通常11月下旬〜12月25日）")],
  },
  naha: {
    1: [h("寒緋櫻通常 1 月下旬起開花（名護一帶），日本最早的櫻花", "ヒカンザクラは通常1月下旬から開花（名護周辺）。日本で最も早い桜"), h("賞鯨（座間味，通常 12 月下旬到 3 月底）", "ホエールウォッチング（座間味、通常12月下旬〜3月末）")],
    2: [h("日本職棒各球團從 2 月 1 日起在沖繩春訓", "プロ野球の各球団が2月1日から沖縄でキャンプ")],
    3: [h("各海灘通常 3 月底前後陸續開放戲水，海水仍偏涼", "各ビーチの海開きは通常3月下旬ごろから。水温はまだ低め")],
    5: [h("梅雨通常 5 月上旬開始（氣象廳平年值）", "梅雨入りは平年で5月上旬ごろ（気象庁）")],
    6: [h("梅雨通常 6 月下旬結束（氣象廳平年值），之後進入盛夏", "梅雨明けは平年で6月下旬ごろ（気象庁）。その後は本格的な夏")],
    7: [h("盛夏與海水浴旺季；颱風季開始", "本格的な夏で海水浴のシーズン。台風シーズンの始まり")],
    8: [h("颱風最容易影響班機的時期之一", "台風で飛行機が欠航しやすい時期のひとつ")],
    10: [h("那霸大綱挽（通常 10 月上旬到中旬的週末）", "那覇大綱挽（通常10月上旬〜中旬の週末）")],
    11: [h("颱風季結束、氣候舒適，人潮比暑假少", "台風シーズンが終わり、過ごしやすい気候。夏休みより人出が少ない")],
    12: [h("賞鯨季通常 12 月下旬開始", "ホエールウォッチングは通常12月下旬から")],
  },
  kyoto: {
    1: [h("新年參拜（1 月 1～3 日的伏見稻荷、八坂神社等人潮很多）", "初詣（1月1〜3日は伏見稲荷・八坂神社などが大混雑）")],
    2: [h("北野天滿宮的梅花通常 2 月上旬到 3 月中旬；梅花祭在 2 月 25 日", "北野天満宮の梅は通常2月上旬〜3月中旬。梅花祭は2月25日")],
    3: [h("櫻花通常 3 月底開始開花（氣象廳生物季節觀測）", "桜の開花は通常3月下旬ごろ（気象庁 生物季節観測）")],
    4: [h("櫻花滿開通常在 4 月上旬前後，賞花人潮最多", "桜の満開は通常4月上旬ごろで、観光客が最も多い時期")],
    5: [h("葵祭（5 月 15 日）；新綠、貴船川床通常 5 月起開放", "葵祭（5月15日）。新緑の季節で、貴船の川床も通常5月から")],
    6: [h("近畿的梅雨通常 6 月上旬到 7 月中旬", "近畿の梅雨は通常6月上旬〜7月中旬")],
    7: [h("祇園祭（整個 7 月，山鉾巡行是 7 月 17 日與 24 日）；盆地悶熱", "祇園祭（7月いっぱい。山鉾巡行は7月17日と24日）。盆地で蒸し暑い")],
    8: [h("五山送火（8 月 16 日）；盆地酷熱，平均最高溫是一年中最高的月份之一", "五山送り火（8月16日）。盆地のため猛暑")],
    10: [h("時代祭（10 月 22 日）、鞍馬火祭（10 月 22 日）", "時代祭（10月22日）、鞍馬の火祭（10月22日）")],
    11: [h("紅葉通常 11 月中旬到 12 月上旬（氣象廳生物季節觀測）", "紅葉は通常11月中旬〜12月上旬（気象庁 生物季節観測）")],
    12: [h("晚期紅葉通常到 12 月上旬；12 月 31 日除夜鐘", "遅い紅葉は通常12月上旬まで。12月31日は除夜の鐘")],
  },
  nagoya: {
    1: [h("新年參拜（熱田神宮）；冬天從伊吹山方向吹來的冷風「伊吹おろし」讓體感比氣溫更冷", "初詣（熱田神宮）。冬は伊吹山方面からの冷たい風「伊吹おろし」で体感が下がる")],
    3: [h("櫻花通常 3 月底開花（名古屋城一帶，氣象廳生物季節觀測）", "桜の開花は通常3月下旬（名古屋城周辺、気象庁 生物季節観測）")],
    4: [h("櫻花通常 4 月上旬前後滿開", "桜の満開は通常4月上旬ごろ")],
    6: [h("熱田祭（6 月 5 日）；東海地方的梅雨通常 6 月上旬到 7 月中旬", "熱田まつり（6月5日）。東海の梅雨は通常6月上旬〜7月中旬")],
    7: [h("夏天悶熱，7 月平均最高溫就超過 31°C（氣象廳平年值）", "夏は蒸し暑く、7月の日最高気温の平年値がすでに31°Cを超える")],
    8: [h("平均最高溫超過 33°C（氣象廳平年值），防曬與補水是重點", "日最高気温の平年値は33°C超。日焼け対策と水分補給を")],
    10: [h("名古屋祭（通常 10 月中旬的週末）", "名古屋まつり（通常10月中旬の週末）")],
    11: [h("紅葉通常 11 月下旬到 12 月上旬", "紅葉は通常11月下旬〜12月上旬")],
  },
  hiroshima: {
    1: [h("牡蠣季（通常 10 月到隔年 3 月）；新年參拜宮島", "カキのシーズン（通常10月〜翌3月）。宮島で初詣")],
    3: [h("櫻花通常 3 月底開花（氣象廳生物季節觀測）；牡蠣季尾聲", "桜の開花は通常3月下旬（気象庁 生物季節観測）。カキのシーズン終盤")],
    4: [h("櫻花滿開通常在 4 月上旬前後", "桜の満開は通常4月上旬ごろ")],
    5: [h("廣島花卉節（5 月 3～5 日，黃金週）", "ひろしまフラワーフェスティバル（5月3〜5日、ゴールデンウィーク）")],
    6: [h("中國地方的梅雨通常 6 月上旬到 7 月中旬", "中国地方の梅雨は通常6月上旬〜7月中旬")],
    8: [h("8 月 6 日和平紀念儀式與燈籠流放", "8月6日は平和記念式典と灯籠流し")],
    10: [h("牡蠣季通常從 10 月開始", "カキのシーズンは通常10月から")],
    11: [h("宮島紅葉谷的紅葉通常 11 月中旬到下旬；廣島 Dreamination 燈飾通常 11 月下旬起", "宮島・紅葉谷の紅葉は通常11月中旬〜下旬。ひろしまドリミネーションは通常11月下旬から")],
    12: [h("牡蠣季、Dreamination 燈飾（通常到 1 月初）", "カキのシーズン。ドリミネーション（通常1月初旬まで）")],
  },
  sendai: {
    1: [h("很冷，氣象廳平年值的平均最低溫在 0°C 以下，雪日數也多", "寒さが厳しく、気象庁の平年値でも日最低気温が氷点下。雪の日も多い")],
    2: [h("平均最低溫仍在 0°C 以下（氣象廳平年值）", "日最低気温の平年値はまだ氷点下（気象庁）")],
    4: [h("櫻花通常 4 月上旬到中旬（氣象廳生物季節觀測）", "桜は通常4月上旬〜中旬（気象庁 生物季節観測）")],
    5: [h("仙台青葉祭（通常 5 月中旬的週末）", "仙台・青葉まつり（通常5月中旬の週末）")],
    6: [h("東北南部的梅雨約 6 月中旬到 7 月下旬", "東北南部の梅雨はおおむね6月中旬〜7月下旬")],
    7: [h("夏天有時吹「やませ」（冷涼的東風），可能比預期涼", "夏は冷たく湿った東風「やませ」で、思ったより涼しい日がある")],
    8: [h("仙台七夕祭（8 月 6～8 日）", "仙台七夕まつり（8月6〜8日）")],
    9: [h("定禪寺街頭爵士音樂節（通常 9 月第 2 個週末）", "定禅寺ストリートジャズフェスティバル（通常9月の第2週末）")],
    11: [h("紅葉通常 11 月中旬到下旬（市區）", "紅葉は通常11月中旬〜下旬（市街地）")],
    12: [h("SENDAI 光之 Pageant（通常 12 月中旬起到 12 月 31 日）", "SENDAI光のページェント（通常12月中旬〜12月31日）")],
  },
  kumamoto: {
    1: [h("平均最低溫約 1.6°C，早晚偏冷（氣象廳平年值）", "日最低気温の平年値は1.6°Cで、朝晩は冷え込む（気象庁）")],
    3: [h("櫻花開花平年日是 3 月 22 日（氣象廳生物季節觀測）", "桜の開花の平年日は3月22日（気象庁 生物季節観測）")],
    4: [h("櫻花滿開平年日是 4 月 1 日（氣象廳生物季節觀測）", "桜の満開の平年日は4月1日（気象庁 生物季節観測）")],
    6: [h("九州北部的梅雨通常 6 月上旬到 7 月中旬；6 月是全年下雨最多的月份（平均約 14 天）", "九州北部の梅雨は通常6月上旬〜7月中旬。6月は年間でいちばん雨の日が多い（平均約14日）")],
    8: [h("平均最高溫超過 33°C（氣象廳平年值），悶熱，防曬、防中暑與補水是重點", "日最高気温の平年値は33°C超。蒸し暑いので、熱中症・紫外線対策と水分補給を")],
  },
  kagoshima: {
    1: [h("冬天比九州北部暖，平均最低溫約 4.9°C（氣象廳平年值）", "冬は九州北部より暖かく、日最低気温の平年値は約4.9°C（気象庁）")],
    3: [h("櫻花開花平年日是 3 月 26 日（氣象廳生物季節觀測）", "桜の開花の平年日は3月26日（気象庁 生物季節観測）")],
    4: [h("櫻花滿開平年日是 4 月 5 日（氣象廳生物季節觀測）", "桜の満開の平年日は4月5日（気象庁 生物季節観測）")],
    6: [h("梅雨通常 5 月下旬到 7 月中旬（九州南部）；6 月是全年下雨最多的月份（平均約 16 天）", "梅雨は通常5月下旬〜7月中旬（九州南部）。6月は年間でいちばん雨の日が多い（平均約16日）")],
    8: [h("平均最高溫約 33°C（氣象廳平年值），又是颱風季，行程留壞天氣的備案", "日最高気温の平年値は約33°C。台風シーズンでもあるので、悪天候時の代替プランも用意を")],
    11: [h("おはら祭（11 月 2～3 日，天文館一帶）", "おはら祭（11月2〜3日、天文館周辺）")],
  },
  hakodate: {
    1: [h("平均最低溫 -6°C，雪日數約 28 天（氣象廳平年值），路面結冰、鞋底要防滑", "日最低気温の平年値は-6°C、雪の日は約28日（気象庁）。路面の凍結に注意")],
    2: [h("仍是雪季，雪日數約 25 天（氣象廳平年值）", "雪の季節が続き、雪の日は約25日（気象庁）")],
    4: [h("櫻花開花平年日是 4 月 28 日（氣象廳生物季節觀測）；4 月早晚仍冷", "桜の開花の平年日は4月28日（気象庁 生物季節観測）。朝晩はまだ冷える")],
    5: [h("櫻花滿開平年日是 5 月 2 日（氣象廳生物季節觀測）", "桜の満開の平年日は5月2日（気象庁 生物季節観測）")],
    7: [h("北海道沒有明顯的梅雨，7 月平均最高約 24°C，涼爽", "北海道には本州のような梅雨がなく、7月の日最高気温の平年値は約24°Cで涼しい")],
    12: [h("はこだてクリスマスファンタジー（12 月 1～25 日，赤レンガ倉庫前的海上聖誕樹）；雪日數約 26 天", "はこだてクリスマスファンタジー（12月1〜25日、金森赤レンガ倉庫前の海上ツリー）。雪の日は約26日")],
  },
  kanazawa: {
    1: [h("北陸冬天雨雪多：1 月下雨（含雪）約 23 天、雪日數約 23 天（氣象廳平年值），傘比大衣更重要", "北陸の冬は雨や雪が多く、1月は雨や雪の日が約23日（うち雪の日も約23日、気象庁）。傘が欠かせない")],
    2: [h("雪日數約 20 天（氣象廳平年值），路面濕滑", "雪の日は約20日（気象庁）。路面が滑りやすい")],
    4: [h("櫻花開花平年日是 4 月 3 日、滿開 4 月 8 日（氣象廳生物季節觀測）", "桜の開花の平年日は4月3日、満開は4月8日（気象庁 生物季節観測）")],
    7: [h("梅雨通常 6 月中旬到 7 月下旬；7 月平均最高約 30°C，悶熱", "梅雨は通常6月中旬〜7月下旬。7月の日最高気温の平年値は約30°Cで蒸し暑い")],
    11: [h("11 月 6 日螃蟹（加能蟹、香箱蟹）解禁（金澤觀光協會資料）；下雨日數開始增加（平均約 17 天）", "11月6日は加能ガニ・香箱ガニ漁の解禁日（金沢市観光協会）。雨の日が増え始める（平均約17日）")],
    12: [h("下雨（含雪）約 23 天（氣象廳平年值），帶可以收起來的傘與防水鞋", "雨や雪の日は約23日（気象庁）。折りたたみ傘と防水の靴を")],
  },
  fk: {
    1: [h("新年參拜（太宰府天滿宮）、十日惠比壽（1 月 8～11 日前後）", "初詣（太宰府天満宮）")],
    2: [h("太宰府天滿宮的梅花通常 2 月上旬到 3 月上旬", "太宰府天満宮の梅は通常2月上旬〜3月上旬")],
    3: [h("櫻花通常 3 月下旬開花，在日本也算偏早（氣象廳生物季節觀測）", "桜の開花は通常3月下旬で、全国でも早い地域（気象庁 生物季節観測）")],
    4: [h("櫻花滿開通常在 3 月底到 4 月上旬", "桜の満開は通常3月下旬〜4月上旬")],
    5: [h("博多松囃子（博多 Dontaku，5 月 3～4 日）", "博多どんたく港まつり（5月3〜4日）")],
    6: [h("九州北部的梅雨通常 6 月上旬到 7 月中旬", "九州北部の梅雨は通常6月上旬〜7月中旬")],
    7: [h("博多祇園山笠（7 月 1～15 日，追山在 15 日清晨）", "博多祇園山笠（7月1〜15日、追い山は15日早朝）")],
    9: [h("放生會（9 月 12～18 日，筥崎宮）", "放生会（9月12〜18日、筥崎宮）")],
    11: [h("紅葉通常 11 月下旬到 12 月上旬（太宰府一帶）", "紅葉は通常11月下旬〜12月上旬（太宰府周辺）")],
  },
};

export const highlightsFor = (id: JpCityId, month: number): Hl[] => HIGHLIGHTS[id]?.[month] ?? [];

/** 每月特色那一段底下的免責與出處（花期、活動日期每年會變） */
export const HIGHLIGHT_NOTE: Hl = {
  zh: "花期、紅葉、梅雨這類會隨年份變動，寫的是「通常」；活動只列每年固定的日期或時期，實際日程請看主辦單位或當地觀光協會的官方公告。",
  ja: "開花・紅葉・梅雨の時期は年によって変わるため「通常」と表記しています。行事は毎年ほぼ決まった日程のものだけを載せています。実際の日程は主催者や地元観光協会の公式発表でご確認ください。",
};

// ── 從每月資料算出的推薦 ──

/** [4,5,10,11] → 「4～5 月、10～11 月」／「4〜5月、10〜11月」 */
export function fmtMonths(ms: number[], ja = false, en = false): string {
  const runs: [number, number][] = [];
  for (const m of ms) {
    const last = runs.at(-1);
    if (last && last[1] === m - 1) last[1] = m;
    else runs.push([m, m]);
  }
  if (en) return runs.map(([a, b]) => (a === b ? MONTH_EN[a - 1] : `${MONTH_EN[a - 1]}–${MONTH_EN[b - 1]}`)).join(", ");
  return runs.map(([a, b]) => (ja ? (a === b ? `${a}月` : `${a}〜${b}月`) : a === b ? `${a} 月` : `${a}～${b} 月`)).join(ja ? "、" : "、");
}

export const COMFORT = { highMin: 17, highMax: 27, lowMin: 5, rainyMax: 12 } as const;

export interface VisitGuide {
  /** 不冷不熱、雨又不多的月份 */
  best: number[];
  coldest: { month: number; low: number };
  hottest: { month: number; high: number };
  rainiest: { month: number; days: number };
  /** 雪日數 10 天以上的月份（只有氣象廳資料的城市有） */
  snowy: number[];
  /** 全部月份的穿著區間：同一個區間的月份歸一組（「幾月穿什麼」一覽用） */
  tiers: { tier: string; months: number[] }[];
}

export function visitGuide(id: JpCityId): VisitGuide {
  const ms = cityMonthData(id);
  const best = MONTHS.filter((m) => {
    const c = ms[m - 1];
    return c.high >= COMFORT.highMin && c.high < COMFORT.highMax && c.low >= COMFORT.lowMin && c.rainyDays <= COMFORT.rainyMax;
  });
  const by = (f: (m: number) => number, dir: 1 | -1) => MONTHS.reduce((a, b) => (dir * (f(b) - f(a)) > 0 ? b : a));
  const cold = by((m) => ms[m - 1].low, -1);
  const hot = by((m) => ms[m - 1].high, 1);
  const rain = by((m) => ms[m - 1].rainyDays, 1);
  const tiers: VisitGuide["tiers"] = [];
  for (const m of MONTHS) {
    const tier = outfitFor(ms[m - 1].high, ms[m - 1].low).tier;
    const g = tiers.find((t) => t.tier === tier);
    if (g) g.months.push(m);
    else tiers.push({ tier, months: [m] });
  }
  return {
    best,
    coldest: { month: cold, low: ms[cold - 1].low },
    hottest: { month: hot, high: ms[hot - 1].high },
    rainiest: { month: rain, days: ms[rain - 1].rainyDays },
    snowy: MONTHS.filter((m) => (ms[m - 1].snowDays ?? 0) >= 10),
    tiers,
  };
}

/** 「幾月去最好」一段話（中文）：全部是從每月資料算出來的，沒有主觀推薦 */
export function visitGuideZh(id: JpCityId): { lead: string; facts: string[] } {
  const c = jpCity(id);
  const g = visitGuide(id);
  const src = climateSource(id);
  const srcText = src.kind === "jma" ? `日本氣象廳 ${src.period[0]}～${src.period[1]} 年平年值（${src.station}）` : `Open-Meteo 近 10 年平均`;
  const lead = g.best.length
    ? `${c.zh}氣溫最舒服（平均最高 ${COMFORT.highMin}～${COMFORT.highMax}°C、最低不低於 ${COMFORT.lowMin}°C、一個月下雨不超過 ${COMFORT.rainyMax} 天）的月份是 ${fmtMonths(g.best)}（依${srcText}算出）。`
    : `${c.zh}沒有哪個月同時符合「不冷不熱、雨又不多」，要依想做的事挑月份。`;
  const facts = [
    `最冷是 ${g.coldest.month} 月（平均最低 ${g.coldest.low}°C），最熱是 ${g.hottest.month} 月（平均最高 ${g.hottest.high}°C）。`,
    `雨天最多的是 ${g.rainiest.month} 月，平均約 ${g.rainiest.days} 天（日降水量 1 mm 以上）。`,
  ];
  if (g.snowy.length) facts.push(`${fmtMonths(g.snowy)}的雪日數在 10 天以上（氣象廳平年值），想看雪景或滑雪選這幾個月，但路面積雪、鞋底要防滑。`);
  return { lead, facts };
}

export function visitGuideJa(id: JpCityId): { lead: string; facts: string[] } {
  const c = jpCity(id);
  const g = visitGuide(id);
  const src = climateSource(id);
  const srcText = src.kind === "jma" ? `気象庁の平年値（${src.period[0]}〜${src.period[1]}年、${src.station}）` : "Open-Meteo の過去10年平均";
  const lead = g.best.length
    ? `${c.ja}で気温がいちばん過ごしやすい月（日最高の平均が${COMFORT.highMin}〜${COMFORT.highMax}°C、日最低が${COMFORT.lowMin}°C以上、雨の日が月${COMFORT.rainyMax}日以下）は ${fmtMonths(g.best, true)} です（${srcText}から計算）。`
    : `${c.ja}には「暑くも寒くもなく雨も少ない」月がないので、やりたいことに合わせて月を選んでください。`;
  const facts = [
    `いちばん寒いのは${g.coldest.month}月（平均最低 ${g.coldest.low}°C）、いちばん暑いのは${g.hottest.month}月（平均最高 ${g.hottest.high}°C）。`,
    `雨の日がいちばん多いのは${g.rainiest.month}月で、平均約 ${g.rainiest.days} 日（日降水量1mm以上）。`,
  ];
  if (g.snowy.length) facts.push(`${fmtMonths(g.snowy, true)}は雪の日が10日以上（気象庁の平年値）。雪景色やスキーが目的ならこの時期ですが、路面の凍結に注意し、滑りにくい靴を。`);
  return { lead, facts };
}

/** 英文頁用的測站名（氣象廳的測站名是日文漢字）：沖繩是那霸，其他跟城市同名 */
export const stationEn = (id: JpCityId) => (id === "naha" ? "Naha" : jpCity(id).en);

export function visitGuideEn(id: JpCityId): { lead: string; facts: string[] } {
  const c = jpCity(id);
  const g = visitGuide(id);
  const src = climateSource(id);
  const srcText = src.kind === "jma" ? `Japan Meteorological Agency normals for ${src.period[0]}–${src.period[1]} (${stationEn(id)} station)` : "Open-Meteo's average of the last 10 years";
  const lead = g.best.length
    ? `The most comfortable months in ${c.en} (average high ${COMFORT.highMin}–${COMFORT.highMax}°C, average low at least ${COMFORT.lowMin}°C, no more than ${COMFORT.rainyMax} rainy days a month) are ${fmtMonths(g.best, false, true)}, calculated from ${srcText}.`
    : `No month in ${c.en} is both neither-hot-nor-cold and low on rain, so pick the month by what you want to do.`;
  const facts = [
    `The coldest month is ${MONTH_EN[g.coldest.month - 1]} (average low ${g.coldest.low}°C) and the hottest is ${MONTH_EN[g.hottest.month - 1]} (average high ${g.hottest.high}°C).`,
    `${MONTH_EN[g.rainiest.month - 1]} has the most rainy days, about ${g.rainiest.days} (days with 1 mm or more of rain).`,
  ];
  if (g.snowy.length) facts.push(`${fmtMonths(g.snowy, false, true)} ${g.snowy.length === 1 ? "has" : "have"} 10 or more snow days (JMA normals). Choose these months for snow scenery or skiing, but expect icy pavements and wear shoes with good grip.`);
  return { lead, facts };
}

// ── 機場距離頁連結（「桃園飛札幌多久」） ──

export interface AirportLink {
  slug: string;
  label: string;
  /** 「約 3 小時 30 分」（日文版は「約 3時間30分」） */
  time: string;
}

/** 台灣出發到這個城市機場的航線頁（桃園、高雄；沒有的不列）。日文頁用日本發（cts-tpe）的頁面 */
export function airportLinks(id: JpCityId, ja = false, en = false): AirportLink[] {
  const code = jpCity(id).airport.toLowerCase();
  const out: AirportLink[] = [];
  for (const o of ["tpe", "khh"]) {
    const slug = ja ? `${code}-${o}` : `${o}-${code}`; // 英文跟中文一樣是台灣出發的頁面
    const r = routeInfo(slug);
    if (!r) continue;
    if (en) {
      out.push({ slug, label: `${r.from.snEn} to ${r.to.snEn}`, time: r.en.time });
      continue;
    }
    out.push(ja ? { slug, label: `${AIRPORT_JA[r.from.code].label}から${AIRPORT_JA[r.to.code].label}`, time: routeJa(r).time } : { slug, label: r.h1.replace(/多久？.*/, "多久"), time: r.time });
  }
  return out;
}

// ── 福岡自由行幾天 ──

/** 福岡自由行幾天：以「景點間的交通時間」這類事實為基礎的一般建議，不是行程推銷 */
export const FUKUOKA_DAYS: { zh: string; ja: string; en: string; days: string; daysJa: string; daysEn: string }[] = [
  {
    days: "2 天 1 夜",
    daysJa: "1泊2日",
    daysEn: "2 days, 1 night",
    en: "Central Fukuoka (Tenjin, Hakata, Nakasu, Ohori Park) is enough; most sights are on the subway or within walking distance. It suits a short weekend trip, but the arrival and departure days are only half days.",
    zh: "只逛福岡市區（天神、博多、中洲、大濠公園）夠用，市區景點大多在地鐵或步行範圍；適合週末短旅，抵達與離開日都只剩半天。",
    ja: "福岡市内（天神・博多・中洲・大濠公園）だけなら十分です。市内の見どころは地下鉄か徒歩圏が中心で、週末の短い旅向き。到着日と出発日は半日ずつになります。",
  },
  {
    days: "3 天 2 夜",
    daysJa: "2泊3日",
    daysEn: "3 days, 2 nights",
    en: "The most common length: the city plus Dazaifu (about 30 minutes from Tenjin on the Nishitetsu line), and with time to spare Ohori Park, Fukuoka Castle ruins or Umi-no-Nakamichi.",
    zh: "市區再加太宰府（從天神搭西鐵約半小時）是最常見的長度；有時間再補大濠公園、福岡城跡、海之中道。",
    ja: "市内に加えて太宰府（天神から西鉄で約30分）まで回れる、いちばん一般的な長さ。余裕があれば大濠公園・福岡城跡・海の中道も。",
  },
  {
    days: "4～5 天",
    daysJa: "3〜4泊",
    daysEn: "4–5 days",
    en: "Add one trip out of town: Yanagawa (about 50 minutes by Nishitetsu limited express), Itoshima (JR plus bus), or Yufuin or Nagasaki, each nearly 2 hours one way by JR limited express.",
    zh: "再加一個近郊：柳川（西鐵特急約 50 分）、糸島（JR 加巴士），或單程要近 2 小時的由布院、長崎（JR 特急）。",
    ja: "近郊をもう1か所。柳川（西鉄特急で約50分）、糸島（JRとバス）、または片道2時間近くかかる由布院・長崎（JR特急）へ。",
  },
];

// ── FAQ（FAQPage JSON-LD、llms.txt、Markdown 版共用） ──

export function cityFaq(id: JpCityId): FaqItem[] {
  const c = jpCity(id);
  const g = visitGuide(id);
  const zh = visitGuideZh(id);
  const ja = visitGuideJa(id);
  const en = visitGuideEn(id);
  const src = climateSource(id);
  const jmaUrl = jmaNormalsUrl(id);
  const source: FaqSource | undefined = jmaUrl ? { label: `気象庁：平年値（${src.station}）`, labelEn: `Japan Meteorological Agency: climate normals (${stationEn(id)})`, url: jmaUrl } : undefined;
  const ms = cityMonthData(id);
  const dec = ms[11];
  const outfit = outfitFor(dec.high, dec.low);
  const outfitEn = OUTFIT_EN[outfit.tier];
  const items: FaqItem[] = [
    {
      q: `${c.zh}現在幾度？要穿什麼？`,
      a: `工具即時顯示${c.zh}現在的氣溫、體感溫度，算出跟高雄的溫差，並依接下來幾天的最高、最低溫給白天與早晚的穿著建議。`,
      qJa: `${c.ja}は今何度？何を着ればいい？`,
      aJa: `${c.ja}の今の気温・体感温度と、これから数日の最高・最低気温に合わせた日中と朝晩の服装の目安を表示します。`,
      qEn: `What is the weather in ${c.en} right now, and what should I wear?`,
      aEn: `The tool shows ${c.en}'s current temperature and feels-like temperature, how much colder or warmer it is than Kaohsiung (Taiwan), and what to wear by day and in the evening based on the next few days' highs and lows.`,
    },
    {
      q: `${c.zh}幾月去最好？`,
      a: `${zh.lead}${zh.facts.join("")}`,
      qJa: `${c.ja}は何月に行くのがいい？`,
      aJa: `${ja.lead}${ja.facts.join("")}`,
      qEn: `When is the best time to visit ${c.en}?`,
      aEn: `${en.lead} ${en.facts.join(" ")}`,
      ...(source && { source }),
    },
    {
      q: `${c.zh} 12 月會很冷嗎？穿什麼？`,
      a: `${c.zh} 12 月平均最低 ${dec.low}°C、最高 ${dec.high}°C，建議穿「${outfit.tier}」：${outfit.summary}${g.snowy.includes(12) ? "路面常有積雪，鞋底要防滑。" : ""}每個月的平均與穿著在「${c.zh}每月穿搭」12 頁。`,
      qJa: `${c.ja}の12月は寒い？何を着る？`,
      aJa: `${c.ja}の12月は平均最低 ${dec.low}°C、平均最高 ${dec.high}°C。各月の平均と服装は「${c.ja}の月別の服装」の12ページで確認できます。`,
      qEn: `Is ${c.en} cold in December? What should I wear?`,
      aEn: `${c.en} in December averages a low of ${dec.low}°C and a high of ${dec.high}°C. The suggested outfit is "${outfitEn.tier}": ${outfitEn.summary}${g.snowy.includes(12) ? " Pavements are often snowy or icy, so wear shoes with good grip." : ""} Each month's averages and outfit are on the 12 monthly pages for ${c.en}.`,
      ...(source && { source }),
    },
  ];
  if (src.kind === "jma") {
    items.push({
      q: `${c.zh}每月氣溫的數字從哪來？`,
      a: `來自日本氣象廳「平年值」（${src.period[0]}～${src.period[1]} 年的 30 年平均）的${src.station}測站：平均最高溫、平均最低溫、日降水量 1 mm 以上的天數。現在的溫度與預報來自 Open-Meteo。`,
      qJa: `${c.ja}の月ごとの気温はどこのデータ？`,
      aJa: `気象庁の平年値（${src.period[0]}〜${src.period[1]}年の30年平均）の${src.station}観測所の値です。現在の気温と予報は Open-Meteo から取得しています。`,
      qEn: `Where do the monthly temperatures for ${c.en} come from?`,
      aEn: `They are the Japan Meteorological Agency's climate normals (the 30-year average for ${src.period[0]}–${src.period[1]}) for the ${stationEn(id)} station: average high, average low and the number of days with 1 mm or more of rain. Current temperatures and forecasts come from Open-Meteo.`,
      ...(source && { source }),
    });
  }
  return items;
}

/** 福岡頁的 FAQ 多兩題：幾月去、幾天 */
export function fukuokaTripFaq(): FaqItem[] {
  const zh = visitGuideZh("fk");
  const ja = visitGuideJa("fk");
  const en = visitGuideEn("fk");
  const tpe = routeInfo("tpe-fuk");
  return [
    { q: "福岡幾月去最好？", a: `${zh.lead}${zh.facts.join("")}`, qJa: "福岡は何月に行くのがいい？", aJa: `${ja.lead}${ja.facts.join("")}`, qEn: "When is the best time to visit Fukuoka?", aEn: `${en.lead} ${en.facts.join(" ")}` },
    {
      q: "福岡自由行要幾天？",
      a: `${FUKUOKA_DAYS.map((d) => `${d.days}：${d.zh}`).join("")}${tpe ? `從桃園飛福岡粗估${tpe.time}。` : ""}`,
      qJa: "福岡旅行は何日あればいい？",
      aJa: FUKUOKA_DAYS.map((d) => `${d.daysJa}：${d.ja}`).join(""),
      qEn: "How many days do I need for a trip to Fukuoka?",
      aEn: `${FUKUOKA_DAYS.map((d) => `${d.daysEn}: ${d.en}`).join(" ")}${tpe ? ` The flight from Taipei to Fukuoka takes roughly ${tpe.en.time.replace(/^about /, "")}.` : ""}`,
    },
  ];
}
