import type { Locale } from "@/shared/i18n/config";
import { AIRPORTS } from "@/features/travel/lib/flights";
import { CITIES, GROUP_NAMES, HOTELS, MEMBERSHIPS, type Group } from "@/features/travel/lib/hotels";

// 旅行資料（飛行紀錄、住宿紀錄、旅行地球）的英文對照（2026-12-02，英文版 /en/flights、/en/hotels、/en/travel 用）。
// 只翻譯現有資料，不增減事實：不放日期、不放位置細節，跟中文頁同一條隱私規則（見 flights.ts、hotels.ts 開頭）。
// 飯店名稱是照中文清單翻譯／羅馬拼音（有官方英文名的用官方的），可能跟官方英文名略有出入，頁面上有註明。
// travel-en.test.ts 比對：每個機場／城市／飯店／會籍都有英文、沒有漢字。新增資料時這裡要一起加（型別擋機場、城市；測試擋飯店、會籍）。

/** 機場代碼 → 英文城市／機場名 */
export const AIRPORT_NAME_EN: Record<keyof typeof AIRPORTS, string> = {
  KHH: "Kaohsiung",
  TPE: "Taoyuan",
  TSA: "Taipei Songshan",
  TNN: "Tainan",
  MZG: "Penghu",
  KNH: "Kinmen",
  FUK: "Fukuoka",
  NRT: "Tokyo Narita",
  HND: "Tokyo Haneda",
  KIX: "Osaka Kansai",
  ITM: "Osaka Itami",
  NGO: "Nagoya Chubu",
  OKA: "Okinawa Naha",
  ISG: "Ishigaki",
  CTS: "Sapporo New Chitose",
  AXT: "Akita",
  ICN: "Seoul Incheon",
  HKG: "Hong Kong",
  HAN: "Hanoi",
  BKK: "Bangkok Suvarnabhumi",
  SFO: "San Francisco",
  IAH: "Houston",
};

/** 中文國家／地區 → 英文 */
export const COUNTRY_EN: Record<string, string> = {
  台灣: "Taiwan",
  日本: "Japan",
  韓國: "South Korea",
  香港: "Hong Kong",
  越南: "Vietnam",
  泰國: "Thailand",
  美國: "United States",
};

/** 航班代碼前兩碼 → 英文航空公司名（flights.ts 的 AIRLINES 是「中文 英文」，這裡只留英文） */
export const AIRLINE_EN: Record<string, string> = {
  "6J": "Solaseed Air",
  B7: "UNI Air",
  BR: "EVA Air",
  CI: "China Airlines",
  EH: "ANA Wings",
  EK: "Emirates",
  FW: "IBEX Airlines",
  GK: "Jetstar Japan",
  IT: "Tigerair Taiwan",
  JL: "Japan Airlines (JAL)",
  KE: "Korean Air",
  MM: "Peach",
  NH: "All Nippon Airways (ANA)",
  OZ: "Asiana Airlines",
  TR: "Scoot",
  UA: "United Airlines",
  VJ: "VietJet Air",
};

/** 城市 key（hotels.ts 的 CITIES）→ 英文 */
export const CITY_NAME_EN: Record<keyof typeof CITIES, string> = {
  taipei: "Taipei",
  newtaipei: "New Taipei",
  taoyuan: "Taoyuan",
  taichung: "Taichung",
  nantou: "Nantou",
  chiayi: "Chiayi",
  alishan: "Alishan",
  tainan: "Tainan",
  kaohsiung: "Kaohsiung",
  kenting: "Kenting",
  taitung: "Taitung",
  hualien: "Hualien",
  penghu: "Penghu",
  kinmen: "Kinmen",
  tokyo: "Tokyo",
  yokohama: "Yokohama",
  narita: "Narita",
  osaka: "Osaka",
  kyoto: "Kyoto",
  nagoya: "Nagoya",
  fukuoka: "Fukuoka",
  sapporo: "Sapporo",
  akita: "Akita",
  naha: "Naha",
  seoul: "Seoul",
  hongkong: "Hong Kong",
  hanoi: "Hanoi",
  bangkok: "Bangkok",
  houston: "Houston",
};

export const GROUP_NAME_EN: Record<Group, string> = {
  IHG: "IHG Hotels & Resorts",
  Marriott: "Marriott",
  Hilton: "Hilton",
  Accor: "Accor",
  "Four Seasons": "Four Seasons",
  承億: "Chengyi Hotel Collection",
  其他: "Other / independent",
};

