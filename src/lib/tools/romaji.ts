// 假名 → 羅馬字（2026-11-30）：護照式（外務省的ヘボン式）、標準ヘボン式、訓令式。只收假名，漢字要自己先轉成讀音。
// 護照式有確認到的規則（外務省「ヘボン式ローマ字綴方表」，2026-12-02 用搜尋結果摘錄再確認：https://www.ezairyu.mofa.go.jp/passport/hebon.html；頁面本身 403 沒能直接讀）：
//   - 撥音「ん」在 B、M、P 之前寫 M（難波 NAMBA、本間 HOMMA、三瓶 SAMPEI），其他寫 N
//   - 促音「っ」重複下一個子音（服部 HATTORI、吉川 KIKKAWA）；「チ・チャ・チュ・チョ」之前寫 T（八丁 HATCHO）
//   - 長音不寫（伊藤 ITO、大野 ONO）。想寫 OH（ITOH、OHNO）要事前向旅券窗口申請、不一定通過，工具不處理
// 沒確認到的規則：「ん」後面接母音或 y 時要不要加撇號、外來語的小寫假名（ファ、ティ…）在護照上的寫法——這兩個工具照一般慣例輸出，頁面有標。
// 標準ヘボン式：長音用 macron（ō ū）、ん 一律 n（母音或 y 前加撇號 n'）。訓令式：し→si、ち→ti、つ→tu、ふ→hu、じ→zi、しゃ→sya…，長音用 circumflex（ô û）。

export type RomajiSystem = "passport" | "hepburn" | "kunrei";
type Lang = "zh" | "en";
const L = (lang: Lang, zh: string, en: string) => (lang === "en" ? en : zh);

// 基本音節 → ヘボン式（小寫）
const MONO: Record<string, string> = {
  あ: "a", い: "i", う: "u", え: "e", お: "o",
  か: "ka", き: "ki", く: "ku", け: "ke", こ: "ko",
  さ: "sa", し: "shi", す: "su", せ: "se", そ: "so",
  た: "ta", ち: "chi", つ: "tsu", て: "te", と: "to",
  な: "na", に: "ni", ぬ: "nu", ね: "ne", の: "no",
  は: "ha", ひ: "hi", ふ: "fu", へ: "he", ほ: "ho",
  ま: "ma", み: "mi", む: "mu", め: "me", も: "mo",
  や: "ya", ゆ: "yu", よ: "yo",
  ら: "ra", り: "ri", る: "ru", れ: "re", ろ: "ro",
  わ: "wa", ゐ: "i", ゑ: "e", を: "o",
  が: "ga", ぎ: "gi", ぐ: "gu", げ: "ge", ご: "go",
  ざ: "za", じ: "ji", ず: "zu", ぜ: "ze", ぞ: "zo",
  だ: "da", ぢ: "ji", づ: "zu", で: "de", ど: "do",
  ば: "ba", び: "bi", ぶ: "bu", べ: "be", ぼ: "bo",
  ぱ: "pa", ぴ: "pi", ぷ: "pu", ぺ: "pe", ぽ: "po",
  ゔ: "vu",
};
// 拗音（き＋小ゃ…）與外來語用的小寫假名組合
const COMBO: Record<string, string> = {
  きゃ: "kya", きゅ: "kyu", きょ: "kyo", しゃ: "sha", しゅ: "shu", しょ: "sho",
  ちゃ: "cha", ちゅ: "chu", ちょ: "cho", にゃ: "nya", にゅ: "nyu", にょ: "nyo",
  ひゃ: "hya", ひゅ: "hyu", ひょ: "hyo", みゃ: "mya", みゅ: "myu", みょ: "myo",
  りゃ: "rya", りゅ: "ryu", りょ: "ryo", ぎゃ: "gya", ぎゅ: "gyu", ぎょ: "gyo",
  じゃ: "ja", じゅ: "ju", じょ: "jo", ぢゃ: "ja", ぢゅ: "ju", ぢょ: "jo",
  びゃ: "bya", びゅ: "byu", びょ: "byo", ぴゃ: "pya", ぴゅ: "pyu", ぴょ: "pyo",
  // 外來語
  しぇ: "she", じぇ: "je", ちぇ: "che", ふぁ: "fa", ふぃ: "fi", ふぇ: "fe", ふぉ: "fo",
  てぃ: "ti", でぃ: "di", とぅ: "tu", どぅ: "du", うぃ: "wi", うぇ: "we", うぉ: "wo",
  ゔぁ: "va", ゔぃ: "vi", ゔぇ: "ve", ゔぉ: "vo", つぁ: "tsa", つぃ: "tsi", つぇ: "tse", つぉ: "tso",
  いぇ: "ye", くぁ: "kwa", くぃ: "kwi", くぇ: "kwe", くぉ: "kwo", ぐぁ: "gwa",
};
// ヘボン式音節 → 訓令式（只有這些不同）
const KUNREI: Record<string, string> = {
  shi: "si", chi: "ti", tsu: "tu", fu: "hu", ji: "zi",
  sha: "sya", shu: "syu", sho: "syo", cha: "tya", chu: "tyu", cho: "tyo",
  ja: "zya", ju: "zyu", jo: "zyo", she: "sye", che: "tye", je: "zye",
};

