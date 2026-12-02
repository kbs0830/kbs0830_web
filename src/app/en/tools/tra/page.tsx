import type { Metadata } from "next";
import { withShare } from "@/lib/site/share-meta";
import PageShell from "@/components/layout/PageShell";
import Tabs from "@/components/ui/Tabs";
import TraTrainNumbers from "@/components/tools/TraTrainNumbers";
import TraStationCodes from "@/components/tools/TraStationCodes";
import TraTrains from "@/components/tools/TraTrains";
import ToolNote from "@/components/tools/ToolNote";
import ToolFaq from "@/components/tools/ToolFaq";
import ToolJsonLd from "@/components/tools/ToolJsonLd";
import { toolPath, toolUiEn } from "@/lib/tools/tool-en";
import { OWNER_NAME } from "@/lib/site/site";

// 英文版（2026-12-02）：三個分頁跟中文版共用元件，傳 locale="en"。站名是中文資料，元件裡標 lang="zh-Hant"
export const metadata: Metadata = withShare({
  title: `Taiwan Railway Guide: Train Numbers, Station Codes and Train Types — ${OWNER_NAME}`,
  description: "Three Taiwan Railway (TRA) tools in one: read a train number (Tze-Chiang, Chu-Kuang, Local, direction type), look up stations' Bopomofo telegraph codes, and tell Puyuma, Taroko, EMU3000, push-pull and Local trains apart. With sources.",
  alternates: { canonical: "/en/tools/tra" },
});

export default function EnglishTraPage() {
  return (
    <PageShell
      locale="en"
      narrow
      backHref={toolPath("en", "/tools")}
      backLabel={toolUiEn.backToTools}
      eyebrow="Tools · TRA"
      title={<>Taiwan Railway Guide</>}
      intro="What the digits in a train number mean, what the Bopomofo next to a station name is, and what kind of train just pulled in: three small TRA questions on one page."
    >
      <ToolJsonLd href="/tools/tra" locale="en" />
      <Tabs
        label="Taiwan Railway Guide"
        panelClassName="[&:not([hidden])]:min-h-[420px]"
        items={[
          { key: "numbers", label: "Numbers", labelEn: "Numbers", panel: <TraTrainNumbers locale="en" /> },
          { key: "codes", label: "Codes", labelEn: "Codes", panel: <TraStationCodes locale="en" /> },
          { key: "trains", label: "Types", labelEn: "Types", panel: <TraTrains locale="en" /> },
        ]}
      />
      <ToolFaq href="/tools/tra" locale="en" />
      <ToolNote href="/tools/tra" locale="en">
        <p className="text-(--text)">Train numbers</p>
        <p>
          The rules are the numbering principles for the renumbering of 28 September 2011. I found two kinds of public sources: a compilation posted on PTT RailTimes in August 2011 (a forum post, <strong>not an official TRA document</strong>) and Wikipedia articles on <a href="https://zh.wikipedia.org/wiki/自強號列車" target="_blank" rel="noopener noreferrer" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">Tze-Chiang</a> and <a href="https://zh.wikipedia.org/wiki/莒光號列車" target="_blank" rel="noopener noreferrer" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">Chu-Kuang</a> (regular trains have 3 digits, irregular ones 4 digits with a leading 5) plus the <a href="https://taiwanrailwiki.miraheze.org/wiki/附件:臺鐵區間車" target="_blank" rel="noopener noreferrer" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">Taiwan Railway Wiki</a> (local trains are numbered by region; a train crossing regions takes the region it covers more of). The articles’ real examples (Nos. 1006, 1038 and 3005 are Fast Local; 3132 is Local) agree with the rules. The sources are in Chinese.
        </p>
        <p>
          The tool only applies those rules and <strong>does not read the timetable</strong>, so it cannot know whether a train runs today or was renumbered at a timetable change. Blocks the 2011 plan does not list (for example 4-digit numbers starting with 6) are reported as such rather than guessed. For your trip, use the timetable on the <a href="https://www.railway.gov.tw/" target="_blank" rel="noopener noreferrer" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">TRA website</a>.
        </p>
        <p className="text-(--text)">Station codes</p>
        <p>
          The “Guoyin” telegraph code is a TRA-only code that uses Bopomofo (Zhuyin) symbols, devised to replace the Japanese-era kana code so that staff schooled in Japanese could pick it up easily. It has been abolished, but still turns up in internal faxes and in the markings on freight wagons (source: <a href="https://zh.wikipedia.org/wiki/國音電報" target="_blank" rel="noopener noreferrer" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">Chinese Wikipedia, Guoyin telegraph code</a>). Telegraph paper ran horizontally, so the symbol ㄧ is traditionally written as <span lang="zh-Hant">丨</span> in this code; you can type either.
        </p>
        <p>
          <strong>The TRA has not published an official code list.</strong> The station codes here come from a <a href="https://zh.wikiversity.org/wiki/台灣鐵路車站代碼對照表" target="_blank" rel="noopener noreferrer" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">Wikiversity table</a> (CC BY-SA 4.0, retrieved 2026-12-02, community-maintained). I checked nine stations (Taipei, Taichung, Tainan, Taitung, Keelung, Qidu, Changhua, Kaohsiung, Hualien) against the main-station list in the Chinese Wikipedia article and they match; the rest are not checked one by one, so treat them as a reference. Stations the table marks N/A (no code) show “—”, mostly later stations; closed stations and signal stations are left out. Station names are shown in Chinese because they are the data; the symbols are Bopomofo, the phonetic script used in Taiwan.
        </p>
        <p className="text-(--text)">Train types</p>
        <p>
          The train data come from Chinese Wikipedia articles: <a href="https://zh.wikipedia.org/wiki/自強號列車" target="_blank" rel="noopener noreferrer" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">Tze-Chiang</a>, <a href="https://zh.wikipedia.org/wiki/莒光號列車" target="_blank" rel="noopener noreferrer" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">Chu-Kuang</a> and <a href="https://zh.wikipedia.org/wiki/臺鐵區間車" target="_blank" rel="noopener noreferrer" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">TRA Local trains</a>, plus the articles on the TEMU1000 (Taroko), TEMU2000 (Puyuma), EMU3000, push-pull, EMU700, Mingri and Blue Express (read on 2026-12-02, CC BY-SA 4.0; the sources are in Chinese). <strong>This is not an official TRA document</strong>; only what the articles say about looks and specifications is used.
        </p>
        <p>
          <strong>There are no photos</strong> on this page, because I have no train photographs I may use, so looks are described in words. Liveries change with repaints and special schemes: confirm the type from the “train class” on your ticket and the timetable on the <a href="https://www.railway.gov.tw/" target="_blank" rel="noopener noreferrer" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">TRA website</a>. To use the number instead, see <a href="#numbers" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">TRA Train Numbers</a>.
        </p>
      </ToolNote>
    </PageShell>
  );
}
