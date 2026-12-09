// 捷運小工具的資料出處（2026-12-02）。每筆都是我們實際讀過的頁面；查不到的資料不寫、頁面上標「請看站內指標」。
export interface Source {
  id: string;
  label: string;
  labelEn: string;
  url: string;
}

export const SRC = {
  krtcStations: { id: "krtc-stations", label: "高雄捷運官網：各車站資訊（逐站頁的站號、站體形式、月台形式）", labelEn: "Kaohsiung Rapid Transit Corporation: station information (code, station type and platform type per station)", url: "https://www.krtc.com.tw/Guide/station_guide" },
  klrtStations: { id: "klrt-stations", label: "高雄輕軌官網：各車站資訊", labelEn: "Kaohsiung Rapid Transit Corporation: light rail station information", url: "https://www.krtc.com.tw/KLRT/station_guide" },
  trtcList: { id: "trtc-list", label: "維基百科：臺北捷運車站列表（站號與站名，引註北捷資料）", labelEn: "Wikipedia (Chinese): list of Taipei Metro stations (codes and names, citing Taipei Metro)", url: "https://zh.wikipedia.org/wiki/%E5%8F%B0%E5%8C%97%E6%8D%B7%E9%81%8B%E8%BB%8A%E7%AB%99%E5%88%97%E8%A1%A8" },
  trtcCodeRule: { id: "trtc-code-rule", label: "城市學（2025-07-09）：北捷車站編號的邏輯（轉述臺北捷運公司臉書說明）", labelEn: "City Gvm (2025-07-09): how Taipei Metro station codes work (relaying Taipei Metro's Facebook explanation, in Chinese)", url: "https://city.gvm.com.tw/article/122601" },
  trtcLineNumber: { id: "trtc-line-number", label: "Newtalk（2014-10-11）：北捷公布路線編號 1～5 與顏色", labelEn: "Newtalk (2014-10-11): Taipei Metro announces line numbers 1–5 and colours (in Chinese)", url: "https://newtalk.tw/news/view/2014-10-11/52359" },
  crossPlatform: { id: "cross-platform", label: "維基百科：跨月台轉車站（臺北段：4 座同月台平行轉乘站）", labelEn: "Wikipedia (Chinese): cross-platform interchange (Taipei section: four same-platform stations)", url: "https://zh.wikipedia.org/wiki/%E8%B7%A8%E6%9C%88%E5%8F%B0%E8%BD%89%E8%BB%8A%E7%AB%99" },
  colors: { id: "colors", label: "維基百科：Template:Rcr（鐵路路線色碼模板，北捷、高捷）", labelEn: "Wikipedia (Chinese): Template:Rcr, rail line colour codes for Taipei Metro and Kaohsiung MRT", url: "https://zh.wikipedia.org/wiki/Template:Rcr" },
} satisfies Record<string, Source>;

const wiki = (title: string) => `https://zh.wikipedia.org/wiki/${encodeURIComponent(title)}`;
export const stationWikiUrl = wiki;
