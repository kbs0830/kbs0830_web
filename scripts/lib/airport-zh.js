// 直播畫面「焦點航班」卡片的機場／國家中文名（IATA 三碼 → 中文）。
// 航線資料來自 adsbdb（只有英文名）；這張表只放「從高雄起降的航線上常見的機場」，查不到的畫面退回 adsbdb 的英文城市名。
// 只放機場本身的公開資訊（名稱），座標由 adsbdb 提供。CommonJS（radar-live.js 用），不要改成 ESM。

/** IATA → 中文（城市／機場） */
const AIRPORT_ZH = {
  // 台灣
  KHH: "高雄", TPE: "台北桃園", TSA: "台北松山", RMQ: "台中", TNN: "台南", CYI: "嘉義", HUN: "花蓮", TTT: "台東",
  MZG: "澎湖", KNH: "金門", LZN: "馬祖南竿", MFK: "馬祖北竿", GNI: "綠島", KYD: "蘭嶼", WOT: "望安", CMJ: "七美", PIF: "屏東",
  // 港澳中國
  HKG: "香港", MFM: "澳門", PVG: "上海浦東", SHA: "上海虹橋", PEK: "北京首都", PKX: "北京大興", CAN: "廣州", SZX: "深圳",
  XMN: "廈門", FOC: "福州", HGH: "杭州", NKG: "南京", CKG: "重慶", CTU: "成都天府", TFU: "成都天府", WUH: "武漢", CSX: "長沙",
  TAO: "青島", TSN: "天津", SHE: "瀋陽", DLC: "大連", KMG: "昆明", XIY: "西安", ZUH: "珠海", NNG: "南寧", HAK: "海口", SYX: "三亞", TNA: "濟南", CGO: "鄭州", HFE: "合肥", NGB: "寧波", WNZ: "溫州", KHN: "南昌", TYN: "太原", HRB: "哈爾濱", CGQ: "長春",
  URC: "烏魯木齊", LHW: "蘭州", KWE: "貴陽", LJG: "麗江", JJN: "泉州", WUX: "無錫", YNT: "煙台",
  // 日本
  NRT: "東京成田", HND: "東京羽田", KIX: "大阪關西", ITM: "大阪伊丹", NGO: "名古屋", FUK: "福岡", CTS: "札幌新千歲", OKA: "沖繩那霸",
  KOJ: "鹿兒島", KMJ: "熊本", NGS: "長崎", HIJ: "廣島", SDJ: "仙台", TAK: "高松", MYJ: "松山", KMI: "宮崎", OIT: "大分", ISG: "石垣",
  MMY: "宮古", SHI: "下地島", AOJ: "青森", KMQ: "小松", TOY: "富山", UKB: "神戶", HKD: "函館", AKJ: "旭川",
  OKJ: "岡山", KIJ: "新潟", HSG: "佐賀", KKJ: "北九州", UBJ: "山口宇部", IWJ: "石見", TTJ: "鳥取", YGJ: "米子", MBE: "紋別", KUH: "釧路",
  OBO: "帶廣", MMB: "女滿別", FKS: "福島", GAJ: "山形", HNA: "花卷", AXT: "秋田", IBR: "茨城", SHM: "南紀白濱", TKS: "德島", KCZ: "高知",
  FSZ: "靜岡", MMJ: "松本", NKM: "名古屋小牧", KUM: "屋久島", TNE: "種子島", AMX: "奄美", UEO: "久米島",
  // 韓國
  ICN: "首爾仁川", GMP: "首爾金浦", PUS: "釜山", CJU: "濟州", TAE: "大邱", CJJ: "清州", MWX: "務安", YNY: "襄陽", USN: "蔚山", KWJ: "光州", RSU: "麗水", HIN: "晉州", KUV: "群山", WJU: "原州", CHF: "鎮海",
  // 東南亞與其他
  BKK: "曼谷素萬那普", DMK: "曼谷廊曼", CNX: "清邁", HKT: "普吉", SIN: "新加坡", KUL: "吉隆坡", BKI: "亞庇", PEN: "檳城", LGK: "蘭卡威", KCH: "古晉", JHB: "新山", TWU: "斗湖", SBW: "詩巫", MYY: "美里", KBR: "哥打巴魯", IPH: "怡保",
  MNL: "馬尼拉", CRK: "克拉克", CEB: "宿霧", KLO: "卡里博", DVO: "納卯", ILO: "伊洛伊洛", PPS: "公主港", TAG: "保和", MPH: "長灘島", LAO: "拉瓦格", TAC: "獨魯萬", BCD: "巴科洛德", CGY: "卡加延德奧羅", ZAM: "三寶顏", SGN: "胡志明市", HAN: "河內", DAD: "峴港", CXR: "芽莊", PQC: "富國島",
  REP: "暹粒", PNH: "金邊", RGN: "仰光", DPS: "峇里島", CGK: "雅加達", SUB: "泗水", DEL: "德里", BOM: "孟買", UTP: "芭達雅", USM: "蘇美島", KBV: "喀比", HDY: "合艾", URT: "素叻他尼", CEI: "清萊", UBP: "烏汶", VTE: "永珍", LPQ: "龍坡邦", HPH: "海防", VII: "榮市", HUI: "順化", VCA: "芹苴", DLI: "大叻", UIH: "歸仁", BMV: "邦美蜀", MDL: "曼德勒", DAC: "達卡", CMB: "可倫坡", KTM: "加德滿都", MLE: "馬爾地夫", BLR: "班加羅爾", MAA: "清奈", HYD: "海德拉巴", CCU: "加爾各答", BWN: "斯里巴加灣", ULN: "烏蘭巴托", ALA: "阿拉木圖", TAS: "塔什干",
  NAN: "楠迪", GUM: "關島", SPN: "塞班", PER: "伯斯", ADL: "阿德雷德", CNS: "凱恩斯", OOL: "黃金海岸", CHC: "基督城", HNL: "檀香山", ORD: "芝加哥", ATL: "亞特蘭大", DFW: "達拉斯", IAH: "休士頓", SJC: "聖荷西", ONT: "安大略", PDX: "波特蘭", YYZ: "多倫多", ANC: "安克拉治", EWR: "紐約紐華克", BOS: "波士頓", IAD: "華盛頓杜勒斯", DEN: "丹佛", LAS: "拉斯維加斯", PHX: "鳳凰城",
  MUC: "慕尼黑", ZRH: "蘇黎世", VIE: "維也納", FCO: "羅馬", MAD: "馬德里", BCN: "巴塞隆納", LGW: "倫敦蓋特威克", MAN: "曼徹斯特", DUB: "都柏林", CPH: "哥本哈根", HEL: "赫爾辛基", PRG: "布拉格", BRU: "布魯塞爾", MXP: "米蘭", ATH: "雅典", SVO: "莫斯科", AUH: "阿布達比", JED: "吉達", RUH: "利雅德", BAH: "巴林", KWI: "科威特", CAI: "開羅", JNB: "約翰尼斯堡", NBO: "奈洛比", ADD: "阿迪斯阿貝巴",
  SYD: "雪梨", MEL: "墨爾本", BNE: "布里斯本", AKL: "奧克蘭", LAX: "洛杉磯", SFO: "舊金山", SEA: "西雅圖", JFK: "紐約甘迺迪",
  YVR: "溫哥華", LHR: "倫敦希斯洛", CDG: "巴黎戴高樂", FRA: "法蘭克福", AMS: "阿姆斯特丹", DXB: "杜拜", DOH: "杜哈", IST: "伊斯坦堡",
};

