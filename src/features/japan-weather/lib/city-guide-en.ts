import type { JpCityId } from "@/shared/registry/weather-cities";

// 每月特色的英文版（2026-12-02，天氣頁英文版）：條目順序、數量跟 city-guide.ts 的 HIGHLIGHTS 完全一致（city-guide-en.test.ts 會擋）。
// 英文頁不能有漢字，所以地名、祭典用羅馬字／通用英文名；花期這類每年會變的一律寫 usually／typically。
export const HIGHLIGHTS_EN: Partial<Record<JpCityId, Partial<Record<number, string[]>>>> = {
  sapporo: {
    1: ["Deepest snow of the year; ski season (usually December to March)"],
    2: ["Sapporo Snow Festival (Odori Park, usually about a week in early February)", "Ski season"],
    3: ["Snow is still on the ground; melting starts around the end of the month and pavements get slushy"],
    4: ["Cherry blossoms usually open from late April to early May (JMA phenology observations)"],
    5: ["Fresh greenery and lilacs; the Odori Park Lilac Festival is usually around late May"],
    6: ["YOSAKOI Soran Festival (usually early June); Hokkaido Shrine Festival (June 14–16)"],
    7: ["Lavender usually peaks from mid to late July (around Furano)", "The Odori Park summer beer garden usually starts in late July"],
    8: ["The Odori Park beer garden usually runs until mid-August"],
    9: ["Autumn comes early; leaves start to turn in the hills around the end of the month"],
    10: ["Autumn leaves in the city are usually mid to late October; first snow is possible from late October"],
    11: ["From late November the White Illumination lights up Odori Park until late December"],
    12: ["White Illumination and the Munich Christmas Market (usually late November to December 25)"],
  },
  naha: {
    1: ["Cherry blossoms (Taiwan cherry) usually start in late January around Nago, the earliest in Japan", "Whale watching (Zamami, usually late December to the end of March)"],
    2: ["Japanese pro baseball teams hold spring training in Okinawa from February 1"],
    3: ["Beaches usually open for swimming from around late March; the sea is still cool"],
    5: ["The rainy season usually starts in early May (JMA normals)"],
    6: ["The rainy season usually ends in late June (JMA normals), followed by full summer"],
    7: ["Peak summer and swimming season; typhoon season begins"],
    8: ["One of the months when typhoons are most likely to disrupt flights"],
    10: ["Naha Great Tug-of-War (usually a weekend in early to mid October)"],
    11: ["Typhoon season is over and the weather is pleasant, with fewer crowds than in summer"],
    12: ["Whale-watching season usually starts in late December"],
  },
  kyoto: {
    1: ["New Year shrine visits (Fushimi Inari, Yasaka Shrine and others are very crowded on January 1–3)"],
    2: ["Plum blossoms at Kitano Tenmangu, usually early February to mid March; the Plum Blossom Festival is on February 25"],
    3: ["Cherry blossoms usually start to open in late March (JMA phenology observations)"],
    4: ["Cherry blossoms usually peak around early April, the busiest time for visitors"],
    5: ["Aoi Festival (May 15); fresh greenery, and the Kibune riverside dining usually opens in May"],
    6: ["The rainy season in the Kinki region usually runs from early June to mid July"],
    7: ["Gion Festival (all of July; the main float parades are on July 17 and 24); the basin is hot and humid"],
    8: ["Gozan Okuribi bonfires (August 16); one of the hottest months, in a basin"],
    10: ["Festival of the Ages (October 22) and the Kurama Fire Festival (October 22)"],
    11: ["Autumn leaves usually peak from mid November to early December (JMA phenology observations)"],
    12: ["Late autumn leaves usually last until early December; New Year's Eve temple bells on December 31"],
  },
  nagoya: {
    1: ["New Year shrine visits (Atsuta Shrine); the cold \"Ibuki-oroshi\" wind from Mt. Ibuki makes it feel colder than the thermometer says"],
    3: ["Cherry blossoms usually open in late March (around Nagoya Castle; JMA phenology observations)"],
    4: ["Cherry blossoms usually peak around early April"],
    6: ["Atsuta Festival (June 5); the rainy season in the Tokai region usually runs from early June to mid July"],
    7: ["Hot and humid; the average daily high in July already exceeds 31°C (JMA normals)"],
    8: ["The average daily high is above 33°C (JMA normals), so sun protection and water matter"],
    10: ["Nagoya Festival (usually a weekend in mid October)"],
    11: ["Autumn leaves usually peak from late November to early December"],
  },
  hiroshima: {
    1: ["Oyster season (usually October to March); New Year shrine visit on Miyajima"],
    3: ["Cherry blossoms usually open in late March (JMA phenology observations); the end of oyster season"],
    4: ["Cherry blossoms usually peak around early April"],
    5: ["Hiroshima Flower Festival (May 3–5, Golden Week)"],
    6: ["The rainy season in the Chugoku region usually runs from early June to mid July"],
    8: ["August 6: the Peace Memorial Ceremony and lantern floating"],
    10: ["Oyster season usually starts in October"],
    11: ["Autumn leaves at Momijidani on Miyajima usually peak from mid to late November; Hiroshima Dreamination lights usually start in late November"],
    12: ["Oyster season; Dreamination lights (usually until early January)"],
  },
  sendai: {
    1: ["Very cold: JMA normals put the average low below 0°C, with many snow days"],
    2: ["The average low is still below 0°C (JMA normals)"],
    4: ["Cherry blossoms usually open from early to mid April (JMA phenology observations)"],
    5: ["Sendai Aoba Festival (usually a weekend in mid May)"],
    6: ["The rainy season in southern Tohoku usually runs from mid June to late July"],
    7: ["Summer sometimes brings the cool, damp \"yamase\" east wind, so it can feel cooler than expected"],
    8: ["Sendai Tanabata Festival (August 6–8)"],
    9: ["Jozenji Street Jazz Festival (usually the second weekend of September)"],
    11: ["Autumn leaves usually peak from mid to late November (in the city)"],
    12: ["SENDAI Pageant of Starlight (usually mid December to December 31)"],
  },
  kumamoto: {
    1: ["The average low is about 1.6°C, so mornings and evenings are cold (JMA normals)"],
    3: ["The normal first-bloom date for cherry blossoms is March 22 (JMA phenology observations)"],
    4: ["The normal full-bloom date for cherry blossoms is April 1 (JMA phenology observations)"],
    6: ["The rainy season in northern Kyushu usually runs from early June to mid July; June has the most rainy days of the year (about 14)"],
    8: ["The average high is above 33°C (JMA normals) and it is muggy; protect yourself from the sun and heat and drink plenty of water"],
  },
  kagoshima: {
    1: ["Milder than northern Kyushu in winter: the average low is about 4.9°C (JMA normals)"],
    3: ["The normal first-bloom date for cherry blossoms is March 26 (JMA phenology observations)"],
    4: ["The normal full-bloom date for cherry blossoms is April 5 (JMA phenology observations)"],
    6: ["The rainy season in southern Kyushu usually runs from late May to mid July; June has the most rainy days of the year (about 16)"],
    8: ["The average high is about 33°C (JMA normals) and it is typhoon season, so keep a backup plan for bad weather"],
    11: ["Ohara Festival (November 2–3, around Tenmonkan)"],
  },
  hakodate: {
    1: ["The average low is -6°C with about 28 snow days (JMA normals); pavements are icy, so wear shoes with good grip"],
    2: ["Still snowy, with about 25 snow days (JMA normals)"],
    4: ["The normal first-bloom date for cherry blossoms is April 28 (JMA phenology observations); mornings and evenings are still cold"],
    5: ["The normal full-bloom date for cherry blossoms is May 2 (JMA phenology observations)"],
    7: ["No distinct rainy season in Hokkaido; the average high in July is about 24°C, which is cool"],
    12: ["Hakodate Christmas Fantasy (December 1–25, a Christmas tree floating on the water in front of the Red Brick Warehouses); about 26 snow days"],
  },
  kanazawa: {
    1: ["Winters on the Sea of Japan coast are wet: about 23 days with rain or snow and about 23 snow days in January (JMA normals), so an umbrella matters more than a bigger coat"],
    2: ["About 20 snow days (JMA normals); pavements are slippery"],
    4: ["The normal first-bloom date for cherry blossoms is April 3 and full bloom April 8 (JMA phenology observations)"],
    7: ["The rainy season usually runs from mid June to late July; the average high in July is about 30°C and muggy"],
    11: ["November 6: the snow crab season opens (Kano crab and Kobako crab, Kanazawa tourism association); rainy days start to increase (about 17)"],
    12: ["About 23 days with rain or snow (JMA normals); bring a compact umbrella and waterproof shoes"],
  },
  fk: {
    1: ["New Year shrine visits (Dazaifu Tenmangu)"],
    2: ["Plum blossoms at Dazaifu Tenmangu, usually early February to early March"],
    3: ["Cherry blossoms usually open in late March, early by Japanese standards (JMA phenology observations)"],
    4: ["Cherry blossoms usually peak from late March to early April"],
    5: ["Hakata Dontaku Port Festival (May 3–4)"],
    6: ["The rainy season in northern Kyushu usually runs from early June to mid July"],
    7: ["Hakata Gion Yamakasa (July 1–15; the main race is at dawn on the 15th)"],
    9: ["Hojoya festival (September 12–18, Hakozaki Shrine)"],
    11: ["Autumn leaves usually peak from late November to early December (around Dazaifu)"],
  },
};