const toHira = (s: string) =>
  s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60)).replace(/ヷ/g, "ゔぁ").replace(/ヴ/g, "ゔ");

interface Syl {
  /** ヘボン式（小寫）；"N"＝ん、"Q"＝っ、"L"＝長音符號ー */
  r: string;
  /** 原本的假名（判斷長音用） */
  kana: string;
}

function tokenize(hira: string, lang: Lang): { ok: true; syl: Syl[] } | { ok: false; error: string } {
  const out: Syl[] = [];
  const chars = [...hira];
  for (let i = 0; i < chars.length; i++) {
    const c = chars[i];
    const pair = c + (chars[i + 1] ?? "");
    if (COMBO[pair]) {
      out.push({ r: COMBO[pair], kana: pair });
      i++;
    } else if (MONO[c]) out.push({ r: MONO[c], kana: c });
    else if (c === "ん") out.push({ r: "N", kana: c });
    else if (c === "っ") out.push({ r: "Q", kana: c });
    else if (c === "ー") out.push({ r: "L", kana: c });
    else if ("ぁぃぅぇぉゃゅょゎ".includes(c)) return { ok: false, error: L(lang, `「${c}」（小寫假名）前面的假名不能跟它組合，請檢查輸入`, `The small kana "${c}" cannot combine with the kana before it; please check the input`) };
    else return { ok: false, error: L(lang, `「${c}」不是平假名或片假名`, `"${c}" is not hiragana or katakana`) };
  }
  return { ok: true, syl: out };
}

const MACRON: Record<string, string> = { a: "ā", i: "ī", u: "ū", e: "ē", o: "ō" };
const CIRCUM: Record<string, string> = { a: "â", i: "î", u: "û", e: "ê", o: "ô" };

