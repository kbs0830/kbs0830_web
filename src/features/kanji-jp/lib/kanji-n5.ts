// N5 漢字每日卡片＋小測驗的資料與純函式（TODO J8，2026-11-29）。
// 資料是「N5 範圍常見漢字的主要讀法」，不是所有讀法：音讀用片假名、訓讀用平假名（括號裡是送り仮名）。
// 意思寫台灣繁體的對應說法。進度只存在瀏覽器（localStorage），不需要帳號。

import type { Locale } from "@/shared/i18n/config";

export interface Kanji {
  ch: string;
  on: string;
  kun: string;
  zh: string;
  /** 英文意思（英文版畫面用，2026-12-02） */
  en: string;
}

// [漢字, 音讀, 訓讀, 中文意思]；沒有常用的讀法寫 "—"
const RAW: [string, string, string, string][] = [
  ["一", "イチ・イツ", "ひと(つ)", "一"],
  ["二", "ニ", "ふた(つ)", "二"],
  ["三", "サン", "み(つ)", "三"],
  ["四", "シ", "よん・よ(つ)", "四"],
  ["五", "ゴ", "いつ(つ)", "五"],
  ["六", "ロク", "む(つ)", "六"],
  ["七", "シチ", "なな(つ)", "七"],
  ["八", "ハチ", "や(つ)", "八"],
  ["九", "キュウ・ク", "ここの(つ)", "九"],
  ["十", "ジュウ", "とお", "十"],
  ["百", "ヒャク", "—", "百"],
  ["千", "セン", "ち", "千"],
  ["万", "マン・バン", "—", "萬"],
  ["円", "エン", "まる(い)", "圓（日圓）"],
  ["日", "ニチ・ジツ", "ひ・か", "日、天"],
  ["月", "ゲツ・ガツ", "つき", "月"],
  ["火", "カ", "ひ", "火"],
  ["水", "スイ", "みず", "水"],
  ["木", "モク・ボク", "き", "樹木"],
  ["金", "キン・コン", "かね", "金、錢"],
  ["土", "ド・ト", "つち", "土"],
  ["曜", "ヨウ", "—", "星期"],
  ["年", "ネン", "とし", "年"],
  ["時", "ジ", "とき", "時、時候"],
  ["分", "ブン・フン", "わ(ける)", "分"],
  ["今", "コン", "いま", "現在"],
  ["週", "シュウ", "—", "週"],
  ["半", "ハン", "なか(ば)", "一半"],
  ["何", "カ", "なに・なん", "什麼"],
  ["人", "ジン・ニン", "ひと", "人"],
  ["男", "ダン・ナン", "おとこ", "男"],
  ["女", "ジョ・ニョ", "おんな", "女"],
  ["子", "シ・ス", "こ", "孩子"],
  ["父", "フ", "ちち", "爸爸（稱自己的）"],
  ["母", "ボ", "はは", "媽媽（稱自己的）"],
  ["友", "ユウ", "とも", "朋友"],
  ["先", "セン", "さき", "先、前面"],
  ["生", "セイ・ショウ", "い(きる)・う(まれる)・なま", "生、活"],
  ["学", "ガク", "まな(ぶ)", "學習"],
  ["校", "コウ", "—", "學校"],
  ["大", "ダイ・タイ", "おお(きい)", "大"],
  ["小", "ショウ", "ちい(さい)・こ", "小"],
  ["中", "チュウ", "なか", "中間"],
  ["上", "ジョウ", "うえ・あ(げる)", "上"],
  ["下", "カ・ゲ", "した・さ(げる)", "下"],
  ["右", "ウ・ユウ", "みぎ", "右"],
  ["左", "サ", "ひだり", "左"],
  ["前", "ゼン", "まえ", "前"],
  ["後", "ゴ・コウ", "うし(ろ)・あと", "後"],
  ["外", "ガイ", "そと", "外面"],
  ["国", "コク", "くに", "國家"],
  ["語", "ゴ", "かた(る)", "語言"],
  ["書", "ショ", "か(く)", "寫、書"],
  ["読", "ドク", "よ(む)", "讀"],
  ["見", "ケン", "み(る)", "看"],
  ["聞", "ブン", "き(く)", "聽、聞"],
  ["食", "ショク", "た(べる)", "吃"],
  ["飲", "イン", "の(む)", "喝"],
  ["行", "コウ・ギョウ", "い(く)", "去、走"],
  ["来", "ライ", "く(る)", "來"],
  ["出", "シュツ", "で(る)・だ(す)", "出去、拿出"],
  ["入", "ニュウ", "い(る)・はい(る)", "進入"],
  ["白", "ハク", "しろ(い)", "白"],
  ["本", "ホン", "もと", "書、根本"],
  ["名", "メイ", "な", "名字"],
  ["私", "シ", "わたし", "我"],
  ["会", "カイ", "あ(う)", "見面、會"],
  ["車", "シャ", "くるま", "車"],
  ["電", "デン", "—", "電"],
  ["気", "キ", "—", "氣、精神"],
  ["天", "テン", "あめ", "天"],
  ["雨", "ウ", "あめ", "雨"],
  ["山", "サン", "やま", "山"],
  ["川", "セン", "かわ", "河川"],
  ["花", "カ", "はな", "花"],
  ["店", "テン", "みせ", "店"],
  ["買", "バイ", "か(う)", "買"],
  ["休", "キュウ", "やす(む)", "休息"],
  ["毎", "マイ", "—", "每"],
  ["午", "ゴ", "—", "中午"],
  ["高", "コウ", "たか(い)", "高、貴"],
  ["長", "チョウ", "なが(い)", "長"],
  ["新", "シン", "あたら(しい)", "新"],
  ["古", "コ", "ふる(い)", "舊"],
  ["多", "タ", "おお(い)", "多"],
  ["少", "ショウ", "すこ(し)・すく(ない)", "少"],
  ["安", "アン", "やす(い)", "便宜、安全"],
  ["言", "ゲン", "い(う)", "說"],
  ["話", "ワ", "はな(す)", "說話、故事"],
  ["立", "リツ", "た(つ)", "站立"],
  ["目", "モク", "め", "眼睛"],
  ["耳", "ジ", "みみ", "耳朵"],
  ["口", "コウ", "くち", "嘴、口"],
  ["手", "シュ", "て", "手"],
  ["足", "ソク", "あし", "腳"],
  ["東", "トウ", "ひがし", "東"],
  ["西", "セイ", "にし", "西"],
  ["南", "ナン", "みなみ", "南"],
  ["北", "ホク", "きた", "北"],
  ["道", "ドウ", "みち", "道路"],
  ["間", "カン", "あいだ", "之間"],
];

