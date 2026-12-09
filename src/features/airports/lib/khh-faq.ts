// /airports/khh 與 /en/airports/khh 的常見問答（2026-12-02，流量待辦「小港機場航班動態」）。
// 只寫查得到、確定的事實：地址、航廈、捷運出口取自高雄國際航空站官網（kia.gov.tw，2026-12-02 讀過首頁、交通資訊、設施服務頁），
// 其餘是這個頁面自己的做法（更新頻率、延誤怎麼標）。不寫雷達位置、不放中文本名。
// 回傳 ToolFaq 吃的格式（q／a／source）。
import type { FaqEntry } from "@/shared/registry/faq-sources";
import type { Locale } from "@/shared/i18n/config";

const KIA = "https://www.kia.gov.tw";
const TRANS = { label: "高雄國際航空站：交通資訊", url: `${KIA}/TRANS.html` };
const TRANS_EN = { label: "Kaohsiung International Airport: transport (in Chinese)", url: `${KIA}/TRANS.html` };
const FIDS = { label: "高雄國際航空站：即時航班", url: `${KIA}/FIDS.html` };
const FIDS_EN = { label: "Kaohsiung International Airport: live flights (in Chinese)", url: `${KIA}/FIDS.html` };
const FAC = { label: "高雄國際航空站：設施服務", url: `${KIA}/FACNSER.html` };
const FAC_EN = { label: "Kaohsiung International Airport: facilities and services (in Chinese)", url: `${KIA}/FACNSER.html` };

const ZH: FaqEntry[] = [
  {
    q: "小港機場（高雄國際機場）在哪裡？怎麼去？",
    a: "高雄國際機場（小港機場，KHH）在高雄市小港區中山四路 2 號。最方便的是搭高雄捷運紅線到 R4「高雄國際機場站」：2 號出口通國內線航廈、6 號出口通國際線航廈。也可以搭計程車或公路客運（9117、9117A、9117B 往墾丁、枋寮，111 往臺南）。",
    source: TRANS,
  },
  {
    q: "小港機場國際線、國內線航廈在同一棟嗎？",
    a: "不是，國內線、國際線是兩棟航廈；從國內航廈入口處的左手邊可以前往國際航廈。搭哪一棟看你的航班是國內線還是國際線，出發前以航空公司與機場的通知為準。",
    source: TRANS,
  },
  {
    q: "怎麼查小港機場的航班有沒有延誤、取消？",
    a: "開這頁就看得到：最上面是接下來 1 小時的出發、抵達班機，延誤和取消用警示色標出；預計時間跟表定不同時，表定時間會被劃掉、旁邊是預計／實際時間。也可以在「今天全部航班」輸入航班號（例如 CI 開頭的代碼）或目的地直接找。延誤原因與補償以航空公司、機場公告為準。",
    source: FIDS,
  },
  {
    q: "小港機場今天有延誤嗎？延誤是怎麼算的？",
    a: "最上面的「今日延誤・準點」是用機場看板即時算的：實際或預計時間比表定晚超過 15 分鐘算延誤，準點率只算已經飛走或已經到的班次，取消整天都算。展開可以看是哪幾班、晚幾分鐘。這是看板資料的整理，不是官方統計；延誤原因與補償以航空公司、機場公告為準。",
    source: FIDS,
  },
  {
    q: "小港機場現在天氣會影響起降嗎？",
    a: "頁面會把機場最新的 METAR 天氣電報翻成白話（風向風速、能見度、雲、降雨或霧），並用保守的說法提醒：例如側風偏大、能見度低、有雷暴時「可能延誤」。這只是提醒，不是起降許可，也不保證能飛或不能飛；各航空公司、機型的限制不同，一切以航空公司與機場公告為準。",
  },
  {
    q: "颱風天小港機場的飛機能飛嗎？",
    a: "不能只看天氣電報判斷：METAR 不會寫颱風，而且颱風期間是否停飛由航空公司與機場決定。這頁會在風很強、雨很大時用警示色標出「可能明顯影響起降」，但要確認航班請看航空公司公告、中央氣象署的颱風消息，以及上面這張當天的延誤與取消清單。",
    source: { label: "中央氣象署", url: "https://www.cwa.gov.tw/" },
  },
  {
    q: "這頁的小港機場航班資料多久更新一次？",
    a: "伺服器每 3 分鐘向高雄國際航空站的政府開放資料抓一次，頁面開著會自己刷新；時間都是台灣時間。機場網站暫時讀不到時，會顯示上一次抓到的資料，並標明資料更新的時間。",
    source: FIDS,
  },
  {
    q: "搭國際線要提早多久到小港機場？",
    a: "機場提醒旅客在起飛前 40 分鐘到達候機室；報到、行李託運與安檢需要的時間，依航空公司規定，建議比這個時間再早很多出門。",
    source: FAC,
  },
  {
    q: "桃園機場今天有延誤嗎？這頁有桃園、松山、台中機場的航班嗎？",
    a: "這頁目前沒有，只有小港（高雄）和福岡兩座機場，所以也不提供桃園的延誤統計。小港用的是高雄國際航空站公開的資料，其他機場沒有同樣能穩定取用的公開資料，與其放不準的資料，這頁先不放。",
  },
];

