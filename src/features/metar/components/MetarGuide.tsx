import SectionHeading from "@/shared/ui/SectionHeading";
import BulletList from "@/shared/ui/BulletList";
import type { Locale } from "@/shared/i18n/config";

// METAR 翻譯機頁下方的說明（2026-11-29，使用者：「那四個連結裡面的說明，網站內容你要更加的詳細」）。
// 純靜態文字（Server Component）：怎麼讀每個欄位、一份電報逐段拆解、飛航天氣分類、常見縮寫、常見問題。
// 寫法依 ICAO Annex 3 / WMO 49；跟 features/metar/lib/metar.ts 解碼的規則一致（改一邊要看另一邊）。

const FIELDS: [string, string, string][] = [
  ["METAR／SPECI", "電報種類", "METAR 是例行觀測（通常每 30 分鐘一份）；SPECI 是天氣突然變化時加發的特別報。開頭的 AUTO 代表自動觀測站、COR 代表更正報。"],
  ["RCKH", "機場代碼（ICAO）", "四個字母。RC 開頭是台灣，RJ 日本，RK 韓國，K 開頭是美國。RCKH 是高雄國際機場（小港）。"],
  ["281800Z", "觀測時間", "日＋時分，Z 是世界標準時間（UTC）。台灣時間要加 8 小時：28 日 18:00Z ＝ 29 日 02:00。"],
  ["20004KT", "風", "前三碼風「從哪個方向吹來」（度，北＝360、東＝090），後兩碼風速，KT 是節（1 節約 1.85 公里／時）。00000KT 是無風；VRB 是風向不定；多一段 G 是陣風，例如 24012G25KT。"],
  ["160V280", "風向變化範圍", "風向在 160 度到 280 度之間擺動，風向不穩時才會出現。"],
  ["9999", "能見度", "國際式用公尺，9999 代表 10 公里以上；美式用英里（10SM、1/2SM）。數字越小越看不遠。"],
  ["FEW020 SCT045 BKN180", "雲", "雲量加雲底高度：FEW 少量（1–2/8）、SCT 疏雲（3–4/8）、BKN 裂雲（5–7/8）、OVC 密雲（8/8）。數字乘 100 英尺就是雲底高度，020 ＝ 2,000 英尺（約 600 公尺）。BKN、OVC 才算「雲幕」，是飛行天氣分類的依據。"],
  ["23/15", "氣溫／露點", "攝氏度。M 開頭是零下（M02＝−2）。氣溫跟露點差在 3 度以內，空氣接近飽和，容易起霧。"],
  ["Q1021", "氣壓", "Q 加百帕（hPa），飛行員拿它校正高度表。美式寫成 A2992，是英寸汞柱（29.92 inHg）。"],
  ["NOSIG／TEMPO／BECMG", "趨勢", "放在最後，是接下來約 2 小時的預報：NOSIG 沒有明顯變化，BECMG 逐漸轉變，TEMPO 暫時性變化。它們說的是「之後」，不是現在。"],
];

const CATEGORIES: [string, string, string, string][] = [
  ["VFR", "目視飛行", "能見度 5 英里以上，而且雲幕高於 3,000 英尺", "天氣好，看得遠、雲高。"],
  ["MVFR", "邊緣目視", "能見度 3–5 英里，或雲幕 1,000–3,000 英尺", "還能目視飛，但開始勉強。"],
  ["IFR", "儀器飛行", "能見度 1–3 英里，或雲幕 500–1,000 英尺", "要靠儀器、照儀器程序進場。"],
  ["LIFR", "低儀器飛行", "能見度不到 1 英里，或雲幕低於 500 英尺", "濃霧或很低的雲，最難飛。"],
];

const ABBR: [string, string][] = [
  ["CAVOK", "能見度 10 公里以上、5,000 英尺以下沒有雲、沒有顯著天氣；晴朗好天氣的縮寫"],
  ["NSC／SKC／CLR", "沒有顯著的雲／天空無雲／（自動站）偵測不到雲"],
  ["VV", "垂直能見度（天空被霧或雲整個遮住，看不到雲底時使用）"],
  ["CB／TCU", "積雨雲／塔狀積雲，雷雨的來源，雲量後面會接在高度後（例：BKN015CB）"],
  ["−／＋／VC", "天氣強度：小／大／機場附近（約 8–16 公里，例：−RA 小雨、＋TSRA 大雷雨、VCSH 附近有陣雨）"],
  ["TS／SH／FZ", "雷／陣性／凍結（例：TSRA 雷雨、SHRA 陣雨、FZFG 凍霧）"],
  ["BR／FG／HZ", "薄霧（能見度 1 公里以上）／霧（不到 1 公里）／霾"],
  ["RMK", "備註，之後的內容依各國習慣，翻譯機不解讀"],
];

