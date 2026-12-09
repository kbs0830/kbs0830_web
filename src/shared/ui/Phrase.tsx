// 中文標題只在「詞與詞之間」換行（2026-11-29，美編建議 1）。
//
// 問題：標題全站 `text-wrap: balance`（globals.css），瀏覽器為了讓兩行一樣長，會在任何兩個漢字之間切——
// 手機上「無障／礙」「網／站 AI」「實／測」，第一行還只用到六七成寬。CSS 的 `word-break: auto-phrase` 只支援日文。
// 做法：server 端用 Intl.Segmenter（Node 內建 ICU 的中文詞典）切詞，詞跟詞之間插 <wbr>，外層 `word-break: keep-all`
// 讓漢字之間不能自己斷——只剩 <wbr>、空白、標點可以換行，balance 照樣在這些位置裡挑最平均的。
//
// - 只在 Server Component 用：client 端的 ICU 版本可能切得不一樣，hydration 會對不上
// - 詞典切不好的詞放 KEEP（例：「無障礙」會切成「無｜障礙」），裡面不插 <wbr>
// - 標點前、開括號後不插：避免一行以「：」開頭或以「「」結尾（keep-all 下標點本身仍是換行點）
import "server-only";
import { Fragment } from "react";

const KEEP = ["無障礙", "機器人", "顯存", "小助理", "小工具", "部落格", "排程器", "雷達站", "接收器", "伺服器", "那霸", "新千歲", "民國", "中文", "變數", "寫的"];

const segmenter = new Intl.Segmenter("zh-Hant", { granularity: "word" });
const PUNCT_START = /^[\s\p{P}]/u;
const OPEN_END = /[\s「『（(〈《【\[]$/u;

/** 回傳可以插 <wbr> 的字元位置（給單元測試用） */
export function phraseBreaks(text: string): number[] {
  const keep: [number, number][] = [];
  for (const k of KEEP) {
    for (let i = text.indexOf(k); i !== -1; i = text.indexOf(k, i + 1)) keep.push([i, i + k.length]);
  }
  const out: number[] = [];
  let prev = "";
  for (const { segment, index } of segmenter.segment(text)) {
    if (
      index > 0 &&
      !PUNCT_START.test(segment) &&
      !OPEN_END.test(prev) &&
      !keep.some(([a, b]) => index > a && index < b)
    ) {
      out.push(index);
    }
    prev = segment;
  }
  return out;
}

export default function Phrase({ children }: { children: string }) {
  const breaks = phraseBreaks(children);
  const parts = [0, ...breaks].map((start, i) => children.slice(start, breaks[i] ?? children.length));
  return (
    <span className="break-keep">
      {parts.map((p, i) => (
        <Fragment key={i}>
          {i > 0 && <wbr />}
          {p}
        </Fragment>
      ))}
    </span>
  );
}
