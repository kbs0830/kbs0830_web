import type { Metadata } from "next";
import { withShare } from "@/lib/site/share-meta";
import PageShell from "@/components/layout/PageShell";
import TraTrains from "@/components/tools/TraTrains";
import ToolNote from "@/components/tools/ToolNote";
import ToolFaq from "@/components/tools/ToolFaq";
import ToolJsonLd from "@/components/tools/ToolJsonLd";
import { toolPath, toolUiEn } from "@/lib/tools/tool-en";
import { OWNER_NAME } from "@/lib/site/site";

// 英文版（2026-12-02）：畫面跟中文版共用，傳 locale="en"。站名是中文資料，元件裡標 lang="zh-Hant"
export const metadata: Metadata = withShare({
  title: `TRA Train Types: Tze-Chiang, Chu-Kuang and Local Trains Explained — ${OWNER_NAME}`,
  description: "Answer a few questions to work out which Taiwan Railway train you are looking at: Tze-Chiang (EMU3000, Puyuma, Taroko, push-pull), Chu-Kuang, Local, Fast Local or tourist train, with a table of looks, seats, stops and numbers.",
  alternates: { canonical: "/en/tools/tra-trains" },
});

export default function EnglishTraTrainsPage() {
  return (
    <PageShell
      locale="en"
      narrow
      backHref={toolPath("en", "/tools")}
      backLabel={toolUiEn.backToTools}
      eyebrow="Tools · TRA"
      title={<>TRA Train Types</>}
      intro="Is the train pulling into the platform a Tze-Chiang, a Chu-Kuang or a Local? Answer a few questions to find out; below is every type with its look, seats, stops and numbers."
    >
      <ToolJsonLd href="/tools/tra-trains" locale="en" />
      <TraTrains locale="en" />
      <ToolFaq href="/en/tools/tra-trains" locale="en" />
      <ToolNote href="/tools/tra-trains" locale="en">
        <p>
          The train data come from Chinese Wikipedia articles: <a href="https://zh.wikipedia.org/wiki/自強號列車" target="_blank" rel="noopener noreferrer" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">Tze-Chiang</a>, <a href="https://zh.wikipedia.org/wiki/莒光號列車" target="_blank" rel="noopener noreferrer" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">Chu-Kuang</a> and <a href="https://zh.wikipedia.org/wiki/臺鐵區間車" target="_blank" rel="noopener noreferrer" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">TRA Local trains</a>, plus the articles on the TEMU1000 (Taroko), TEMU2000 (Puyuma), EMU3000, push-pull, EMU700, Mingri and Blue Express (read on 2026-12-02, CC BY-SA 4.0; the sources are in Chinese). <strong>This is not an official TRA document</strong>; only what the articles say about looks and specifications is used.
        </p>
        <p>
          <strong>There are no photos</strong> on this page, because I have no train photographs I may use, so looks are described in words. Liveries change with repaints and special schemes: confirm the type from the “train class” on your ticket and the timetable on the <a href="https://www.railway.gov.tw/" target="_blank" rel="noopener noreferrer" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">TRA website</a>. To use the number instead, see <a href="/en/tools/tra-train-numbers" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">TRA Train Numbers</a>.
        </p>
      </ToolNote>
    </PageShell>
  );
}
