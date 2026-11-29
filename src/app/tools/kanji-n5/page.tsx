import type { Metadata } from "next";
import Link from "next/link";
import { withShare } from "@/lib/site/share-meta";
import PageShell from "@/components/layout/PageShell";
import KanjiN5 from "@/components/tools/KanjiN5";
import ToolNote from "@/components/tools/ToolNote";
import ToolJsonLd from "@/components/tools/ToolJsonLd";
import { OWNER_NAME } from "@/lib/site/site";

// N5 漢字每日卡片＋小測驗（TODO J8，2026-11-29）：D7「繁體→日文漢字」的延伸。進度只存在瀏覽器。
export const metadata: Metadata = withShare({
  title: `N5 漢字每日卡片與小測驗：日檢 N5 約 100 個漢字（讀音＋中文意思） · N5 Kanji — ${OWNER_NAME}`,
  description: "日檢 N5 常見漢字每日一字，先想再翻卡看音讀、訓讀跟中文意思；10 題小測驗，標記「會了」的字，進度只存在你的瀏覽器。",
  alternates: { canonical: "/tools/kanji-n5" },
});

export default function KanjiN5Page() {
  return (
    <PageShell
      backHref="/tools"
      backLabel="返回小工具"
      eyebrow="Tools · N5 Kanji"
      title={<>N5 漢字卡片</>}
      intro="每天一個漢字，加上 10 題小測驗。我自己的日語程度是 N5 学習中，這是我拿來複習的小工具。"
    >
      <ToolJsonLd href="/tools/kanji-n5" />
      <KanjiN5 />
      <ToolNote>
        <p>
          收的是 N5 範圍常見漢字的主要讀法，不是全部讀法（例如「日」只列「ニチ・ジツ／ひ・か」）；意思用台灣常用說法。資料是我整理的、沒有逐字對照官方字表，可能有疏漏，正式備考請以官方教材為準。
        </p>
        <p>
          台灣繁體跟日文寫法不一樣的字，用{" "}
          <Link href="/tools/kanji-jp" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">
            繁體→日文漢字
          </Link>
          查。
        </p>
      </ToolNote>
    </PageShell>
  );
}
