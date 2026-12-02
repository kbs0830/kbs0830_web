import { stationWikiUrl } from "./sources";

// 北捷轉乘站的月台資料與同月台轉乘（2026-12-02）。
// 出處：維基百科各站條目的「車站構造／車站樓層／車站月台」（條目引註臺北市政府捷運工程局資料，條目內的連結多已失效），
// 4 座同月台平行轉乘站另以「跨月台轉車站」條目為準。沒有逐站讀到的資料不寫，頁面標「請看站內指標」。
// 高捷的月台形式全部來自高捷官網逐站頁（krtc-stations.json），不在這裡。

export type PlatformType = "island" | "side" | "island-stacked";

export interface TrtcTransfer {
  zh: string;
  en: string;
  /** 兩個站號，順序跟 lines 一致 */
  codes: [string, string];
  /** 每條線在這站的月台型式；沒讀到可靠資料就是 null */
  lines: { prefix: string; type: PlatformType | null }[];
  /** 維基百科條目標題 */
  wiki: string;
  /** 十字交岔：兩線月台上下交疊但不在同一層，無須出站、在月台間上下樓轉乘 */
  cross?: boolean;
}

export const TRTC_TRANSFERS: TrtcTransfer[] = [
  { zh: "古亭", en: "Guting", codes: ["G09", "O05"], lines: [{ prefix: "G", type: "island-stacked" }, { prefix: "O", type: "island-stacked" }], wiki: "古亭站" },
  { zh: "中正紀念堂", en: "Chiang Kai-Shek Memorial Hall", codes: ["R08", "G10"], lines: [{ prefix: "R", type: "island-stacked" }, { prefix: "G", type: "island-stacked" }], wiki: "中正紀念堂站" },
  { zh: "東門", en: "Dongmen", codes: ["R07", "O06"], lines: [{ prefix: "R", type: "island-stacked" }, { prefix: "O", type: "island-stacked" }], wiki: "東門站 (臺北市)" },
  { zh: "西門", en: "Ximen", codes: ["BL11", "G12"], lines: [{ prefix: "BL", type: "island-stacked" }, { prefix: "G", type: "island-stacked" }], wiki: "西門站 (臺北市)" },
  { zh: "台北車站", en: "Taipei Main Station", codes: ["R10", "BL12"], lines: [{ prefix: "R", type: null }, { prefix: "BL", type: null }], wiki: "臺北車站" },
  { zh: "中山", en: "Zhongshan", codes: ["R11", "G14"], lines: [{ prefix: "R", type: "island" }, { prefix: "G", type: "island" }], wiki: "中山站 (臺北市)" },
  { zh: "民權西路", en: "Minquan W. Rd.", codes: ["R13", "O11"], lines: [{ prefix: "R", type: "island" }, { prefix: "O", type: "island" }], wiki: "民權西路站" },
  { zh: "松江南京", en: "Songjiang Nanjing", codes: ["G15", "O08"], lines: [{ prefix: "G", type: "side" }, { prefix: "O", type: "island" }], wiki: "松江南京站", cross: true },
  { zh: "南京復興", en: "Nanjing Fuxing", codes: ["BR11", "G16"], lines: [{ prefix: "BR", type: "side" }, { prefix: "G", type: "island" }], wiki: "南京復興站" },
  { zh: "忠孝復興", en: "Zhongxiao Fuxing", codes: ["BR10", "BL15"], lines: [{ prefix: "BR", type: "side" }, { prefix: "BL", type: "island" }], wiki: "忠孝復興站" },
  { zh: "忠孝新生", en: "Zhongxiao Xinsheng", codes: ["O07", "BL14"], lines: [{ prefix: "O", type: "island" }, { prefix: "BL", type: "island" }], wiki: "忠孝新生站" },
  { zh: "大安", en: "Daan", codes: ["BR09", "R05"], lines: [{ prefix: "BR", type: "side" }, { prefix: "R", type: "island" }], wiki: "大安站 (臺北市)" },
  { zh: "南港展覽館", en: "Taipei Nangang Exhibition Center", codes: ["BR24", "BL23"], lines: [{ prefix: "BR", type: "island" }, { prefix: "BL", type: "island" }], wiki: "南港展覽館站" },
];

export const transferWikiUrl = (t: TrtcTransfer) => stationWikiUrl(t.wiki);

export const PLATFORM_TYPE: Record<PlatformType, { zh: string; en: string }> = {
  island: { zh: "島式月台（一座月台，兩側各停一個方向）", en: "Island platform (one platform, a track on each side)" },
  side: { zh: "側式月台（兩座月台，軌道在中間）", en: "Side platforms (two platforms, tracks in the middle)" },
  "island-stacked": { zh: "島式疊式月台（兩層島式月台上下重疊，兩條線共用）", en: "Stacked island platforms (two levels, each shared by both lines)" },
};

