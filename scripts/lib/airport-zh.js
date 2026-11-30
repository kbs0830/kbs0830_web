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
  TAO: "青島", TSN: "天津", SHE: "瀋陽", DLC: "大連", KMG: "昆明", XIY: "西安", ZUH: "珠海", NNG: "南寧", HAK: "海口", SYX: "三亞",
  // 日本
  NRT: "東京成田", HND: "東京羽田", KIX: "大阪關西", ITM: "大阪伊丹", NGO: "名古屋", FUK: "福岡", CTS: "札幌新千歲", OKA: "沖繩那霸",
  KOJ: "鹿兒島", KMJ: "熊本", NGS: "長崎", HIJ: "廣島", SDJ: "仙台", TAK: "高松", MYJ: "松山", KMI: "宮崎", OIT: "大分", ISG: "石垣",
  MMY: "宮古", SHI: "下地島", AOJ: "青森", KMQ: "小松", TOY: "富山", UKB: "神戶", HKD: "函館", AKJ: "旭川",
  // 韓國
  ICN: "首爾仁川", GMP: "首爾金浦", PUS: "釜山", CJU: "濟州", TAE: "大邱", CJJ: "清州", MWX: "務安",
  // 東南亞與其他
  BKK: "曼谷素萬那普", DMK: "曼谷廊曼", CNX: "清邁", HKT: "普吉", SIN: "新加坡", KUL: "吉隆坡", BKI: "亞庇", PEN: "檳城",
  MNL: "馬尼拉", CRK: "克拉克", CEB: "宿霧", KLO: "卡里博", SGN: "胡志明市", HAN: "河內", DAD: "峴港", CXR: "芽莊", PQC: "富國島",
  REP: "暹粒", PNH: "金邊", RGN: "仰光", DPS: "峇里島", CGK: "雅加達", SUB: "泗水", DEL: "德里", BOM: "孟買",
  SYD: "雪梨", MEL: "墨爾本", BNE: "布里斯本", AKL: "奧克蘭", LAX: "洛杉磯", SFO: "舊金山", SEA: "西雅圖", JFK: "紐約甘迺迪",
  YVR: "溫哥華", LHR: "倫敦希斯洛", CDG: "巴黎戴高樂", FRA: "法蘭克福", AMS: "阿姆斯特丹", DXB: "杜拜", DOH: "杜哈", IST: "伊斯坦堡",
};

/** ISO 國碼 → 中文 */
const COUNTRY_ZH = {
  TW: "台灣", JP: "日本", KR: "韓國", HK: "香港", MO: "澳門", CN: "中國", TH: "泰國", SG: "新加坡", MY: "馬來西亞", PH: "菲律賓",
  VN: "越南", ID: "印尼", KH: "柬埔寨", MM: "緬甸", IN: "印度", AU: "澳洲", NZ: "紐西蘭", US: "美國", CA: "加拿大", GB: "英國",
  FR: "法國", DE: "德國", NL: "荷蘭", AE: "阿聯", QA: "卡達", TR: "土耳其", MN: "蒙古", LA: "寮國", BN: "汶萊",
};

module.exports = { AIRPORT_ZH, COUNTRY_ZH };