// 英文意思：一個字一條，每條都不一樣（測驗的選項不能重複）；kanji-n5.test.ts 擋缺漏與重複
const EN: Record<string, string> = {
  一: "one",
  二: "two",
  三: "three",
  四: "four",
  五: "five",
  六: "six",
  七: "seven",
  八: "eight",
  九: "nine",
  十: "ten",
  百: "hundred",
  千: "thousand",
  万: "ten thousand",
  円: "yen (circle)",
  日: "day, sun",
  月: "month, moon",
  火: "fire",
  水: "water",
  木: "tree, wood",
  金: "gold, money",
  土: "earth, soil",
  曜: "day of the week",
  年: "year",
  時: "hour, time",
  分: "minute, part",
  今: "now",
  週: "week",
  半: "half",
  何: "what",
  人: "person",
  男: "man",
  女: "woman",
  子: "child",
  父: "father (one's own)",
  母: "mother (one's own)",
  友: "friend",
  先: "previous, ahead",
  生: "life, birth, raw",
  学: "study",
  校: "school",
  大: "big",
  小: "small",
  中: "middle, inside",
  上: "up, above",
  下: "down, below",
  右: "right",
  左: "left",
  前: "front, before",
  後: "behind, after",
  外: "outside",
  国: "country",
  語: "language",
  書: "write",
  読: "read",
  見: "see",
  聞: "hear, ask",
  食: "eat",
  飲: "drink",
  行: "go",
  来: "come",
  出: "go out, take out",
  入: "enter",
  白: "white",
  本: "book, origin",
  名: "name",
  私: "I, me",
  会: "meet",
  車: "car",
  電: "electricity",
  気: "spirit, air",
  天: "heaven, sky",
  雨: "rain",
  山: "mountain",
  川: "river",
  花: "flower",
  店: "shop",
  買: "buy",
  休: "rest",
  毎: "every",
  午: "noon",
  高: "tall, expensive",
  長: "long",
  新: "new",
  古: "old",
  多: "many",
  少: "few, little",
  安: "cheap, safe",
  言: "say",
  話: "talk, story",
  立: "stand",
  目: "eye",
  耳: "ear",
  口: "mouth",
  手: "hand",
  足: "foot, leg",
  東: "east",
  西: "west",
  南: "south",
  北: "north",
  道: "road",
  間: "between, interval",
};