// 同月台平行轉乘：4 座。每個月台層是一座島式月台，兩側各停一條線。
// level：upper＝上層（上行方向）、lower＝下層（下行方向）。floor 是樓層。方向用終點站表示。
export interface CrossPlatformStop {
  /** 月台編號（站內指標寫的「一月台」等） */
  no: number;
  level: "upper" | "lower";
  floorZh: string;
  floorEn: string;
  line: string;
  /** 往哪個方向（終點站），中英文 */
  toZh: string;
  toEn: string;
}

export interface CrossPlatformStation {
  zh: string;
  en: string;
  codes: [string, string];
  stops: CrossPlatformStop[];
  noteZh?: string;
  noteEn?: string;
  wiki: string;
}

export const CROSS_PLATFORM: CrossPlatformStation[] = [
  {
    zh: "古亭", en: "Guting", codes: ["G09", "O05"], wiki: "古亭站",
    stops: [
      { no: 1, level: "upper", floorZh: "地下二樓", floorEn: "B2", line: "G", toZh: "松山", toEn: "Songshan" },
      { no: 2, level: "upper", floorZh: "地下二樓", floorEn: "B2", line: "O", toZh: "蘆洲／迴龍", toEn: "Luzhou / Huilong" },
      { no: 3, level: "lower", floorZh: "地下三樓", floorEn: "B3", line: "G", toZh: "新店／台電大樓", toEn: "Xindian / Taipower Building" },
      { no: 4, level: "lower", floorZh: "地下三樓", floorEn: "B3", line: "O", toZh: "南勢角", toEn: "Nanshijiao" },
    ],
  },
  {
    zh: "中正紀念堂", en: "Chiang Kai-Shek Memorial Hall", codes: ["R08", "G10"], wiki: "中正紀念堂站",
    stops: [
      { no: 1, level: "upper", floorZh: "地下二樓", floorEn: "B2", line: "R", toZh: "淡水／北投", toEn: "Tamsui / Beitou" },
      { no: 2, level: "upper", floorZh: "地下二樓", floorEn: "B2", line: "G", toZh: "松山", toEn: "Songshan" },
      { no: 3, level: "lower", floorZh: "地下三樓", floorEn: "B3", line: "R", toZh: "象山／大安", toEn: "Xiangshan / Daan" },
      { no: 4, level: "lower", floorZh: "地下三樓", floorEn: "B3", line: "G", toZh: "新店／台電大樓", toEn: "Xindian / Taipower Building" },
    ],
  },
  {
    zh: "西門", en: "Ximen", codes: ["BL11", "G12"], wiki: "西門站 (臺北市)",
    stops: [
      { no: 1, level: "upper", floorZh: "地下二樓", floorEn: "B2", line: "BL", toZh: "南港展覽館", toEn: "Nangang Exhibition Center" },
      { no: 2, level: "upper", floorZh: "地下二樓", floorEn: "B2", line: "G", toZh: "松山", toEn: "Songshan" },
      { no: 3, level: "lower", floorZh: "地下三樓", floorEn: "B3", line: "BL", toZh: "頂埔", toEn: "Dingpu" },
      { no: 4, level: "lower", floorZh: "地下三樓", floorEn: "B3", line: "G", toZh: "新店／台電大樓", toEn: "Xindian / Taipower Building" },
    ],
  },
  {
    zh: "東門", en: "Dongmen", codes: ["R07", "O06"], wiki: "東門站 (臺北市)",
    noteZh: "東門跟另外三站不一樣：同一層的兩條線不是同一個行車方向，所以「同月台」的組合不同。",
    noteEn: "Dongmen differs from the other three: the two lines on one level do not run in the same direction, so the same-platform pairs are different.",
    stops: [
      { no: 1, level: "upper", floorZh: "地下二樓", floorEn: "B2", line: "O", toZh: "迴龍／蘆洲", toEn: "Huilong / Luzhou" },
      { no: 2, level: "upper", floorZh: "地下二樓", floorEn: "B2", line: "R", toZh: "淡水／北投", toEn: "Tamsui / Beitou" },
      { no: 3, level: "lower", floorZh: "地下四樓", floorEn: "B4", line: "O", toZh: "南勢角", toEn: "Nanshijiao" },
      { no: 4, level: "lower", floorZh: "地下四樓", floorEn: "B4", line: "R", toZh: "象山", toEn: "Xiangshan" },
    ],
  },
];

/** 從 a 轉到 b：同層（同一座島式月台）→ "same"；不同層 → "up" / "down"（b 在 a 的上面或下面） */
export function transferKind(a: CrossPlatformStop, b: CrossPlatformStop): "same" | "up" | "down" {
  if (a.level === b.level) return "same";
  return b.level === "upper" ? "up" : "down";
}
