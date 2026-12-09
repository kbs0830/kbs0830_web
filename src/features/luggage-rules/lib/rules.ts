// 台日行李規定速查（2026-12-09，新工具挑題「台日行李規定」）：這東西能不能帶、放手提還是託運、入境會不會被沒收。
// 去程＝台灣出發（台灣民航局的安檢規定）＋入境日本（動物検疫所、植物防疫所、日本海關）；
// 回程＝日本出發（日本國交省）＋入境台灣（防檢署、關務署）。
// 每句都出自下面 SRC 的官方頁，2026-12-09 逐頁讀過（PDF 是下載後抽文字讀的）；**沒讀到的標 unknown、頁面寫「官方沒寫明」，不要補**。
// 查證紀錄：side-session-notes/LUGGAGE-RULES-RESEARCH-2026-12-09.md
// ⚠️ 查到跟網路文章不同的：
//   - 剪刀：日本「圓頭、刃長 6 cm 以下」可以手提；台灣民航局公告只有「塑膠安全（圓頭）剪刀」例外，其他剪刀一律託運
//   - 打火機：兩邊都是「隨身 1 個」，**連手提行李裡都不行**（要放身上），託運不行
//   - 台灣肉品罰款：法條是 1 萬～100 萬（動物傳染病防治條例 §45-1）；網路常見「首次 20 萬」官方頁沒讀到，不寫（跟 taiwan-customs 一致）
//   - 新鮮鳳梨：芒果、荔枝、香蕉不能帶進日本，鳳梨卻是「有檢查證明書＋入境檢查」就可以（植物防疫所台灣頁，2021-07-05 更新）
// 託運件數、重量不抄數字（各航空公司、票種常改），只放官網連結（AIRLINE_LINKS）。
// 規定改了：改這裡＋CHECKED，rules.test.ts 跟著改。

import { SRC as TC } from "@/features/taiwan-customs/lib/rules";
import { SRC as PB } from "@/features/power-bank/lib/rules";
import { LIMITS as TC_LIMITS } from "@/features/taiwan-customs/lib/rules";

export const CHECKED = "2026-12-09";

export interface Src {
  zh: string;
  url: string;
  /** 官方頁或文件上印的日期（發布、更新、適用日）；沒有就留空 */
  published?: string;
}

const pick = (s: { zh: string; url: string; published?: string }): Src => ({ zh: s.zh, url: s.url, published: s.published });

const SRC_RAW = {
  caaNotice: { zh: "台灣民航局：其他有影響飛航安全之虞不得攜帶進入航空器之物品名稱（公告）", url: "https://www.caa.gov.tw/FileAtt.ashx?lang=1&id=35117", published: "2024-06-18" },
  caaQa: { zh: "台灣民航局：旅客隨身行李安檢新措施問答集", url: "https://www.caa.gov.tw/FileAtt.ashx?lang=1&id=5445", published: "2008-05-06" },
  caaLighter: { zh: "台灣民航局、航空警察局：旅客攜帶打火機限制宣導海報", url: "https://www.caa.gov.tw/FileAtt.ashx?lang=1&id=20415", published: "2011-04" },
  mlitKokuji: { zh: "日本國土交通省：爆發物等輸送基準告示 別表第 18（旅客攜帶的物品）", url: "https://www.mlit.go.jp/common/001388681.pdf", published: "2026-04-24" },
  mlitDaihyo: { zh: "日本國土交通省：機內攜帶與託運有限制的物品代表例", url: "https://www.mlit.go.jp/common/001425421.pdf", published: "2026-04-24" },
  mlitLiquid: { zh: "日本國土交通省：國際線液體限量的對象清單", url: "https://www.mlit.go.jp/common/001105372.pdf", published: "2015-10-01" },
  aqsMeat: { zh: "日本動物檢疫所：肉製品等伴手禮（旅客攜帶品）", url: "https://www.maff.go.jp/aqs/tetuzuki/product/aq2.html" },
  aqsMeatZh: { zh: "日本動物檢疫所：不能攜帶肉類產品入境日本（繁體中文）", url: "https://www.maff.go.jp/aqs/languages/bring_meat_cn_han.html" },
  ppsZh: { zh: "日本植物防疫所：日本入境須知（繁體中文）", url: "https://www.maff.go.jp/pps/j/pqaqinfo_chh.html" },
  ppsTw: { zh: "日本植物防疫所：從台灣攜帶蔬果入境的條件", url: "https://www.maff.go.jp/pps/j/search/ikuni/tw.html", published: "2021-07-05" },
  ppsFaq: { zh: "日本植物防疫所：常見問題（從海外攜帶入境）", url: "https://www.maff.go.jp/pps/j/trip/oversea/faq/index.html" },
  ppsToTw: { zh: "日本植物防疫所：台灣對旅客攜帶日本農產品的檢疫條件", url: "https://www.maff.go.jp/pps/j/search/ekuni/as/taiwan/keitai.html" },
  jpCustoms: { zh: "日本海關：旅客攜帶品（免稅額度、藥品數量）", url: "https://www.customs.go.jp/english/summary/passenger.htm" },
  aphia: pick(TC.aphia),
  aphiaMeat: pick(TC.aphiaMeat),
  aphiaFine: pick(TC.aphiaFine),
  animalLaw: pick(TC.animalLaw),
  tcAlcohol: pick(TC.tobaccoAlcohol),
  tcDrugs: pick(TC.drugs),
  tcFood: pick(TC.food),
  tcEcig: pick(TC.ecig),
  pbCaa: pick(PB.caa2026),
  pbMlit: pick(PB.mlitNotice),
} satisfies Record<string, Src>;

