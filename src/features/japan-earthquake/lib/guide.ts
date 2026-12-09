import type { Intensity } from "@/features/japan-earthquake/lib/parse";

// 「對旅客的意思」的文字與官方出處（2026-12-08 逐頁打開查證，CHECKED）。規則：每一句都要能在出處頁找到；查不到的不寫
// （沒寫進來的：JR 東日本的旅客說明 PDF 對自動抓取回 403、沒讀到內容；海嘯「現在有沒有生效」要解析解除電文，怕誤報，只給官方地圖連結）。
// 各震度的描述是氣象廳「震度階級関連解説表」人的體感・屋內狀況欄的中文摘要；那張表自己也寫：是「觀測到這個震度時常見的現象」，不是用現象決定震度，實際可能更大或更小。

export const CHECKED = "2026-12-08";

export interface GuideSource {
  label: string;
  url: string;
}

export const SRC = {
  shindo: { label: "氣象廳：震度階級関連解説表", url: "https://www.jma.go.jp/jma/kishou/know/shindo/kaisetsu.html" },
  shindoIndex: { label: "氣象廳：震度について", url: "https://www.jma.go.jp/jma/kishou/know/shindo/index.html" },
  jrWest: { label: "JR 西日本：地震の場合", url: "https://www.westjr.co.jp/company/action/service/safety_transport/earthquake/" },
  jrCentral: { label: "JR 東海：東海道新幹線 地震防災システムの機能強化について（2012-04-23）", url: "https://jr-central.co.jp/news/release/_pdf/000014824.pdf" },
  eew: { label: "氣象廳：緊急地震速報を見聞きしたときは", url: "https://www.jma.go.jp/jma/kishou/know/jishin/eew/koudou/koudou.html" },
  tsunami: { label: "氣象廳：津波警報・注意報、津波情報、津波予報について", url: "https://www.jma.go.jp/jma/kishou/know/jishin/joho/tsunamiinfo.html" },
  safetyTips: { label: "觀光廳 Safety tips for travelers（繁體中文）", url: "https://www.jnto.go.jp/safety-tips/chc/" },
  safetyTipsApp: { label: "觀光廳：應用程式「Safety tips」（繁體中文）", url: "https://www.jnto.go.jp/safety-tips/chc/app.html" },
  jtaTools: { label: "觀光廳：訪日外国人旅行者用災害時に役立つツール", url: "https://www.mlit.go.jp/kankocho/seisaku_seido/kihonkeikaku/jizoku_kankochi/anzenkakuho/inbound/tool.html" },
  jmaQuakeMap: { label: "氣象廳：地震情報（地圖）", url: "https://www.jma.go.jp/bosai/map.html#contents=earthquake_map" },
  jmaTsunamiMap: { label: "氣象廳：津波警報・注意報（地圖）", url: "https://www.jma.go.jp/bosai/map.html#contents=tsunami" },
  jmaMulti: { label: "氣象廳多語言防災資訊（繁體中文）", url: "https://www.data.jma.go.jp/multi/index.html?lang=cn_zt" },
  nhk: { label: "NHK WORLD-JAPAN 中文新聞（繁體）", url: "https://www3.nhk.or.jp/nhkworld/zt/news/" },
  boca: { label: "外交部領事事務局：旅外國人急難救助服務專線", url: "https://www.boca.gov.tw/cp-87-2121-7a5da-1.html" },
  jmaList: { label: "氣象廳：地震情報 list.json", url: "https://www.jma.go.jp/bosai/quake/data/list.json" },
} satisfies Record<string, GuideSource>;

/** 三段：沒什麼感覺／有感（電車可能停）／會有損害。顏色：muted／accent／warn（warn 只給真的出事的等級） */
export type QuakeTier = "light" | "felt" | "strong";
export const tierOf = (i: Intensity): QuakeTier => (i === "1" || i === "2" ? "light" : i === "3" || i === "4" ? "felt" : "strong");

