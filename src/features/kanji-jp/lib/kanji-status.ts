// 「查不到對照」時分清三種情況（2026-12-13，使用者實玩回報：輸入「貓」只說「不在表裡或寫法相同」，分不清是同形還是沒收錄）。
// 判斷依據：
//   1. 在 TW_TO_JP 對照表（台灣寫法 ↔ 日文新字體）→ pair
//   2. 不在對照表，但在日本常用漢字／人名用漢字清單（kanji-data.ts，KANJIDIC2）→ same（台日同形）
//   3. 只在人名用的舊字體／異體清單 → variant
//   4. 都不在 → missing（沒收錄：可能是表外字、簡體字，或根本不是日文漢字）
import { KANJI_DATA } from "@/features/kanji-jp/lib/kanji-data";
import { findPair } from "@/features/kanji-jp/lib/kanji-common";

export interface KanjiEntry {
  /** j＝常用漢字、n＝人名用漢字、v＝人名用的舊字體／異體 */
  kind: "j" | "n" | "v";
  on: string;
  kun: string;
}

const ENTRIES: Map<string, KanjiEntry> = new Map(
  KANJI_DATA.split("\n").map((line) => {
    const [ch, kind, on, kun] = line.split("|");
    return [ch, { kind: kind as KanjiEntry["kind"], on, kun }] as const;
  }),
);

export type KanjiStatus =
  | { status: "pair"; tw: string; jp: string; entry: KanjiEntry | null }
  | { status: "same"; ch: string; entry: KanjiEntry }
  | { status: "variant"; ch: string; entry: KanjiEntry }
  | { status: "missing"; ch: string };

export function lookupKanji(ch: string): KanjiStatus {
  const pair = findPair(ch);
  if (pair) return { status: "pair", ...pair, entry: ENTRIES.get(pair.jp) ?? null };
  const entry = ENTRIES.get(ch);
  if (!entry) return { status: "missing", ch };
  return entry.kind === "v" ? { status: "variant", ch, entry } : { status: "same", ch, entry };
}

/** 讀音字串：音讀　訓讀（有哪個列哪個） */
export function readingText(e: KanjiEntry): string {
  return [e.on, e.kun].filter(Boolean).join("　");
}