export type SrcKey = keyof typeof SRC_RAW;
/** 每個出處都是 Src（published 只有印了日期的才有）；key 照 SRC_RAW */
export const SRC: Record<SrcKey, Src> = SRC_RAW;

// ── 判斷 ─────────────────────────────────────────────

/** 三個關卡各自的狀態：ok 可以／limit 有條件（限量、限尺寸、限隨身）／no 不行／declare 要申報檢疫／unknown 官方沒寫明／na 這關不管（不在限制清單） */
export type Gate = "ok" | "limit" | "no" | "declare" | "unknown" | "na";

/** 一句話結論 */
export type Verdict = "both" | "limit" | "check" | "carry" | "declare" | "no" | "unclear";

export interface Answer {
  /** 手提（含隨身） */
  cabin: Gate;
  /** 託運 */
  hold: Gate;
  /** 入境（去程＝日本、回程＝台灣） */
  entry: Gate;
  /** 一句理由（白話） */
  zh: string;
  src: SrcKey[];
  /** 自動推出的結論不對時才寫（例：液體藥品手提超過 100 ml 申報後可帶，不是「大的放託運」） */
  v?: Verdict;
}

export type Dir = "go" | "back";
export type Cat = "liquid" | "blade" | "fire" | "spray" | "med" | "food";

export interface Item {
  id: string;
  zh: string;
  /** 搜尋用的別名（不顯示） */
  kw: string[];
  cat: Cat;
  go: Answer;
  back: Answer;
  /** 站內更詳細的工具 */
  more?: "/tools/power-bank" | "/tools/taiwan-customs" | "/tools/japan-entry";
}

/** 三個關卡推出一句話結論：入境不行或兩種行李都不行＝不能帶；要申報優先；有查不到的＝官方沒寫明；其餘看手提／託運 */
export function verdict(a: Answer): Verdict {
  if (a.v) return a.v;
  if (a.entry === "no" || (a.cabin === "no" && a.hold === "no")) return "no";
  if (a.entry === "declare") return "declare";
  if (a.cabin === "unknown" || a.hold === "unknown" || a.entry === "unknown") return "unclear";
  if (a.cabin === "no") return "check";
  if (a.hold === "no") return "carry";
  if (a.cabin === "limit") return "limit";
  return "both";
}

export const CATS: { id: Cat; zh: string }[] = [
  { id: "liquid", zh: "液體・食品醬料" },
  { id: "blade", zh: "刀剪・工具" },
  { id: "fire", zh: "打火機・電池・電子菸" },
  { id: "spray", zh: "噴霧" },
  { id: "med", zh: "藥品" },
  { id: "food", zh: "肉品・水果・伴手禮" },
];

const L = TC_LIMITS;