const FAQ: [string, string][] = [
  ["為什麼要看風向？", "飛機起降要盡量逆風。高雄機場的跑道是 09／27（朝東、朝西），風從東邊來飛機就往東起降；順風太大或側風太強時，會換方向，甚至延誤。"],
  ["電報多久更新一次？", "例行 METAR 通常每 30 分鐘一份。天氣突然變化時會加發 SPECI。這個網站的「載入」每 5 分鐘最多向 NOAA 抓一次。"],
  ["它跟一般天氣預報差在哪？", "METAR 是「現在機場實際量到的」，不是預報。所以它很適合回答「現在那邊風多大、看得多遠、雲多低」，但不能回答「明天會不會下雨」。"],
  ["看不懂的欄位會怎麼辦？", "翻譯機只做規則比對，不會亂猜：看不懂的欄位原樣列出來。各國備註（RMK）習慣不同，所以不翻。"],
  ["可以拿來決定能不能飛嗎？", "不行。這是方便閱讀的翻譯，飛行決策請用官方的氣象資料與簽派程序。"],
  ["為什麼要做這個？", "我自己有一台接收飛機訊號的接收器，直播畫面沒有飛機的時候會輪播高雄機場現在的天氣電報；電報不好懂，所以做成翻譯機放在小工具。"],
];

// ── 英文版（2026-12-02）：同樣的結構，內容是意譯 ──
const FIELDS_EN: [string, string, string][] = [
  ["METAR / SPECI", "Report type", "METAR is the routine observation (usually every 30 minutes); SPECI is a special report issued when the weather changes suddenly. AUTO at the start means an automatic station and COR means a corrected report."],
  ["RCKH", "Airport code (ICAO)", "Four letters. RC is Taiwan, RJ is Japan, RK is Korea, and a K prefix is the United States. RCKH is Kaohsiung International Airport (Siaogang)."],
  ["281800Z", "Observation time", "Day of the month plus hour and minute; Z means UTC. Taiwan time is UTC+8: 18:00Z on the 28th is 02:00 on the 29th."],
  ["20004KT", "Wind", "The first three digits are the direction the wind blows from, in degrees (north is 360, east is 090); the next two are the speed in knots (1 kt is about 1.85 km/h). 00000KT is calm; VRB means variable; a G adds gusts, for example 24012G25KT."],
  ["160V280", "Wind direction range", "The wind swings between 160 and 280 degrees. This only appears when the direction is unsteady."],
  ["9999", "Visibility", "International style uses meters, and 9999 means 10 km or more; US style uses statute miles (10SM, 1/2SM). The smaller the number, the less you can see."],
  ["FEW020 SCT045 BKN180", "Clouds", "Cover plus base height: FEW is few (1–2/8), SCT scattered (3–4/8), BKN broken (5–7/8), OVC overcast (8/8). Multiply the number by 100 ft for the base: 020 is 2,000 ft (about 600 m). Only BKN and OVC count as a ceiling, which decides the flight category."],
  ["23/15", "Temperature / dew point", "In degrees Celsius. An M prefix means below zero (M02 is −2). When the temperature and dew point are within 3 degrees, the air is close to saturated and fog is likely."],
  ["Q1021", "Pressure", "Q followed by hectopascals (hPa); pilots use it to set the altimeter. The US writes A2992, inches of mercury (29.92 inHg)."],
  ["NOSIG / TEMPO / BECMG", "Trend", "At the end, a forecast for roughly the next 2 hours: NOSIG means no significant change, BECMG a gradual change, TEMPO a temporary one. They describe what comes next, not the present."],
];

const CATEGORIES_EN: [string, string, string, string][] = [
  ["VFR", "Visual flight", "Visibility over 5 miles and a ceiling above 3,000 ft", "Good weather: you can see far and the clouds are high."],
  ["MVFR", "Marginal visual", "Visibility 3–5 miles, or a ceiling of 1,000–3,000 ft", "Still flyable by sight, but it is getting tight."],
  ["IFR", "Instrument flight", "Visibility 1–3 miles, or a ceiling of 500–1,000 ft", "Pilots rely on instruments and instrument approaches."],
  ["LIFR", "Low instrument flight", "Visibility under 1 mile, or a ceiling below 500 ft", "Dense fog or very low cloud: the hardest conditions to fly in."],
];