export const highlightsEn = (id: JpCityId, month: number): string[] => HIGHLIGHTS_EN[id]?.[month] ?? [];

export const HIGHLIGHT_NOTE_EN =
  "Blossom, autumn-leaf and rainy-season dates vary from year to year, so they are written as “usually”; events are listed only when their dates are fixed each year. Check the organizer or the local tourist association for the actual schedule.";

// ── 英文版的天氣用語（跟 climate-ja.ts 同一個做法：用中文的區分名、穿著句當 key，區間與判定只有一份）──

export const MONTH_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"] as const;
export const MONTH_SHORT_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;

/** weatherLabel()（中文的一兩個字天氣）→ 英文 */
export const WEATHER_EN: Record<string, string> = { 晴: "Clear", 多雲: "Partly cloudy", 陰: "Overcast", 霧: "Fog", 雨: "Rain", 雪: "Snow", 雷雨: "Thunderstorm", "–": "–" };
export const weatherEn = (label: string) => WEATHER_EN[label] ?? label;

/** clothingAdvice()（氣溫 → 中文一句）的英文。是以台灣人的體感（偏怕冷）寫的一般建議 */
export const CLOTHING_EN: Record<string, string> = {
  "短袖、透氣的衣服，注意防曬": "short sleeves in breathable fabric, and sun protection",
  "短袖或薄長袖": "short sleeves or a thin long-sleeved top",
  "長袖，帶一件薄外套": "long sleeves, plus a light jacket",
  "薄外套或針織衫": "a light jacket or a knit sweater",
  "外套＋長褲，可以帶圍巾": "a jacket and long trousers; a scarf helps",
  "厚外套（大衣或羽絨）": "a heavy coat (wool or down)",
  "羽絨衣＋保暖內衣、手套": "a down jacket with thermal underwear and gloves",
};