/** 各震度在室內大概是什麼樣子（氣象廳震度階級関連解説表的摘要） */
export const SHINDO_FEEL: Record<Intensity, string> = {
  "1": "室內靜靜坐著的人，少數會感覺到輕微搖晃。",
  "2": "室內靜靜坐著的人大多感覺得到，睡著的人有些會醒；吊燈輕輕晃。",
  "3": "室內大多數人感覺得到，走路的人有些也感覺得到；櫃子裡的碗盤可能喀喀作響。",
  "4": "大多數人會嚇一跳；吊燈大幅搖晃、碗盤作響，放不穩的擺飾可能倒下。",
  "5-": "大多數人害怕、想抓住東西；碗盤和書可能掉落，沒固定的家具可能移動，道路可能受損。",
  "5+": "不抓住東西很難走路；電視可能從架上掉下、沒固定的家具可能倒下，沒補強的磚牆可能倒塌。",
  "6-": "很難站穩；沒固定的家具多半會移動、有的倒下，門可能打不開；牆磚、窗玻璃可能破裂掉落。",
  "6+": "站不住、只能爬行；沒固定的家具多半會移動、很多倒下，沒補強的磚牆多半倒塌。",
  "7": "沒固定的家具幾乎都會移動或倒下，有的甚至會飛出去；補強過的磚牆也可能損壞。",
};

/** 這一段對旅客的意思：一句話＋出處。只寫出處頁上讀得到的 */
export const TIER_MEANING: Record<QuakeTier, { title: string; text: string; sources: GuideSource[] }> = {
  light: {
    title: "多數人沒什麼感覺",
    text: "震度 1、2 只有靜靜待在室內的人比較會發現。鐵路公司停不停車，看的是沿線地震計有沒有達到規制值（JR 西日本），不是新聞報的震度。",
    sources: [SRC.shindo, SRC.jrWest],
  },
  felt: {
    title: "有感，附近的電車可能暫停",
    text: "鐵路沿線的地震計達到規制值、或乘務員感覺到搖晃，列車會立刻停車，之後視情況慢速行駛或暫停運轉，需要點檢的路段確認安全才恢復（JR 西日本）。東海道新幹線的停車基準約是震度 4 程度（JR 東海）。搭車前看鐵路公司的運行資訊。",
    sources: [SRC.jrWest, SRC.jrCentral],
  },
  strong: {
    title: "會有損害，先保護自己",
    text: "在室內先保護頭部、躲到堅固的桌子下，不要慌張衝出去。在海邊或河邊，感覺到強烈、或雖弱但很長的搖晃就馬上往高處避難——震央離陸地近時海嘯警報可能來不及。設備受損或要大範圍點檢時，電車恢復可能要很久。",
    sources: [SRC.eew, SRC.tsunami, SRC.jrWest],
  },
};

/** 收到警報、看到新聞時該做什麼（每張卡片附出處） */
export const ACTIONS: { title: string; points: string[]; sources: GuideSource[] }[] = [
  {
    title: "手機響起緊急地震速報",
    points: [
      "從警報到強烈搖晃只有幾秒到幾十秒：在室內保護頭部、躲到堅固的桌子下，不要衝出門。",
      "在電車、巴士上抓緊吊環或扶手；在電梯裡按最近的樓層、馬上出來。",
      "在街上小心倒下的磚牆、掉下來的招牌和玻璃，附近有堅固的大樓就躲進去。",
    ],
    sources: [SRC.eew],
  },
  {
    title: "在海邊時看海嘯警報",
    points: [
      "大海嘯警報（預估 3 公尺以上）、海嘯警報（1～3 公尺）：沿岸和河邊的人立刻往高處或避難大樓避難。",
      "海嘯注意報（0.2～1 公尺）：在海裡的人立刻上岸、離開海邊。",
      "震央離陸地近時警報可能來不及：感覺到強烈、或雖弱但很長的搖晃就馬上避難。海嘯會反覆來襲，警報解除前都不要回到海邊。",
    ],
    sources: [SRC.tsunami, SRC.safetyTips],
  },
  {
    title: "旅客可以用的官方工具",
    points: [
      "觀光廳的「Safety tips」App：推播地震速報、海嘯警報，有繁體中文介面。",
      "日本政府觀光局 Japan Visitor Hotline 050-3816-2787，24 小時，可說中文。",
      "在日本需要台灣政府協助：外交部緊急聯絡中心 +886-800-085-095（從國外撥要付國際電話費）。",
    ],
    sources: [SRC.safetyTipsApp, SRC.jtaTools, SRC.boca],
  },
];