export const ITEMS: Item[] = [
  // ── 液體 ──
  {
    id: "drink",
    zh: "飲料、礦泉水",
    kw: ["水", "飲料", "咖啡", "茶飲", "果汁", "保溫瓶", "水壺", "牛奶"],
    cat: "liquid",
    go: { cabin: "limit", hold: "ok", entry: "na", zh: "國際線手提每瓶不能超過 100 ml，全部裝進一個 1 公升（約 20×20 cm）可重複密封的透明夾鏈袋，每人 1 袋；大瓶放託運，或過安檢後再買。空水壺可以帶。", src: ["caaNotice", "caaQa"] },
    back: { cabin: "limit", hold: "ok", entry: "na", zh: "日本出發的國際線一樣：每瓶 100 ml 以下、裝進 1 公升以下的夾鏈袋。過了安檢在候機區買的可以帶上機，但在別國轉機可能被沒收。", src: ["mlitLiquid"] },
  },
  {
    id: "cosme",
    zh: "化妝水、乳液、防曬、牙膏",
    kw: ["保養品", "洗面乳", "香水", "隱形眼鏡藥水", "面膜", "粉底液", "睫毛膏", "唇蜜", "洗髮精", "沐浴乳", "漱口水"],
    cat: "liquid",
    go: { cabin: "limit", hold: "ok", entry: "na", zh: "液體、乳液、膏狀都算液體：手提每瓶 100 ml 以下進夾鏈袋，大瓶放託運。口紅、護唇膏、粉餅這類固態的不受限。", src: ["caaNotice", "caaQa"] },
    back: { cabin: "limit", hold: "limit", entry: "na", zh: "手提一樣 100 ml、1 公升夾鏈袋；託運時化妝品類（含噴霧）每瓶 0.5 公升以下、每人合計 2 公升以下。", src: ["mlitLiquid", "mlitKokuji"] },
  },
  {
    id: "sauce",
    zh: "醬油、味噌、果醬、布丁",
    kw: ["醬料", "調味料", "優格", "果凍", "咖哩調理包", "泡菜", "蜂蜜", "罐頭", "醃漬", "明太子", "沙拉醬", "濃湯", "湯"],
    cat: "liquid",
    go: { cabin: "limit", hold: "ok", entry: "na", zh: "罐頭、瓶裝醃漬類多含湯汁，超過 100 ml 不能手提，請放託運並包好。含肉的（肉醬、肉燥）另看「肉乾、香腸」那項。", src: ["caaQa"] },
    back: { cabin: "limit", hold: "ok", entry: "na", zh: "日本國交省的液體清單點名醬油、味噌、果醬、蜂蜜、布丁、果凍、優格、咖哩調理包、泡菜都算液體：超過 100 ml 放託運。", src: ["mlitLiquid"] },
  },
  {
    id: "alcohol",
    zh: "酒",
    kw: ["清酒", "燒酎", "威士忌", "啤酒", "梅酒", "高粱", "紅酒", "葡萄酒", "日本酒", "伏特加"],
    cat: "liquid",
    more: "/tools/taiwan-customs",
    go: { cabin: "limit", hold: "ok", entry: "limit", zh: "酒是液體，超過 100 ml 不能手提（過安檢後免稅店買的除外），放託運。入境日本免稅 3 瓶（每瓶約 760 cc）。", src: ["caaQa", "jpCustoms"] },
    back: { cabin: "limit", hold: "limit", entry: "limit", zh: `託運：酒精 24% 以下不限量；24～70% 每人 5 公升、要原包裝；超過 70% 手提託運都不行。入境台灣免稅 ${L.alcoholFreeL} 公升（滿 ${L.alcoholAge} 歲）。`, src: ["mlitKokuji", "mlitDaihyo", "tcAlcohol"] },
  },
  {
    id: "dutyfree",
    zh: "機場免稅店買的香水、酒",
    kw: ["免稅店", "免稅品", "管制區", "候機室"],
    cat: "liquid",
    go: { cabin: "ok", hold: "ok", entry: "limit", zh: "過了安檢、在管制區免稅店買的液體原則上不受 100 ml 限制；在其他國家轉機時規定不同，買之前先問店員。入境日本仍算免稅額度。", src: ["caaQa", "jpCustoms"] },
    back: { cabin: "ok", hold: "ok", entry: "limit", zh: `保安檢查後在候機區買的可以帶上機（轉機時可能被沒收）。回台灣酒的免稅額是 ${L.alcoholFreeL} 公升。`, src: ["mlitLiquid", "tcAlcohol"] },
  },
  // ── 刀剪 ──
  {
    id: "scissors",
    zh: "剪刀",
    kw: ["小剪刀", "眉剪", "裁縫剪", "鼻毛剪", "兒童剪刀"],
    cat: "blade",
    go: { cabin: "no", hold: "ok", entry: "na", zh: "台灣民航局把剪刀列在刀類，要放託運；只有塑膠安全（圓頭）剪刀可以手提。", src: ["caaNotice"] },
    back: { cabin: "limit", hold: "ok", entry: "na", zh: "日本比較寬：刀尖不尖、刃長 6 cm 以下的剪刀，還有小的修眉剪、鼻毛剪、隨身縫紉組的剪刀可以手提；其他放託運。", src: ["mlitDaihyo"] },
  },
  {
    id: "knife",
    zh: "水果刀、瑞士刀、美工刀",
    kw: ["刀", "小刀", "折疊刀", "菜刀", "刀具", "牛排刀", "多功能刀", "露營刀", "開山刀", "日本刀", "刀子"],
    cat: "blade",
    go: { cabin: "no", hold: "ok", entry: "na", zh: "各種有切割功能的刀（水果刀、菜刀、美工刀、瑞士刀…）都不能手提，要放託運；只有圓頭奶油餐刀例外。", src: ["caaNotice"] },
    back: { cabin: "no", hold: "ok", entry: "na", zh: "刀、美工刀、多功能折疊刀都不能手提，放託運；像奶油刀這種刀尖不利的可以。", src: ["mlitDaihyo"] },
  },
  {
    id: "razor",
    zh: "刮鬍刀",
    kw: ["剃刀", "電動刮鬍刀", "修眉刀", "除毛刀"],
    cat: "blade",
    go: { cabin: "unknown", hold: "ok", entry: "na", zh: "民航局公告沒點名刮鬍刀，只寫「具有切割功能之器具」要託運；T 字刮鬍刀、電動刮鬍刀能不能手提官方沒寫明，不確定就放託運。", src: ["caaNotice"] },
    back: { cabin: "limit", hold: "ok", entry: "na", zh: "T 字刮鬍刀、小的修眉刀、電動刮鬍刀可以手提；一般剃刀（折疊式直刀）不行，放託運。", src: ["mlitDaihyo"] },
  },
  {
    id: "tripod",
    zh: "相機腳架、自拍棒",
    kw: ["腳架", "三腳架", "自拍桿", "登山杖", "球棒", "高爾夫球桿", "釣竿"],
    cat: "blade",
    go: { cabin: "limit", hold: "ok", entry: "na", zh: "管徑 1 公分以上、而且收合後高度超過 60 公分的腳架要託運；球棒、高爾夫球桿、釣竿也列在要託運的運動用品。", src: ["caaNotice"] },
    back: { cabin: "unknown", hold: "unknown", entry: "na", zh: "日本國交省的代表例清單沒點名腳架、自拍棒；國交省寫清單以外的東西也可能因為形狀強度被判定不能手提，請問航空公司。", src: ["mlitDaihyo"] },
  },
  // ── 火、電池、電子菸 ──
  {
    id: "lighter",
    zh: "打火機",
    kw: ["賴打", "zippo", "煤油打火機", "拋棄式打火機"],
    cat: "fire",
    go: { cabin: "limit", hold: "no", entry: "na", zh: "每人限 1 個香菸打火機，要放身上，手提行李和託運行李裡都不行；燃料沒被吸收的（沒有棉芯的油式）不能帶。", src: ["caaLighter", "caaQa"] },
    back: { cabin: "limit", hold: "no", entry: "na", zh: "小型香菸打火機或安全火柴，二選一共 1 個，身上帶著上機；不能託運，補充用的油、瓦斯也不能帶。", src: ["mlitKokuji", "mlitDaihyo"] },
  },
  {
    id: "matches",
    zh: "火柴",
    kw: ["安全火柴", "火柴盒"],
    cat: "fire",
    go: { cabin: "limit", hold: "no", entry: "na", zh: "安全火柴每人 1 盒（跟打火機二選一），放身上；到處都能劃著的非安全火柴不能帶。", src: ["caaLighter"] },
    back: { cabin: "limit", hold: "no", entry: "na", zh: "小型安全火柴跟打火機合計 1 個，身上帶著；不能託運。", src: ["mlitKokuji"] },
  },
  {
    id: "torch",
    zh: "防風打火機、噴槍打火機",
    kw: ["藍焰打火機", "雪茄打火機", "噴槍", "打火機燃料", "打火機瓦斯"],
    cat: "fire",
    go: { cabin: "no", hold: "no", entry: "na", zh: "防風（雪茄）打火機、打火機燃料、填充罐，隨身、手提、託運全都不行。", src: ["caaLighter"] },
    back: { cabin: "no", hold: "no", entry: "na", zh: "燃料與空氣先混合再噴出的打火機（防風、噴槍式）不在可帶的範圍，補充用的油和瓦斯也不能帶。", src: ["mlitKokuji"] },
  },
  {
    id: "ecig",
    zh: "電子菸",
    kw: ["電子煙", "vape", "霧化器", "煙彈", "加熱菸"],
    cat: "fire",
    go: { cabin: "unknown", hold: "unknown", entry: "unknown", zh: "台灣民航局網頁沒查到電子菸的專條；日本出發的規定（依國際規則訂定）是只能手提、不能託運、機上不能充電。入境日本能不能帶煙油，這次沒查到官方說法。", src: ["mlitKokuji"] },
    back: { cabin: "ok", hold: "no", entry: "no", zh: "日本出發只能手提、不能託運、機上不能充電；但台灣菸害防制法禁止輸入各式電子菸，帶回台灣不行。", src: ["mlitKokuji", "tcEcig"] },
  },
  {
    id: "powerbank",
    zh: "行動電源",
    kw: ["充電寶", "鋰電池", "備用電池", "行充", "mAh"],
    cat: "fire",
    more: "/tools/power-bank",
    go: { cabin: "limit", hold: "no", entry: "na", zh: "只能手提、不能託運；台灣 2026-04-08 起每人最多 2 顆、機上不能充電。超過 160 Wh 不能帶，容量怎麼算看行動電源工具。", src: ["pbCaa"] },
    back: { cabin: "limit", hold: "no", entry: "na", zh: "只能手提、不能託運；日本 2026-04-24 起每人最多 2 顆、機上不能充電，也不要放座位上方行李櫃。", src: ["pbMlit"] },
  },
  // ── 噴霧 ──
  {
    id: "spray",
    zh: "髮膠、止汗噴霧、防蚊噴霧",
    kw: ["噴霧", "定型液", "乾洗髮", "防蚊液", "酸痛噴劑", "消毒噴霧", "酒精噴霧", "冷卻噴霧"],
    cat: "spray",
    go: { cabin: "limit", hold: "ok", entry: "na", zh: "噴霧算液體：手提每瓶 100 ml 以下進夾鏈袋；放託運不受 100 ml 限制。", src: ["caaNotice", "caaQa"] },
    back: { cabin: "limit", hold: "limit", entry: "na", zh: "化妝品、藥品類噴霧（含止汗、防蚊、消毒、酸痛噴劑）手提託運都可，每瓶 0.5 公升以下、每人合計 2 公升，噴頭要有蓋子；手提另受 100 ml 限制。", src: ["mlitDaihyo", "mlitKokuji"] },
  },
  {
    id: "pepper",
    zh: "防狼噴霧、胡椒噴霧",
    kw: ["催淚噴霧", "防身噴霧", "熊噴霧", "辣椒水"],
    cat: "spray",
    go: { cabin: "unknown", hold: "unknown", entry: "na", zh: "民航局公告沒點名防狼噴霧，航空警察局網站查證時連不上；日本出發是手提、託運都不行，建議不要帶。", src: ["caaNotice", "mlitDaihyo"] },
    back: { cabin: "no", hold: "no", entry: "na", zh: "熊噴霧、胡椒噴霧、催淚噴霧，手提、託運都不行。", src: ["mlitDaihyo"] },
  },
  {
    id: "waterproof",
    zh: "防水噴霧",
    kw: ["撥水噴霧", "防靜電噴霧", "鞋子防水"],
    cat: "spray",
    go: { cabin: "unknown", hold: "unknown", entry: "na", zh: "台灣官方頁沒寫防水噴霧；日本出發是不能手提、可以託運。出發前問航空公司。", src: ["caaNotice", "mlitLiquid"] },
    back: { cabin: "no", hold: "ok", entry: "na", zh: "日本國交省液體清單：防水噴霧、防靜電噴霧不能手提，可以託運（有量的限制）。", src: ["mlitLiquid"] },
  },
  // ── 藥品 ──
  {
    id: "medliquid",
    zh: "液體藥品、眼藥水、胰島素",
    kw: ["藥水", "糖漿", "咳嗽藥", "眼藥水", "胰島素", "針頭", "醫療用品"],
    cat: "med",
    go: { cabin: "limit", hold: "ok", entry: "limit", v: "both", zh: "旅途中要用、超過 100 ml 的藥水，在安檢線向航警說明、同意後可以手提；要在機上打的針頭也是先申報。入境日本：日本海關寫自用藥品以約 2 個月用量為限。", src: ["caaNotice", "jpCustoms"] },
    back: { cabin: "limit", hold: "ok", entry: "limit", v: "both", zh: "藥品不受 100 ml、夾鏈袋限制，但要主動跟安檢人員說是藥。回台灣：處方藥沒有處方箋限 2 個月用量。", src: ["mlitLiquid", "tcDrugs"] },
  },
  {
    id: "pills",
    zh: "感冒藥、胃藥（藥錠）",
    kw: ["成藥", "處方藥", "藥", "止痛藥", "保健食品", "維他命", "膠囊", "合利他命", "EVE"],
    cat: "med",
    more: "/tools/taiwan-customs",
    go: { cabin: "na", hold: "na", entry: "limit", zh: "錠劑不是液體，不在安檢限量清單裡。入境日本：日本海關寫自用藥品以約 2 個月用量為限。", src: ["jpCustoms"] },
    back: { cabin: "na", hold: "na", entry: "limit", zh: `回台灣：成藥每種最多 ${L.perKind} 盒、全部合計 ${L.perTotal} 盒；錠狀、膠囊保健食品同樣 ${L.perKind}／${L.perTotal}。`, src: ["tcDrugs"] },
  },
  {
    id: "baby",
    zh: "嬰兒奶粉、副食品",
    kw: ["奶粉", "嬰兒食品", "寶寶", "副食品", "嬰兒牛奶"],
    cat: "med",
    go: { cabin: "limit", hold: "ok", entry: "na", v: "both", zh: "旅途中需要、超過 100 ml 的嬰兒牛奶與食品，在安檢線向航警說明、同意後可以手提。", src: ["caaNotice", "caaQa"] },
    back: { cabin: "limit", hold: "ok", entry: "na", v: "both", zh: "機上需要的嬰幼兒食品可以帶上機，要先向安檢人員申告。", src: ["mlitLiquid"] },
  },
  // ── 肉品、水果、伴手禮（檢疫）──
  {
    id: "meat",
    zh: "肉乾、香腸、火腿、肉鬆",
    kw: ["牛肉乾", "豬肉乾", "臘肉", "培根", "肉脯", "肉燥", "滷肉", "豬肉", "牛肉", "雞肉", "和牛", "火腿", "臘腸", "肉"],
    cat: "food",
    go: { cabin: "na", hold: "na", entry: "no", zh: "肉和肉製品不能帶進日本：真空包裝、加熱過、免稅店買的、少量都不例外。違法帶入最重 3 年以下拘禁刑或 300 萬日圓以下罰金（2020-07-01 起）。", src: ["aqsMeat", "aqsMeatZh"] },
    back: { cabin: "na", hold: "na", entry: "no", zh: "肉品要附出口國政府的動物檢疫證明書、工廠還要經防檢署認可，一般伴手禮沒有；沒申報檢疫罰 1 萬到 100 萬元。", src: ["aphiaMeat", "animalLaw"] },
  },
  {
    id: "meatbun",
    zh: "肉包、肉餡水餃、肉鬆餅",
    kw: ["包子", "餃子", "小籠包", "飛機餐", "肉鬆蛋捲", "三明治", "便當"],
    cat: "food",
    go: { cabin: "na", hold: "na", entry: "no", zh: "日本植物防疫所的中文說明點名肉包、肉餡餃子、肉鬆餅、火腿三明治、飛機餐都不能帶入。", src: ["ppsZh", "aqsMeat"] },
    back: { cabin: "na", hold: "na", entry: "no", zh: "含肉的食品算肉類產品，沒有輸出國政府檢疫證明書不能帶進台灣；沒申報罰 1 萬到 100 萬元。", src: ["aphiaMeat", "animalLaw"] },
  },
  {
    id: "noodle",
    zh: "泡麵（含肉的調味包）",
    kw: ["泡麵", "杯麵", "拉麵", "肉燥包", "調理包"],
    cat: "food",
    go: { cabin: "na", hold: "na", entry: "unknown", zh: "日本動物檢疫所、植物防疫所的頁面都沒點名泡麵的肉燥包；查不到，不判斷。肉片、肉燥明顯的就當肉製品。", src: ["aqsMeat"] },
    back: { cabin: "na", hold: "na", entry: "unknown", zh: "防檢署、關務署的頁面沒寫泡麵調味包算不算肉製品；查不到，不判斷。", src: ["aphiaMeat"] },
  },
  {
    id: "egg",
    zh: "蛋（茶葉蛋、溫泉蛋）",
    kw: ["雞蛋", "茶葉蛋", "溫泉蛋", "鹹蛋", "皮蛋", "生蛋"],
    cat: "food",
    go: { cabin: "na", hold: "na", entry: "no", zh: "蛋（含蛋殼）列在日本動物檢疫的對象裡；動物檢疫所寫幾乎所有肉類與動物產品都不能帶入日本。", src: ["aqsMeat", "aqsMeatZh"] },
    back: { cabin: "na", hold: "na", entry: "unknown", zh: "防檢署、關務署的旅客頁沒寫蛋；查不到，不判斷。", src: ["aphiaMeat"] },
  },
  {
    id: "fruit",
    zh: "新鮮水果（芒果、荔枝、香蕉）",
    kw: ["芒果", "荔枝", "香蕉", "龍眼", "木瓜", "芭樂", "火龍果", "柳丁", "橘子", "蘋果", "草莓", "水蜜桃", "桃子", "葡萄", "梨", "水果", "柑橘", "哈密瓜"],
    cat: "food",
    go: { cabin: "na", hold: "na", entry: "no", zh: "芒果、荔枝、香蕉、龍眼、木瓜、芭樂、火龍果、柑橘都不能從台灣帶進日本；違規最重 3 年以下拘禁刑或 300 萬日圓以下罰金。", src: ["ppsTw", "ppsFaq"] },
    back: { cabin: "na", hold: "na", entry: "no", zh: "新鮮水果、瓜果旅客不得攜帶（託運也一樣）；日本的蘋果、梨、草莓、葡萄、桃、柑橘都在台灣禁止旅客攜帶的清單。沒申請檢疫罰 3,000～15,000 元。", src: ["aphia", "ppsToTw", "aphiaFine"] },
  },
  {
    id: "pineapple",
    zh: "新鮮鳳梨",
    kw: ["鳳梨", "菠蘿", "旺來"],
    cat: "food",
    go: { cabin: "na", hold: "na", entry: "declare", zh: "跟芒果不一樣：台灣的新鮮鳳梨要附台灣政府的植物檢查證明書，入境時在植物檢疫櫃檯檢查合格才能帶。沒證明書就不行。", src: ["ppsTw"] },
    back: { cabin: "na", hold: "na", entry: "no", zh: "新鮮水果旅客不能帶回台灣（託運也一樣）。", src: ["aphia"] },
  },
  {
    id: "tea",
    zh: "茶葉",
    kw: ["烏龍茶", "高山茶", "綠茶", "抹茶", "紅茶", "茶包", "中國茶"],
    cat: "food",
    go: { cabin: "na", hold: "na", entry: "ok", zh: "乾燥的茶葉（綠茶、紅茶、中國茶）不用檢疫，可以帶進日本。", src: ["ppsTw"] },
    back: { cabin: "na", hold: "na", entry: "limit", zh: `回台灣：茶葉每人 ${L.farmEachKg} 公斤；農畜水產品合計 ${L.foodTotalKg} 公斤以內。`, src: ["tcFood"] },
  },
  {
    id: "pineapplecake",
    zh: "鳳梨酥、糕餅",
    kw: ["鳳梨酥", "太陽餅", "月餅", "餅乾", "蛋黃酥", "牛軋糖", "零食", "點心", "伴手禮", "和菓子", "仙貝"],
    cat: "food",
    go: { cabin: "na", hold: "na", entry: "unknown", zh: "植物防疫所的台灣頁只列生鮮蔬果，動物檢疫所也沒點名糕餅；官方沒寫明，不判斷。含肉鬆、肉餡的（肉鬆餅）不能帶。", src: ["ppsTw", "ppsZh"] },
    back: { cabin: "na", hold: "na", entry: "ok", zh: `一般零食點心：食品合計 ${L.foodTotalKg} 公斤以內、價值 1,000 美元以下不用向食藥署申請查驗；含肉的不要帶。`, src: ["tcFood"] },
  },
  {
    id: "dairy",
    zh: "起司、奶粉等乳製品",
    kw: ["起司", "乳酪", "奶油", "牛奶糖", "乳製品", "奶酪", "優酪乳"],
    cat: "food",
    go: { cabin: "na", hold: "na", entry: "ok", zh: "日本動物檢疫所的檢疫對象寫「乳製品（旅客攜帶的除外）」，旅客自己帶的不用動物檢疫；液狀的手提另受 100 ml 限制。", src: ["aqsMeat"] },
    back: { cabin: "na", hold: "na", entry: "unknown", zh: "關務署、防檢署的旅客頁沒寫乳製品；查不到，不判斷。", src: ["aphiaMeat"] },
  },
];