/** ISO 國碼 → 中文 */
const COUNTRY_ZH = {
  TW: "台灣", JP: "日本", KR: "韓國", HK: "香港", MO: "澳門", CN: "中國", TH: "泰國", SG: "新加坡", MY: "馬來西亞", PH: "菲律賓",
  VN: "越南", ID: "印尼", KH: "柬埔寨", MM: "緬甸", IN: "印度", AU: "澳洲", NZ: "紐西蘭", US: "美國", CA: "加拿大", GB: "英國",
  FR: "法國", DE: "德國", NL: "荷蘭", AE: "阿聯", QA: "卡達", TR: "土耳其", MN: "蒙古", LA: "寮國", BN: "汶萊",
};

/** 上面「日本」區的 IATA 代碼（新增欄位，2026-12-13；新增日本機場時兩邊都要加，khh-punctuality 的單元測試會檢查對得上） */
const JAPAN_IATA = [
  "NRT", "HND", "KIX", "ITM", "NGO", "FUK", "CTS", "OKA", "KOJ", "KMJ", "NGS", "HIJ",
  "SDJ", "TAK", "MYJ", "KMI", "OIT", "ISG", "MMY", "SHI", "AOJ", "KMQ", "TOY", "UKB",
  "HKD", "AKJ", "OKJ", "KIJ", "HSG", "KKJ", "UBJ", "IWJ", "TTJ", "YGJ", "MBE", "KUH",
  "OBO", "MMB", "FKS", "GAJ", "HNA", "AXT", "IBR", "SHM", "TKS", "KCZ", "FSZ", "MMJ",
  "NKM", "KUM", "TNE", "AMX", "UEO",
];

module.exports = { AIRPORT_ZH, COUNTRY_ZH, JAPAN_IATA };