/** 飯店英文名：跟 hotels.ts 的 HOTELS 同順序、同長度（測試擋） */
export const HOTEL_NAME_EN: string[] = [
  "OWL Hostel",
  "Chengyi Hotel Collection Taocheng Chayangzi",
  "Xirongxuan Hotel",
  "Sheraton Taitung Hotel",
  "voco Seoul Gangnam",
  "THE ROYAL GARDEN HOTEL ICONIC Naha",
  "Huatai Ruiyuan",
  "Lakeshore Hotel Hualien Taroko (Shankuo Wing)",
  "Four Points by Sheraton Seoul Station",
  "Four Seasons Hotel Seoul",
  "InterContinental Yokohama Pier 8",
  "Hotel Indigo Tokyo Shibuya",
  "Four Points Express by Sheraton Nagoya Station",
  "InterContinental Hanoi Landmark72",
  "Sofitel Legend Metropole Hanoi",
  "InterContinental Hanoi Westlake",
  "Silks Place Tainan",
  "Rihga Royal Hotel Osaka, Vignette Collection",
  "Hilton Garden Inn Osaka Umeda",
  "InterContinental Taichung Chin Mei",
  "InterContinental Sapporo",
  "Hilton Fukuoka Sea Hawk",
  "Kimpton Tsim Sha Tsui Hong Kong",
  "The Ritz-Carlton Hong Kong",
  "Holiday Inn Express Osaka City Centre Midosuji",
  "W Taipei",
  "Hotel Cozzi Tainan Ximen",
  "Hotel Indigo Alishan",
  "Chengyi Hotel Kaohsiung",
  "Oute Wenlv Kinmen",
  "ANA Crowne Plaza Fukuoka",
  "Forte Hotel Xizhi",
  "Crowne Plaza Tainan Dawan",
  "Vignette Collection Sindhorn Midtown Hotel Bangkok",
  "Holiday Inn Bangkok Sukhumvit",
  "Crowne Plaza Bangkok Lumpini Park",
  "InterContinental Bangkok Sukhumvit",
  "ANA Crowne Plaza Kyoto",
  "voco Osaka Central",
  "InterContinental Kaohsiung",
  "voco Chiayi Fullon",
  "Holiday Inn Express Taichung Fengchia",
  "Holiday Inn Express Taipei Main Station",
  "InterContinental Tokyo Bay",
  "Holiday Inn Express Chiayi",
  "Holiday Inn Express Kaohsiung Love River",
  "Hotel Indigo Kaohsiung Central Park",
  "Holiday Inn Express Taichung Park",
  "InterContinental Yokohama Grand",
  "Holiday Inn Kyoto Gojo",
  "Kano Hotel Osaka Honmachi Midosuji",
  "Club Quarters Hotel Houston",
  "Lüju Wenlv Kaohsiung Yixin",
  "Toyoko Inn Osaka Hankyu Juso Station West Exit No. 1",
  "CHO Stay (Taoyuan Airport capsule hotel)",
  "Garner Hotel Osaka Honmachi Station",
  "ANA Crowne Plaza Narita",
  "Sotetsu Fresa Inn Tokyo Kanda",
  "ANA Crowne Plaza Akita",
  "Chengyi Hotel Collection Kenting Yake Xiaobandao",
  "Holiday Inn Express Taoyuan",
  "Novotel Taipei Taoyuan International Airport",
  "Hotel dùa",
  "Queke Hotel New Taipei Luzhou",
  "Qutao Manlv Taitung",
  "Sanhao Xinglu Taichung",
  "Chengyi Hotel Collection Hualien Shanzhidao",
  "Courtyard by Marriott Taipei",
  "Taoxi Airport City Hotel New Wing",
  "Mupinju Space Inn",
  "Four Points by Sheraton Penghu",
  "Dongmen No. 3 Capsule Hotel",
  "Chengyi Hotel Collection Tamsui Chuifeng",
  "Moxy Taichung",
  "Pudi City Capsule Hotel Taipei Main Station",
  "Tiange Hotel Taipei Jiantan",
  "Black Bear Capsule Hotel Taipei Bridge",
  "Hotel Indigo Taipei Dazhi",
];

/** 會籍：跟 hotels.ts 的 MEMBERSHIPS 同順序（program、tier 的英文）；測試擋長度跟漢字 */
export const MEMBERSHIP_EN: { program: string; tier?: string }[] = [
  { program: "IHG One Rewards", tier: "Diamond" },
  { program: "InterContinental Ambassador", tier: "Ambassador" },
  { program: "GHA DISCOVERY", tier: "Titanium" },
  { program: "Hilton Honors", tier: "Gold" },
  { program: "Marriott Bonvoy", tier: "Gold Elite" },
  { program: "Best Western Rewards", tier: "Diamond Select" },
  { program: "Radisson Rewards", tier: "Premium" },
  { program: "China Airlines Dynasty Flyer", tier: "Gold (SkyTeam Elite Plus)" },
  { program: "Priority Pass", tier: "Prestige, unlimited visits" },
  { program: "American Express The Centurion Lounge" },
  { program: "MSC Voyagers Club", tier: "Gold" },
  { program: "Avis Preferred", tier: "President's Club" },
  { program: "Hertz Gold Plus Rewards", tier: "Gold" },
];

export const MEMBERSHIP_KIND_EN: Record<string, string> = {
  飯店: "Hotels",
  航空: "Airlines",
  機場貴賓室: "Airport lounges",
  郵輪: "Cruises",
  租車: "Car rental",
};

// ── 取值函式：locale 不是 "en" 一律回中文原樣 ────────────────────────────────────
export const airportName = (code: string, locale: Locale = "zh-Hant") => (locale === "en" ? AIRPORT_NAME_EN[code] : AIRPORTS[code].name);
export const countryName = (zh: string, locale: Locale = "zh-Hant") => (locale === "en" ? (COUNTRY_EN[zh] ?? zh) : zh);
export const airlineName = (code: string, zh: Record<string, string>, locale: Locale = "zh-Hant") => (locale === "en" ? (AIRLINE_EN[code] ?? code) : (zh[code] ?? code));
export const cityName = (key: string, locale: Locale = "zh-Hant") => (locale === "en" ? CITY_NAME_EN[key] : CITIES[key].name);
export const groupName = (g: Group, locale: Locale = "zh-Hant") => (locale === "en" ? GROUP_NAME_EN[g] : GROUP_NAMES[g]);
export const hotelName = (index: number, locale: Locale = "zh-Hant") => (locale === "en" ? HOTEL_NAME_EN[index] : HOTELS[index][0]);
export const membershipEn = (index: number) => MEMBERSHIP_EN[index] ?? { program: MEMBERSHIPS[index].program };