const ABBR_EN: [string, string][] = [
  ["CAVOK", "Visibility 10 km or more, no cloud below 5,000 ft, no significant weather; shorthand for clear, good weather"],
  ["NSC / SKC / CLR", "No significant cloud / sky clear / (automatic station) no cloud detected"],
  ["VV", "Vertical visibility, used when fog or cloud hides the whole sky and no cloud base can be seen"],
  ["CB / TCU", "Cumulonimbus / towering cumulus, the source of thunderstorms; added after the height (example: BKN015CB)"],
  ["− / + / VC", "Intensity: light / heavy / in the vicinity (about 8–16 km from the airport, e.g. −RA light rain, +TSRA heavy thunderstorm with rain, VCSH showers nearby)"],
  ["TS / SH / FZ", "Thunderstorm / showers / freezing (e.g. TSRA thunderstorm with rain, SHRA rain showers, FZFG freezing fog)"],
  ["BR / FG / HZ", "Mist (visibility 1 km or more) / fog (under 1 km) / haze"],
  ["RMK", "Remarks; what follows depends on each country's practice, and the decoder does not interpret it"],
];

const FAQ_EN: [string, string][] = [
  ["Why does wind direction matter?", "Aircraft take off and land into the wind where possible. Kaohsiung's runway is 09/27 (east–west); when the wind comes from the east, aircraft use the eastward direction. A strong tailwind or crosswind means switching direction, or even delays."],
  ["How often is a METAR updated?", "A routine METAR is usually issued every 30 minutes, with a SPECI added when the weather changes suddenly. This site's \"Load\" button fetches from NOAA at most once every 5 minutes."],
  ["How is it different from an ordinary weather forecast?", "A METAR is what was actually measured at the airport, not a forecast. It is good for \"how hard is the wind blowing there, how far can you see, how low are the clouds right now\", but it cannot tell you whether it will rain tomorrow."],
  ["What happens to fields it cannot read?", "The decoder only matches rules and never guesses: fields it does not understand are listed as written. Remarks (RMK) differ from country to country, so they are not translated."],
  ["Can I use it to decide whether to fly?", "No. This is a reading aid. Use official meteorological data and dispatch procedures for flight decisions."],
  ["Why did you build this?", "I run a receiver that picks up aircraft signals, and when no aircraft are on screen my live stream cycles through the current weather report for Kaohsiung airport. The report is hard to read, so I turned it into a decoder and put it in the tools."],
];

