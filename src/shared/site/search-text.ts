// 站內搜尋的「字怎麼切」：伺服器建索引／查詢（features/site-search/lib/tokenize.ts）跟瀏覽器端的即時比對（shared/site/posts-lite.ts）共用同一份，
// 兩邊對「一個詞」的認定才不會不一樣。純函式、不碰 DOM／Node，放 shared 是因為 shared/layout/QuickJump 也要用（shared 不能 import 功能）。

/** 漢字、假名、韓文：這些字連在一起時切 bigram。ー（長音）、々（疊字）、〆 的 script 是 Common，要自己列 */
const CJK_CHAR = String.raw`\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}ー々〆`;
const RUN_RE = new RegExp(String.raw`([${CJK_CHAR}]+)|((?:(?![${CJK_CHAR}])[\p{L}\p{N}\p{M}])+)`, "gu");

export type Run = { kind: "cjk" | "word"; text: string };

/** 全形轉半形（NFKC）、小寫，再切成「漢字連續段」與「英數詞」；標點、空白、符號都是分隔 */
export function runsOf(input: string): Run[] {
  const out: Run[] = [];
  for (const m of input.normalize("NFKC").toLowerCase().matchAll(RUN_RE)) {
    out.push(m[1] ? { kind: "cjk", text: m[1] } : { kind: "word", text: m[2] });
  }
  return out;
}

// 注音輸入法組字中的符號（ㄏㄤˊ）：Android Gboard 的注音會把組字中的符號直接放進輸入框，選字之後才換成漢字。
// 這些符號不是要搜的字（送去伺服器會變成一個比不到的英數詞、整句 0 筆），每個字都送查詢之後更不能每打一個注音就問一次。
// 聲調 ˊˇˋ˙ 的 script 是 Common，要自己列。
const BOPOMOFO_RE = /[\p{Script=Bopomofo}ˊˇˋ˙]/gu;

/** 使用者打的字 → 要拿去比對的字：拿掉注音組字符號、頭尾空白（大小寫、全半形留給 runsOf 處理） */
export function searchTerm(raw: string): string {
  return raw.replace(BOPOMOFO_RE, "").trim();
}
