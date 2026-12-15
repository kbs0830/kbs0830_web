// 工具常見問答的型別與共用出處（2026-12-07 從 tool-faq.ts 拆出來）。每個工具的問答在同一個資料夾的 <slug>.ts，
// 出處只有一個工具用到的也放這裡：同一個官方頁常被好幾個工具引用，集中一份改網址時不會漏。

export interface FaqSource {
  label: string;
  /** 英文頁用的名稱（來源名稱常是日文漢字，英文頁不能有漢字） */
  labelEn?: string;
  /** 日文頁用的名稱（來源名稱是繁體中文時，日文頁要用日本漢字） */
  labelJa?: string;
  url: string;
  /** 英文頁的連結（官方有英文頁時；沒有就用 url） */
  urlEn?: string;
}

export interface FaqItem {
  q: string;
  a: string;
  qEn?: string;
  aEn?: string;
  /** 日文版（2026-12-02，日文版第一階段）：兩個都有才會在 /ja 的工具頁顯示 */
  qJa?: string;
  aJa?: string;
  /** 官方出處（稅率、規定這類一定要附） */
  source?: FaqSource;
  /** 只給日文頁的問答（2026-12-09，日文版台灣交通：日本人問的是票價、怎麼買票，中文頁的問答是待避、交會）。
   *  中文、英文頁、llms.txt、Markdown 版都不顯示；用 {@link jaOnlyFaq} 建立 */
  jaOnly?: true;
}

/** 只在日文頁顯示的問答：q／a 放同一句日文（只為了滿足型別與「題目不重複」檢查，中文側會被 toolFaq 濾掉） */
export const jaOnlyFaq = (qJa: string, aJa: string, source?: FaqSource): FaqItem => ({ q: qJa, a: aJa, qJa, aJa, source, jaOnly: true });

export const NTA_RATE: FaqSource = { label: "国税庁：消費税の軽減税率制度", url: "https://www.nta.go.jp/taxes/shiraberu/zeimokubetsu/shohi/keigenzeiritsu/index.htm" };
export const NTA_REFUND: FaqSource = { label: "国税庁：輸出物品販売場制度（リファンド方式）", labelEn: "National Tax Agency: tax-free system, refund method", url: "https://www.nta.go.jp/publication/pamph/shohi/menzei/201805/format/002.htm" };
export const NTA_QA1: FaqSource = { label: "国税庁：Q&A（リファンド方式・概要編）", labelEn: "National Tax Agency: Q&A (refund method, overview)", url: "https://www.nta.go.jp/publication/pamph/shohi/menzei/201805/pdf/0025012-025_02.pdf" };
export const NTA_QA2: FaqSource = { label: "国税庁：Q&A（リファンド方式・詳細編）", labelEn: "National Tax Agency: Q&A (refund method, detailed)", url: "https://www.nta.go.jp/publication/pamph/shohi/menzei/201805/pdf/0026006-152_01.pdf" };
export const DGPA: FaqSource = { label: "行政院人事行政總處：政府行政機關辦公日曆表", labelEn: "Taiwan DGPA: government office calendar", labelJa: "行政院人事行政総処：政府機関の公式カレンダー", url: "https://www.dgpa.gov.tw/" };
export const BUNKA_JOYO: FaqSource = { label: "文化庁：常用漢字表（2010年内閣告示）", labelEn: "Agency for Cultural Affairs: Joyo kanji list (2010)", url: "https://www.bunka.go.jp/kokugo_nihongo/sisaku/joho/joho/kijun/naikaku/kanji/index.html" };
export const METI_FREQ: FaqSource = { label: "資源エネルギー庁：電気の周波数（東日本50Hz・西日本60Hz）", labelEn: "Agency for Natural Resources and Energy: grid frequency (50 Hz east, 60 Hz west)", url: "https://energy-kyoiku.meti.go.jp/assets/114/m_energy_p48-51.pdf" };
export const CAO_HOLIDAY: FaqSource = { label: "内閣府：「国民の祝日」について", labelEn: "Cabinet Office of Japan: about national holidays", url: "https://www8.cao.go.jp/chosei/shukujitsu/gaiyou.html" };
export const FAA_AIM: FaqSource = { label: "FAA Aeronautical Information Manual 4-1（Transponder）", url: "https://www.faa.gov/air_traffic/publications/atpubs/aim_html/chap4_section_1.html" };
export const RFC7519: FaqSource = { label: "RFC 7519：JSON Web Token", url: "https://www.rfc-editor.org/rfc/rfc7519" };
export const RFC4648: FaqSource = { label: "RFC 4648：Base64", url: "https://www.rfc-editor.org/rfc/rfc4648" };
export const CF_TUNNEL: FaqSource = { label: "Cloudflare：Tunnel configuration file", url: "https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/do-more-with-tunnels/local-management/configuration-file/" };
export const NOAA_METAR: FaqSource = { label: "NOAA Aviation Weather Center：METAR", url: "https://aviationweather.gov/data/metar/" };
export const CEC: FaqSource = { label: "中央選舉委員會", url: "https://www.cec.gov.tw/" };
export const JNTO: FaqSource = { label: "日本政府観光局（JNTO）：訪日外客統計", url: "https://www.jnto.go.jp/statistics/data/visitors-statistics/" };
export const CAA: FaqSource = { label: "交通部民用航空局", url: "https://www.caa.gov.tw/" };
export const OPEN_METEO: FaqSource = { label: "Open-Meteo", url: "https://open-meteo.com/" };
export const MLIT_FEE: FaqSource = { label: "国土交通省：宅地建物取引業者が受けることのできる報酬の額（告示）", labelEn: "Ministry of Land, Infrastructure, Transport and Tourism (MLIT): Notice on the Remuneration Real Estate Transaction Agents May Receive", url: "https://www.mlit.go.jp/notice/noticedata/sgml/1970/26197000/26197000.html" };
export const MOFA_HEBON: FaqSource = { label: "外務省：ヘボン式ローマ字綴方表", url: "https://www.ezairyu.mofa.go.jp/passport/hebon.html" };
export const MS_TASK: FaqSource = { label: "Microsoft Learn：Task Scheduler Schema Elements", url: "https://learn.microsoft.com/en-us/windows/win32/taskschd/task-scheduler-schema" };
export const OURAIRPORTS: FaqSource = { label: "OurAirports", url: "https://ourairports.com/data/" };

export interface FaqEntry {
  q: string;
  a: string;
  source?: FaqSource;
}

/**
 * 兩份（以上）問答併成一份時交錯排（2026-12-10 網址合併）：工具頁底部、FAQPage JSON-LD 只輸出前 3 題，
 * 直接接在後面的話，併進來的那一份整份看不到（llms.txt 與 Markdown 版才有完整的）。交錯後前 3 題兩邊都有。
 */
export function mergeFaq<T>(...lists: T[][]): T[] {
  const out: T[] = [];
  for (let i = 0; i < Math.max(...lists.map((l) => l.length)); i++) for (const l of lists) if (i < l.length) out.push(l[i]);
  return out;
}