export default function MetarGuide({ locale = "zh-Hant" }: { locale?: Locale }) {
  if (locale === "en") return <MetarGuideEn />;
  return (
    <div className="mt-2 space-y-14">
      <section>
        <SectionHeading en="How to read">每個欄位怎麼讀</SectionHeading>
        <p className="mb-4 text-sm text-(--muted) font-light leading-relaxed">
          METAR 的順序固定：種類、機場、時間、風、能見度、天氣現象、雲、氣溫露點、氣壓、趨勢。拿 <span className="font-mono text-xs">METAR RCKH 281800Z 20004KT 9999 FEW020 23/15 Q1021 NOSIG</span> 來說：
          高雄機場、28 日 18:00 UTC（台灣 29 日 02:00）、風從西南偏南（200 度）吹來 4 節、能見度 10 公里以上、2,000 英尺有少量雲、23 度、露點 15 度、1021 百帕、接下來沒有明顯變化。
        </p>
        <dl className="divide-y divide-(--border) border-y border-(--border)">
          {FIELDS.map(([code, name, body]) => (
            <div key={code} className="grid gap-x-6 gap-y-1 py-3 sm:grid-cols-[11rem_1fr]">
              <dt>
                <span className="block font-mono text-xs text-(--text)">{code}</span>
                <span className="block text-xs text-(--muted) font-light">{name}</span>
              </dt>
              <dd className="text-sm font-light leading-relaxed text-(--text)">{body}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section>
        <SectionHeading en="Flight category">飛航天氣分類</SectionHeading>
        <p className="mb-4 text-sm text-(--muted) font-light leading-relaxed">
          翻譯機會依能見度與雲幕（最低的 BKN／OVC）算出一個分類，兩個條件取比較差的那個。這是美國 FAA 常用的標準，美、日、台的航空天氣網站大多採用。
        </p>
        {/* 手機上每一列改成上下排（2026-12-01 A21s 全站掃描）：原本 min-w-[32rem] 讓手機左右捲，第三欄「大概是什麼感覺」整欄在畫面外，
            「低儀器飛／行」也被擠到斷字。跟上面「每個欄位怎麼讀」一樣：分類一行、條件一行、感覺一行；桌機照舊是表格 */}
        <table className="w-full text-left text-sm font-light max-sm:block">
          <thead className="max-sm:hidden">
            <tr className="border-b border-(--border) text-xs text-(--muted) font-mono">
              <th className="py-2 pr-4 font-normal">分類</th>
              <th className="py-2 pr-4 font-normal">條件</th>
              <th className="py-2 font-normal">大概是什麼感覺</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-(--border) max-sm:block max-sm:border-y max-sm:border-(--border)">
            {CATEGORIES.map(([code, zh, cond, feel]) => (
              <tr key={code} className="max-sm:block max-sm:py-3">
                <td className="py-2.5 pr-4 align-top whitespace-nowrap max-sm:block max-sm:p-0">
                  <span className="font-mono text-(--text)">{code}</span>
                  <span className="ml-2 text-xs text-(--muted)">{zh}</span>
                </td>
                <td className="py-2.5 pr-4 align-top max-sm:block max-sm:p-0 max-sm:mt-1">{cond}</td>
                <td className="py-2.5 align-top text-(--muted) max-sm:block max-sm:p-0 max-sm:mt-0.5">{feel}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section>
        <SectionHeading en="Abbreviations">常見縮寫</SectionHeading>
        <BulletList
          items={ABBR.map(([k, v]) => (
            <span key={k}>
              <span className="font-mono text-xs text-(--text)">{k}</span>
              <span className="text-(--muted)">　{v}</span>
            </span>
          ))}
        />
      </section>

      <section>
        <SectionHeading en="FAQ">常見問題</SectionHeading>
        <div className="divide-y divide-(--border) border-y border-(--border)">
          {FAQ.map(([q, a]) => (
            <div key={q} className="py-4">
              <h3 className="text-sm text-(--text)">{q}</h3>
              <p className="mt-1.5 text-sm font-light leading-relaxed text-(--muted)">{a}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function MetarGuideEn() {
  return (
    <div className="mt-2 space-y-14">
      <section>
        <SectionHeading>How to read each field</SectionHeading>
        <p className="mb-4 text-sm text-(--muted) font-light leading-relaxed">
          A METAR always runs in the same order: type, airport, time, wind, visibility, weather, clouds, temperature and dew point, pressure, trend. Take <span className="font-mono text-xs">METAR RCKH 281800Z 20004KT 9999 FEW020 23/15 Q1021 NOSIG</span>:
          Kaohsiung airport, 18:00 UTC on the 28th (02:00 on the 29th in Taiwan), wind from the south-southwest (200 degrees) at 4 knots, visibility 10 km or more, a few clouds at 2,000 ft, 23 degrees with a dew point of 15, 1021 hPa, and no significant change expected.
        </p>
        <dl className="divide-y divide-(--border) border-y border-(--border)">
          {FIELDS_EN.map(([code, name, body]) => (
            <div key={code} className="grid gap-x-6 gap-y-1 py-3 sm:grid-cols-[11rem_1fr]">
              <dt>
                <span className="block font-mono text-xs text-(--text)">{code}</span>
                <span className="block text-xs text-(--muted) font-light">{name}</span>
              </dt>
              <dd className="text-sm font-light leading-relaxed text-(--text)">{body}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section>
        <SectionHeading>Flight category</SectionHeading>
        <p className="mb-4 text-sm text-(--muted) font-light leading-relaxed">
          The decoder works out a category from visibility and the ceiling (the lowest BKN or OVC layer) and takes the worse of the two. This is the standard the US FAA commonly uses, and most aviation weather sites in the US, Japan and Taiwan follow it.
        </p>
        <table className="w-full text-left text-sm font-light max-sm:block">
          <thead className="max-sm:hidden">
            <tr className="border-b border-(--border) text-xs text-(--muted) font-mono">
              <th className="py-2 pr-4 font-normal">Category</th>
              <th className="py-2 pr-4 font-normal">Conditions</th>
              <th className="py-2 font-normal">What it feels like</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-(--border) max-sm:block max-sm:border-y max-sm:border-(--border)">
            {CATEGORIES_EN.map(([code, name, cond, feel]) => (
              <tr key={code} className="max-sm:block max-sm:py-3">
                <td className="py-2.5 pr-4 align-top whitespace-nowrap max-sm:block max-sm:p-0">
                  <span className="font-mono text-(--text)">{code}</span>
                  <span className="ml-2 text-xs text-(--muted)">{name}</span>
                </td>
                <td className="py-2.5 pr-4 align-top max-sm:block max-sm:p-0 max-sm:mt-1">{cond}</td>
                <td className="py-2.5 align-top text-(--muted) max-sm:block max-sm:p-0 max-sm:mt-0.5">{feel}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section>
        <SectionHeading>Common abbreviations</SectionHeading>
        <BulletList
          items={ABBR_EN.map(([k, v]) => (
            <span key={k}>
              <span className="font-mono text-xs text-(--text)">{k}</span>
              <span className="text-(--muted)">&emsp;{v}</span>
            </span>
          ))}
        />
      </section>

      <section>
        <SectionHeading>FAQ</SectionHeading>
        <div className="divide-y divide-(--border) border-y border-(--border)">
          {FAQ_EN.map(([q, a]) => (
            <div key={q} className="py-4">
              <h3 className="text-sm text-(--text)">{q}</h3>
              <p className="mt-1.5 text-sm font-light leading-relaxed text-(--muted)">{a}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