/** 一個「詞」（沒有空白）轉成羅馬字 */
function convertWord(hira: string, sys: RomajiSystem, lang: Lang): { ok: true; text: string } | { ok: false; error: string } {
  const t = tokenize(hira, lang);
  if (!t.ok) return t;
  const syl = t.syl;
  let out = "";
  let prevVowel = ""; // 上一個音節的母音；N、Q 之後清空
  for (let i = 0; i < syl.length; i++) {
    const s = syl[i];
    const next = syl[i + 1];
    const ctl = (x?: Syl) => !x || /^[NQL]$/.test(x.r);
    if (s.r === "N") {
      const first = ctl(next) ? "" : (sys === "kunrei" ? (KUNREI[next!.r] ?? next!.r) : next!.r)[0];
      if (sys === "passport") out += first && "bmp".includes(first) ? "m" : "n";
      else out += first && "aiueoy".includes(first) ? "n'" : "n";
      prevVowel = "";
      continue;
    }
    if (s.r === "Q") {
      const first = ctl(next) ? "" : (sys === "kunrei" ? (KUNREI[next!.r] ?? next!.r) : next!.r)[0];
      if (!first || "aiueo".includes(first)) return { ok: false, error: L(lang, "「っ」後面要接有子音的假名", "The small tsu (っ) must be followed by a kana that starts with a consonant") };
      // ヘボン式：ch 前面寫 t（tch）；其他重複第一個子音
      out += sys !== "kunrei" && next!.r.startsWith("ch") ? "t" : first;
      prevVowel = "";
      continue;
    }
    if (s.r === "L") {
      if (!prevVowel) return { ok: false, error: L(lang, "長音符號「ー」前面要有母音", "The long-vowel mark (ー) must follow a vowel") };
      if (sys === "hepburn") out = out.slice(0, -1) + MACRON[prevVowel];
      else if (sys === "kunrei") out = out.slice(0, -1) + CIRCUM[prevVowel];
      // 護照式：長音不寫
      continue;
    }
    // 長音：ああ、うう、ええ、おお、おう（い 接 い 不算長音：ii）
    const v = s.r[s.r.length - 1];
    const isLongSecond =
      prevVowel !== "" &&
      s.r.length === 1 &&
      ((prevVowel === "o" && (s.kana === "お" || s.kana === "う")) ||
        (prevVowel === "a" && s.kana === "あ") ||
        (prevVowel === "u" && s.kana === "う") ||
        (prevVowel === "e" && s.kana === "え"));
    if (isLongSecond) {
      if (sys === "hepburn") out = out.slice(0, -1) + MACRON[prevVowel];
      else if (sys === "kunrei") out = out.slice(0, -1) + CIRCUM[prevVowel];
      continue; // 護照式：不寫；母音維持
    }
    const rom = sys === "kunrei" ? (KUNREI[s.r] ?? s.r) : s.r;
    out += rom;
    prevVowel = v;
  }
  return { ok: true, text: out };
}

export interface RomajiResult {
  ok: true;
  passport: string;
  hepburn: string;
  kunrei: string;
}
export type RomajiParsed = RomajiResult | { ok: false; error: string };

const cap = (w: string) => (w ? w[0].toUpperCase() + w.slice(1) : w);

/** 輸入假名（平假名、片假名，用空白或「・」分隔姓與名），輸出三種拼法 */
export function toRomaji(input: string, lang: Lang = "zh"): RomajiParsed {
  const s = input.trim();
  if (!s) return { ok: false, error: L(lang, "請輸入假名（例：やまだ たろう）", "Enter kana (for example: やまだ たろう)") };
  if (/[一-鿿々]/.test(s)) return { ok: false, error: L(lang, "漢字沒有辦法直接轉：請輸入它的讀音（平假名或片假名）。同一個漢字可能有好幾種念法，要看本人填的讀音。", "Kanji can't be converted directly: enter their reading in hiragana or katakana. One kanji can be read several ways, so use the reading the person actually registered.") };
  const words = s.split(/[\s・･·,、，]+/).filter(Boolean);
  const res = { passport: [] as string[], hepburn: [] as string[], kunrei: [] as string[] };
  for (const w of words) {
    const hira = toHira(w);
    for (const sys of ["passport", "hepburn", "kunrei"] as const) {
      const r = convertWord(hira, sys, lang);
      if (!r.ok) return r;
      res[sys].push(sys === "passport" ? r.text.toUpperCase() : cap(r.text));
    }
  }
  return { ok: true, passport: res.passport.join(" "), hepburn: res.hepburn.join(" "), kunrei: res.kunrei.join(" ") };
}
