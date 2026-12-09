import type { FaqItem } from "@/shared/registry/faq-sources";

export const AIRPORT_TO_CITY_FAQ: FaqItem[] = [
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
];
