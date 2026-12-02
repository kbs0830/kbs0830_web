import type { Metadata } from "next";
import { withShare } from "@/lib/site/share-meta";
import PageShell from "@/components/layout/PageShell";
import TraTrainNumbers from "@/components/tools/TraTrainNumbers";
import ToolNote from "@/components/tools/ToolNote";
import ToolFaq from "@/components/tools/ToolFaq";
import ToolJsonLd from "@/components/tools/ToolJsonLd";
import { toolPath, toolUiEn } from "@/lib/tools/tool-en";
import { OWNER_NAME } from "@/lib/site/site";

// 英文版（2026-12-02）：畫面跟中文版共用，傳 locale="en"。站名是中文資料，元件裡標 lang="zh-Hant"
export const metadata: Metadata = withShare({
  title: `TRA Train Numbers: What a Taiwan Railway Train Number Tells You — ${OWNER_NAME}`,
  description: "Type a Taiwan Railway (TRA) train number to see whether it is Tze-Chiang, Chu-Kuang, Local or Fast Local, which direction type it is and roughly where it runs, with the numbering rules and sources.",
  alternates: { canonical: "/en/tools/tra-train-numbers" },
});

export default function EnglishTraTrainNumbersPage() {
  return (
    <PageShell
      locale="en"
      narrow
      backHref={toolPath("en", "/tools")}
      backLabel={toolUiEn.backToTools}
      eyebrow="Tools · TRA"
      title={<>TRA Train Numbers</>}
      intro="No. 111, No. 1006, No. 5208… the digits are not random. Enter a Taiwan Railway train number to see what kind of train it is, the area it runs in and its direction type."
    >
      <ToolJsonLd href="/tools/tra-train-numbers" locale="en" />
      <TraTrainNumbers locale="en" />
      <ToolFaq href="/en/tools/tra-train-numbers" locale="en" />
      <ToolNote href="/tools/tra-train-numbers" locale="en">
        <p>
          The rules are the numbering principles for the renumbering of 28 September 2011. I found two kinds of public sources: a compilation posted on PTT RailTimes in August 2011 (a forum post, <strong>not an official TRA document</strong>) and Wikipedia articles on <a href="https://zh.wikipedia.org/wiki/自強號列車" target="_blank" rel="noopener noreferrer" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">Tze-Chiang</a> and <a href="https://zh.wikipedia.org/wiki/莒光號列車" target="_blank" rel="noopener noreferrer" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">Chu-Kuang</a> (regular trains have 3 digits, irregular ones 4 digits with a leading 5) plus the <a href="https://taiwanrailwiki.miraheze.org/wiki/附件:臺鐵區間車" target="_blank" rel="noopener noreferrer" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">Taiwan Railway Wiki</a> (local trains are numbered by region; a train crossing regions takes the region it covers more of). The articles’ real examples (Nos. 1006, 1038 and 3005 are Fast Local; 3132 is Local) agree with the rules. The sources are in Chinese.
        </p>
        <p>
          The tool only applies those rules and <strong>does not read the timetable</strong>, so it cannot know whether a train runs today or was renumbered at a timetable change. Blocks the 2011 plan does not list (for example 4-digit numbers starting with 6) are reported as such rather than guessed. For your trip, use the timetable on the <a href="https://www.railway.gov.tw/" target="_blank" rel="noopener noreferrer" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">TRA website</a>.
        </p>
      </ToolNote>
    </PageShell>
  );
}