const EN: FaqEntry[] = [
  {
    q: "Where is Kaohsiung Airport (KHH) and how do I get there?",
    a: "Kaohsiung International Airport (KHH) is at No. 2, Zhongshan 4th Road, Xiaogang District, Kaohsiung. The easiest way is the Kaohsiung MRT Red Line to R4, Kaohsiung International Airport Station: Exit 2 leads to the domestic terminal and Exit 6 to the international terminal. Taxis and intercity buses (9117, 9117A and 9117B to Kenting and Fangliao, 111 to Tainan) also serve the airport.",
    source: TRANS_EN,
  },
  {
    q: "Are the international and domestic terminals in the same building?",
    a: "No, they are two separate buildings; from the left of the domestic terminal entrance you can walk to the international terminal. Go to the one that matches your flight, and confirm with your airline or the airport before you leave.",
    source: TRANS_EN,
  },
  {
    q: "How do I check whether a Kaohsiung flight is delayed or cancelled?",
    a: "Open this page: the next hour of departures and arrivals is at the top, with delays and cancellations highlighted; when the estimated time differs from the schedule, the scheduled time is struck through with the estimated or actual time beside it. You can also type a flight number or a destination into \"All of today's flights\". For reasons and compensation, rely on the airline's and the airport's announcements.",
    source: FIDS_EN,
  },
  {
    q: "Is Kaohsiung Airport running late today, and how is a delay counted?",
    a: "The \"Today so far\" block at the top is calculated live from the airport's board: a flight counts as delayed when its actual or estimated time is more than 15 minutes after the schedule; the on-time rate covers only flights that have already left or landed; cancellations count for the whole day. Expand it to see which flights and by how many minutes. It is a tally of the board, not an official statistic; for reasons and compensation rely on your airline and the airport.",
    source: FIDS_EN,
  },
  {
    q: "Will the weather at Kaohsiung Airport affect flights right now?",
    a: "The page turns the airport's latest METAR weather report into plain words (wind, visibility, clouds, rain or fog) with a cautious note, for example that a strong crosswind, low visibility or thunderstorms may cause delays. It is a reminder only, not an operating clearance, and it does not promise that flights will or will not operate; limits differ by airline and aircraft, so rely on your airline's and the airport's notices.",
  },
  {
    q: "Can planes fly into or out of Kaohsiung during a typhoon?",
    a: "You cannot tell from a weather report alone: a METAR does not mention typhoons, and whether flights are suspended is decided by the airlines and the airport. This page flags very strong wind or heavy rain as \"may affect operations\", but to confirm a flight check your airline's notice, the Central Weather Administration's typhoon news, and today's delay and cancellation list above.",
    source: { label: "Central Weather Administration (in Chinese)", url: "https://www.cwa.gov.tw/" },
  },
  {
    q: "How often is this flight data updated?",
    a: "The server fetches Kaohsiung International Airport's open data every 3 minutes, and the page refreshes itself while open. All times are Taiwan time. If the airport site cannot be read, the last data fetched is shown with its update time.",
    source: FIDS_EN,
  },
  {
    q: "How early should I arrive at Kaohsiung Airport for an international flight?",
    a: "The airport asks passengers to arrive at the boarding area 40 minutes before departure. Check-in, baggage drop and security take extra time that depends on the airline, so leave home well before that.",
    source: FAC_EN,
  },
  {
    q: "Is Taoyuan Airport delayed today? Does this page cover Taoyuan, Songshan or Taichung?",
    a: "Not at the moment: only Kaohsiung and Fukuoka, so there is no Taoyuan delay tally here. Kaohsiung uses data published by Kaohsiung International Airport; the other Taiwan airports do not have equally reliable public data that this site can use, so they are left out rather than shown inaccurately.",
  },
];

export const khhFaq = (locale: Locale): FaqEntry[] => (locale === "en" ? EN : ZH);