export const N5_KANJI: Kanji[] = RAW.map(([ch, on, kun, zh]) => ({ ch, on, kun, zh, en: EN[ch] }));

/** 日期（YYYY-MM-DD，台灣時間）→ 今天的漢字編號：每天換一個，繞完一輪再重來，同一天每個人看到同一個 */
export function dayIndex(date: string, size = N5_KANJI.length): number {
  const [y, m, d] = date.split("-").map(Number);
  const days = Math.floor(Date.UTC(y, m - 1, d) / 86400000);
  return ((days % size) + size) % size;
}

type QuizKind = "meaning" | "reading";
export interface Question {
  kanji: Kanji;
  kind: QuizKind;
  /** 四個選項（含答案），已打散 */
  choices: string[];
  answer: string;
}

const answerOf = (k: Kanji, kind: QuizKind, locale: Locale = "zh-Hant") => (kind === "meaning" ? (locale === "en" ? k.en : k.zh) : [k.on, k.kun].filter((x) => x !== "—").join(locale === "en" ? " / " : "／"));

/**
 * 出一題：給漢字，選中文意思或讀音。選項從同一份資料抽，不會重複、不含答案以外的相同字串。
 * rand 是 0～1 的亂數函式（測試時可以傳固定的）。
 */
export function makeQuestion(k: Kanji, kind: QuizKind, rand: () => number = Math.random, pool: Kanji[] = N5_KANJI, locale: Locale = "zh-Hant"): Question {
  const answer = answerOf(k, kind, locale);
  const wrong = new Set<string>();
  const others = pool.filter((x) => x.ch !== k.ch);
  let guard = 0;
  while (wrong.size < 3 && guard++ < 200) {
    const pick = answerOf(others[Math.floor(rand() * others.length)], kind, locale);
    if (pick !== answer) wrong.add(pick);
  }
  const choices = [answer, ...wrong];
  for (let i = choices.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [choices[i], choices[j]] = [choices[j], choices[i]];
  }
  return { kanji: k, kind, choices, answer };
}

/** 一輪小測驗：從還沒標「會了」的字優先抽（都會了就從全部抽），n 題，題型輪流 */
export function makeQuiz(known: Set<string>, n = 10, rand: () => number = Math.random, locale: Locale = "zh-Hant"): Question[] {
  const unknown = N5_KANJI.filter((k) => !known.has(k.ch));
  const source = unknown.length >= n ? unknown : N5_KANJI;
  const picked = source.toSorted(() => rand() - 0.5).slice(0, n);
  return picked.map((k, i) => makeQuestion(k, i % 2 === 0 ? "meaning" : "reading", rand, N5_KANJI, locale));
}
