import type { FaqItem } from "@/shared/registry/faq-sources";
import { bloomToFull, fmtMD, JMA_SAKURA_KAIKA, JMC_2027_1, LAST_YEAR_DIFF, SAKURA_NORMALS, viewingWindow } from "@/features/sakura/lib/sakura";
import type { JpCityId } from "@/shared/registry/weather-cities";

// /tools/sakura 的常見問答（2026-12-02）：數字全部從 SAKURA_NORMALS 算出來，不手打，資料改了問答跟著變。
// 只講氣象廳的平年值；預測一律指向官方／權威連結，不自己預測。

const n = (id: JpCityId) => SAKURA_NORMALS.find((x) => x.id === id)!;
type L = "zh-Hant" | "en" | "ja";
const md = (d: [number, number], l: L) => fmtMD(d, l);
const win = (id: JpCityId, l: L) => {
  const [a, b] = viewingWindow(n(id));
  return `${md(a, l)}–${md(b, l)}`;
};

export function sakuraFaq(): FaqItem[] {
  const tk = n("tokyo");
  const fk = n("fk");
  const osk = n("osaka");
  const sap = n("sapporo");
  const nah = n("naha");
  const fkLast = LAST_YEAR_DIFF.fk!;
  const tkLast = LAST_YEAR_DIFF.tokyo!;
  return [
    {
      q: "2027 年日本櫻花什麼時候開？",
      a: `日本氣象株式會社（JMC）2026-12-17 公布的第 1 回預測，開花日：福岡 ${md(JMC_2027_1.bloom.fk.date, "zh-Hant")}（與平年值相同）、東京 ${md(JMC_2027_1.bloom.tokyo.date, "zh-Hant")}（比平年早 5 天、全國最早）、京都 ${md(JMC_2027_1.bloom.kyoto.date, "zh-Hant")}、大阪 ${md(JMC_2027_1.bloom.osaka.date, "zh-Hant")}、名古屋 ${md(JMC_2027_1.bloom.nagoya.date, "zh-Hant")}、札幌 ${md(JMC_2027_1.bloom.sapporo.date, "zh-Hant")}。這一回只有開花日、沒有滿開日；滿開日請看氣象廳平年值（1991～2020 年平均，對照用）：福岡 ${md(fk.full, "zh-Hant")}、東京 ${md(tk.full, "zh-Hant")}、大阪 ${md(osk.full, "zh-Hant")}。預測之後會再更新，出發前再確認；氣象廳本身不發布開花預測。`,
      qEn: "When do cherry blossoms bloom in Japan in 2027?",
      aEn: `The first 2027 forecast (Japan Meteorological Corporation, Dec 17, 2026) puts Tokyo's first bloom on ${md(JMC_2027_1.bloom.tokyo.date, "en")}, five days early. Forecasts get updated, so check again before you go. The Japan Meteorological Agency's normal dates (1991–2020 average) are: Tokyo first bloom ${md(tk.bloom, "en")}, full bloom ${md(tk.full, "en")}; Osaka ${md(osk.bloom, "en")} and ${md(osk.full, "en")}; Fukuoka ${md(fk.bloom, "en")} and ${md(fk.full, "en")}. Plan flights and hotels around those dates and adjust as forecasts update. The JMA itself does not issue bloom forecasts.`,
      qJa: "2027年の桜の開花はいつ？",
      aJa: `日本気象株式会社の第1回予想（2026年12月17日）では、東京の開花は${md(JMC_2027_1.bloom.tokyo.date, "ja")}で平年より5日早い見込みです。予想は更新されるので、出発前に再確認してください。気象庁の平年日（1991〜2020年の平均）は、東京が開花${md(tk.bloom, "ja")}・満開${md(tk.full, "ja")}、大阪が開花${md(osk.bloom, "ja")}・満開${md(osk.full, "ja")}、福岡が開花${md(fk.bloom, "ja")}・満開${md(fk.full, "ja")}です。旅行の計画はまず平年日を目安にして、日本気象協会（tenki.jp）やウェザーニュースの予想が出たら見直すのがおすすめです。気象庁自身は開花予想を発表していません。`,
      source: JMA_SAKURA_KAIKA,
    },
    {
      q: "福岡的櫻花什麼時候開？幾號去最好？",
      a: `福岡平年 ${md(fk.bloom, "zh-Hant")} 開花、${md(fk.full, "zh-Hant")} 滿開（氣象廳平年值），在日本主要城市裡算很早。想看盛開的樣子，抓滿開前 3 天到後 4 天，也就是 ${win("fk", "zh-Hant")}。實際每年會前後差一週左右，例如 2026 年福岡 ${md(fkLast.bloom, "zh-Hant")} 開花，比平年晚 ${fkLast.diff} 天。`,
      qEn: "When do the cherry blossoms bloom in Fukuoka, and when should I go?",
      aEn: `Fukuoka's normal dates are ${md(fk.bloom, "en")} for first bloom and ${md(fk.full, "en")} for full bloom (JMA), one of the earliest among Japan's big cities. To catch the blossoms at their fullest, aim for 3 days before to 4 days after full bloom: ${win("fk", "en")}. Real years can shift by a week or so; in 2026 Fukuoka's first bloom was on ${md(fkLast.bloom, "en")}, ${fkLast.diff} days later than normal.`,
      qJa: "福岡の桜の開花はいつ？いつ行くのがいい？",
      aJa: `福岡の平年日は、開花が${md(fk.bloom, "ja")}、満開が${md(fk.full, "ja")}です（気象庁）。主要都市の中ではかなり早い時期です。満開の姿を見たいなら、満開の3日前から4日後、つまり${win("fk", "ja")}が目安です。実際には年によって1週間ほど前後し、2026年の福岡は${md(fkLast.bloom, "ja")}に開花して、平年より${fkLast.diff}日遅くなりました。`,
      source: JMA_SAKURA_KAIKA,
    },
    {
      q: "東京、京都、大阪賞櫻哪幾天最保險？",
      a: `照平年值：東京 ${win("tokyo", "zh-Hant")}、京都 ${win("kyoto", "zh-Hant")}、大阪 ${win("osaka", "zh-Hant")}（都是滿開前 3 天到後 4 天）。三個城市滿開差不到 5 天，行程排 3 月最後一週到 4 月第一週最容易遇到；東京近年有偏早的年份（2026 年 ${md(tkLast.bloom, "zh-Hant")} 開花，比平年早 ${-tkLast.diff} 天），3 月底出發的人最好留意預測。`,
      qEn: "Which dates are safest for cherry blossoms in Tokyo, Kyoto and Osaka?",
      aEn: `Going by normal dates: Tokyo ${win("tokyo", "en")}, Kyoto ${win("kyoto", "en")}, Osaka ${win("osaka", "en")} (3 days before to 4 days after full bloom). The three cities peak within a few days of each other, so the last week of March into the first week of April gives you the best odds. Some years run early (in 2026 Tokyo bloomed on ${md(tkLast.bloom, "en")}, ${-tkLast.diff} days ahead of normal), so keep an eye on forecasts if you travel in late March.`,
      qJa: "東京・京都・大阪でお花見に確実な日程は？",
      aJa: `平年日をもとにすると、東京は${win("tokyo", "ja")}、京都は${win("kyoto", "ja")}、大阪は${win("osaka", "ja")}です（満開の3日前〜4日後）。3都市とも満開日は数日しか違わないので、3月最終週から4月第1週が最も狙いやすい時期です。ただし年によっては早まることもあり、2026年の東京は${md(tkLast.bloom, "ja")}に開花して平年より${-tkLast.diff}日早くなりました。3月下旬に行く場合は予想をこまめに確認してください。`,
      source: JMA_SAKURA_KAIKA,
    },
    {
      q: "沖繩有櫻花嗎？幾月看？",
      a: `有，但是寒緋櫻（不是染井吉野），花色偏深粉紅。氣象廳那霸測站的平年值是 ${md(nah.bloom, "zh-Hant")} 開花、${md(nah.full, "zh-Hant")} 滿開，所以沖繩是日本最早看到櫻花的地方，1 月下旬到 2 月初去最容易遇到（建議 ${win("naha", "zh-Hant")}）。3、4 月去沖繩看不到櫻花。`,
      qEn: "Does Okinawa have cherry blossoms, and when?",
      aEn: `Yes, but they are Taiwan cherry (hikanzakura), not Somei-Yoshino, with deeper pink flowers. At the JMA's Naha station the normal dates are ${md(nah.bloom, "en")} for first bloom and ${md(nah.full, "en")} for full bloom, so Okinawa is the first place in Japan to see blossoms; late January to early February is the best bet (${win("naha", "en")}). Visiting in March or April, you will have missed them.`,
      qJa: "沖縄にも桜はありますか？いつ見られますか？",
      aJa: `あります。ただしソメイヨシノではなくヒカンザクラで、花の色が濃いピンクなのが特徴です。気象庁の那覇の平年日は、開花が${md(nah.bloom, "ja")}、満開が${md(nah.full, "ja")}で、日本で最も早く桜が見られる場所です。1月下旬〜2月上旬（目安は${win("naha", "ja")}）がねらい目で、3〜4月に行くと終わっています。`,
      source: JMA_SAKURA_KAIKA,
    },
    {
      q: "札幌、北海道的櫻花要幾月去？",
      a: `札幌平年 ${md(sap.bloom, "zh-Hant")} 開花、${md(sap.full, "zh-Hant")} 滿開（氣象廳），比東京晚約 5 週，黃金週前後才是花期（建議 ${win("sapporo", "zh-Hant")}）。北海道年與年的差距也大，2026 年札幌 ${md(LAST_YEAR_DIFF.sapporo!.bloom, "zh-Hant")} 就開花，比平年早 ${-LAST_YEAR_DIFF.sapporo!.diff} 天。北海道東部、北部的測站看的是蝦夷山櫻，時間又更晚。`,
      qEn: "When should I go for cherry blossoms in Sapporo and Hokkaido?",
      aEn: `Sapporo's normal dates are ${md(sap.bloom, "en")} for first bloom and ${md(sap.full, "en")} for full bloom (JMA), about five weeks after Tokyo, so the season is around Golden Week (aim for ${win("sapporo", "en")}). Hokkaido also swings widely from year to year: in 2026 Sapporo bloomed on ${md(LAST_YEAR_DIFF.sapporo!.bloom, "en")}, ${-LAST_YEAR_DIFF.sapporo!.diff} days ahead of normal. Stations in eastern and northern Hokkaido track Ezo-yamazakura, which blooms later still.`,
      qJa: "札幌・北海道の桜はいつ行けばいい？",
      aJa: `札幌の平年日は、開花が${md(sap.bloom, "ja")}、満開が${md(sap.full, "ja")}です（気象庁）。東京より約5週間遅く、ゴールデンウィークのころが見ごろです（目安は${win("sapporo", "ja")}）。北海道は年による差も大きく、2026年の札幌は${md(LAST_YEAR_DIFF.sapporo!.bloom, "ja")}に開花して、平年より${-LAST_YEAR_DIFF.sapporo!.diff}日早くなりました。道東・道北の観測地点ではエゾヤマザクラを観測していて、さらに遅い時期になります。`,
      source: JMA_SAKURA_KAIKA,
    },
    {
      q: "「平年值」是什麼？開花跟滿開差幾天？",
      a: `平年值是氣象廳用過去 30 年（1991～2020 年）觀測算出的平均日期，不是今年的預測。開花是標本木上有 5～6 朵以上開花，滿開是約 8 成以上的花苞開了；兩者的間隔東京約 ${bloomToFull(tk)} 天、大阪約 ${bloomToFull(osk)} 天，所以行程抓「滿開前後一週」比只抓開花日穩。`,
      qEn: "What does a 'normal date' mean, and how long from first bloom to full bloom?",
      aEn: `A normal date is the average of 30 years of observations (1991–2020) published by the Japan Meteorological Agency, not a forecast for this year. First bloom is when five or six or more blossoms are open on the reference tree; full bloom is when about 80% or more of the buds are open. The gap is about ${bloomToFull(tk)} days in Tokyo and ${bloomToFull(osk)} in Osaka, so planning around the week of full bloom is safer than planning around first bloom.`,
      qJa: "「平年日」とは？開花から満開まで何日かかる？",
      aJa: `平年日は、気象庁が過去30年（1991〜2020年）の観測から求めた平均の日付で、今年の予想ではありません。開花は標本木で5〜6輪以上の花が開いた日、満開は約8割以上のつぼみが開いた日です。開花から満開までは東京で約${bloomToFull(tk)}日、大阪で約${bloomToFull(osk)}日なので、開花日だけでなく満開の前後1週間で計画するほうが安心です。`,
      source: JMA_SAKURA_KAIKA,
    },
  ];
}