type OutfitEn = { tier: string; summary: string; items: string[] };
/** outfitFor() 的區分名（中文）→ 英文 */
export const OUTFIT_EN: Record<string, OutfitEn> = {
  冬季重裝: {
    tier: "Heavy winter gear",
    summary: "It is very cold, so wear a heavy coat.",
    items: ["A down jacket or thick wool coat", "Thermal underwear plus a sweater (indoor heating is strong, so layers you can take off one by one)", "Scarf, gloves and a knit hat", "Indoor and outdoor temperatures differ a lot, so choose an outer layer that is easy to put on and off"],
  },
  "大衣・厚外套": {
    tier: "Coat or heavy jacket",
    summary: "It is on the cold side: a coat or thick jacket over a knit.",
    items: ["A coat or a thick jacket", "Long sleeves plus a knit or a thin sweater", "Mornings and evenings are colder, so a scarf comes in handy"],
  },
  "薄外套・長袖": {
    tier: "Light jacket and long sleeves",
    summary: "Comfortable by day but cool in the morning and evening: long sleeves plus a light jacket.",
    items: ["A long-sleeved top", "A light jacket, an overshirt or a light trench coat", "Carry one for the evening and take it off during the day"],
  },
  短袖加薄外套: {
    tier: "Short sleeves and a light layer",
    summary: "Warm by day, so short sleeves are enough; bring a thin layer for air conditioning and the evening.",
    items: ["Short sleeves or a thin long-sleeved top", "A light layer for air-conditioned rooms and the evening", "Sun protection"],
  },
  "夏裝・防曬": {
    tier: "Summer wear and sun protection",
    summary: "It is hot: light, breathable clothes, sun protection and plenty of water.",
    items: ["Short sleeves in breathable fabric", "A hat, sunglasses and sunscreen", "Carry a water bottle and avoid long stretches outdoors around noon"],
  },
};
