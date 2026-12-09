import type { FaqItem } from "@/shared/registry/faq-sources";
import { BUNKA_JOYO, MOFA_HEBON } from "@/shared/registry/faq-sources";

export const KANJI_JP_FAQ: FaqItem[] = [
  {
    q: "「發」的日文漢字怎麼寫？怎麼唸？",
    a: "寫成「発」，音讀ハツ・ホツ，例詞「出発（しゅっぱつ）」是「出發」。「發」是台灣繁體字形，「発」是日本常用漢字表的新字體。",
    qEn: "How is 發 written and read in Japanese?",
    aEn: "It is written 発 and read ハツ or ホツ (on'yomi); for example 出発 (しゅっぱつ) means departure. 發 is the Traditional Chinese form and 発 is the simplified form in Japan's Jōyō Kanji List.",
    source: BUNKA_JOYO,
  },
  {
    q: "台灣跟日本寫法不同的漢字有哪些？",
    a: "常見的有：學→学、國→国、會→会、體→体、鐵→鉄、點→点、變→変、讀→読、驛→駅、號→号、臺→台、灣→湾、圓→円。工具收了 200 多組，其中常見 100 字可以點選看讀音跟例詞。",
    qEn: "Which characters are written differently in Taiwan and Japan?",
    aEn: "Common ones include 學→学, 國→国, 會→会, 體→体, 鐵→鉄, 點→点, 變→変, 讀→読, 驛→駅, 號→号, 臺→台, 灣→湾 and 圓→円. The tool covers 200+ pairs, and 100 common ones can be tapped to see readings and example words.",
    source: BUNKA_JOYO,
  },
  {
    q: "為什麼日本的漢字跟繁體中文寫法不一樣？",
    a: "戰後日本公布當用漢字（1946）與字體表（1949），把一部分字形簡化，後來改為常用漢字表（1981，2010 年修訂）；台灣則維持傳統字形，所以像「學／学」、「發／発」會不一樣。簡體中文又是另一套簡化，例如「发」，跟日本的「発」也不同。",
    qEn: "Why are Japanese kanji different from Traditional Chinese?",
    aEn: "After the war Japan announced the Tōyō Kanji list (1946) and its character forms (1949), simplifying some shapes; this became the Jōyō Kanji List (1981, revised 2010). Taiwan kept the traditional forms, so pairs like 學/学 and 發/発 differ. Simplified Chinese is a separate simplification (for example 发), different from Japan's 発.",
    source: BUNKA_JOYO,
  },
  {
    q: "「學」的日文漢字怎麼寫？",
    a: "寫成「学」。同類的還有「發→発」。工具收的是台灣繁體跟日本常用漢字寫法不同的字，200 多組，貼上文字就會換。",
    qEn: "How is 學 written in Japanese?",
    aEn: "It is written 学, like 發→発. The tool holds 200+ pairs of Taiwan Traditional forms that differ from Japan's standard kanji; paste text and it converts.",
  },
  {
    q: "為什麼有些字沒有被換？",
    a: "一個字在日文有好幾種對應、要看意思的（例如「著／着」「預／予」），為了避免換錯就不收。",
    qEn: "Why are some characters not converted?",
    aEn: "Characters with several Japanese equivalents that depend on meaning (for example 著/着 or 預/予) are left out to avoid wrong swaps.",
  },
  {
    q: "把中文換成日文漢字，就是翻譯了嗎？",
    a: "不是，這只是字形對照：「車站」換完還是「車站」，日文會說「駅」。",
    qEn: "Does converting to Japanese kanji translate the text?",
    aEn: "No, it only compares character shapes: 車站 stays 車站, while the Japanese word is 駅.",
  },
  {
    q: "N5 漢字卡片的學習進度存在哪？",
    a: "只存在你的瀏覽器裡，不會上傳。卡片收的是 N5 範圍常見漢字的主要讀法，不是全部讀法。",
    qEn: "Where is my N5 card progress stored?",
    aEn: "Only in your browser; nothing is uploaded. The cards list the main readings of common N5 kanji, not every reading.",
  },
  // 2026-12-02 小工具整併：/tools/romaji 併進這頁，問答接在後面（舊網址轉址見 next.config.ts）
  {
    q: "護照的日文姓名羅馬字怎麼拼？",
    a: "截至 2026-12，日本護照用外務省的ヘボン式（Hepburn）：全大寫；長音不寫（伊藤 ITO、大野 ONO）；B、M、P 前面的「ん」寫 M（難波 NAMBA）；促音重複子音、「ち」系前面寫 T（服部 HATTORI、八丁 HATCHO）。想寫 OH 這類拼法要先向旅券窗口申請。",
    qEn: "How do I spell a Japanese name in romaji for a passport?",
    aEn: "As of December 2026, Japanese passports use the Ministry of Foreign Affairs' Hepburn style: all capitals; long vowels are not written (ITO, ONO); the syllable n before B, M or P is written M (NAMBA); a doubled consonant repeats the consonant, and T is written before CHI sounds (HATTORI, HATCHO). Spellings such as OH must be requested at the passport office in advance.",
    source: MOFA_HEBON,
  },
  {
    q: "護照式、標準ヘボン式、訓令式有什麼不同？",
    a: "護照式不寫長音符號；標準ヘボン式用 macron（Tarō），ん 後面接母音或 y 時加撇號（Kan'ichi）；訓令式把し寫 si、ち寫 ti、つ寫 tu、ふ寫 hu，長音用 ^。申請護照、訂機票用護照式，姓名要跟護照一致。",
    qEn: "What is the difference between passport, standard Hepburn and Kunrei-shiki?",
    aEn: "The passport style writes no long-vowel marks; standard Hepburn uses macrons (Tarō) and an apostrophe after n before a vowel or y (Kan'ichi); Kunrei-shiki writes si, ti, tu and hu for し, ち, つ and ふ and uses a circumflex for long vowels. For flights and bookings, use the passport spelling so it matches your passport.",
  },
  {
    q: "可以直接輸入漢字轉羅馬字嗎？",
    a: "不行。同一個漢字可能有好幾種念法，所以要輸入本人登記的讀音（平假名或片假名），工具再轉成羅馬字。",
    qEn: "Can I type kanji directly?",
    aEn: "No. One kanji can be read several ways, so enter the reading registered for the person (hiragana or katakana) and the tool converts that.",
  },
  {
    q: "輸入的姓名會被上傳嗎？",
    a: "不會，全部在你的瀏覽器裡轉換。",
    qEn: "Is the name I type uploaded?",
    aEn: "No. Everything is converted in your browser.",
  },
];