// ── 搜尋 ─────────────────────────────────────────────

/** 全形英數轉半形、大寫轉小寫、去空白（「ＺＩＰＰＯ」「 剪刀 」也找得到） */
export const norm = (s: string) =>
  s
    .replace(/[！-～]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .toLowerCase()
    .replace(/\s+/g, "");

/** 名稱或別名包含關鍵字（或關鍵字包含別名：「小剪刀很可愛」→ 剪刀）；名稱命中的排前面 */
export function search(q: string, items: Item[] = ITEMS): Item[] {
  const n = norm(q);
  if (!n) return items;
  const score = (it: Item) => {
    const names = [it.zh, ...it.kw].map(norm);
    if (names.some((x) => x.split("、").some((p) => p === n))) return 3;
    if (norm(it.zh).includes(n)) return 2;
    if (names.some((x) => x.includes(n) || (x.length >= 2 && n.includes(x)))) return 1;
    return 0;
  };
  return items
    .map((it, i) => ({ it, i, s: score(it) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s || a.i - b.i)
    .map((x) => x.it);
}

export const byId = (id: string | null | undefined) => ITEMS.find((it) => it.id === id);

// ── 託運件數／重量：只給連結（數字依票種、航線、會員等級變動，不抄）──────

export const AIRLINE_LINKS: { zh: string; url: string }[] = [
  { zh: "中華航空", url: "https://www.china-airlines.com/tw/zh/prepare-for-the-fly/information/baggage/checked-baggage" },
  { zh: "長榮航空", url: "https://www.evaair.com/zh-tw/fly-prepare/baggage/free-baggage/checked-baggage/" },
  { zh: "星宇航空", url: "https://www.starlux-airlines.com/zh-TW/check-in-fly/baggage-information/general/checked-baggage" },
  { zh: "台灣虎航", url: "https://www.tigerairtw.com/zh-tw/welcome-on-board/baggage" },
  { zh: "樂桃航空", url: "https://www.flypeach.com/lm/ai/airports/baggage/checked_in_bag" },
  { zh: "日本航空 JAL", url: "https://www.jal.co.jp/jp/ja/inter/baggage/checked/" },
  { zh: "全日空 ANA", url: "https://www.ana.co.jp/ja/jp/guide/boarding-procedures/baggage/international/baggage-free/" },
];
