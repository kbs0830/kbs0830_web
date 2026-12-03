import type { Metadata } from "next";
import { withShare } from "@/lib/site/share-meta";
import PageShell from "@/components/layout/PageShell";
import Tabs from "@/components/ui/Tabs";
import TraTrainNumbers from "@/components/tools/TraTrainNumbers";
import TraStationCodes from "@/components/tools/TraStationCodes";
import TraTrains from "@/components/tools/TraTrains";
import TraCrossing from "@/components/tools/TraCrossing";
import TraLive from "@/components/tools/TraLive";
import { STATION_NAMES } from "@/lib/tra/network-data";
import DatasetJsonLd from "@/components/tools/DatasetJsonLd";
import ToolNote from "@/components/tools/ToolNote";
import ToolFaq from "@/components/tools/ToolFaq";
import ToolJsonLd from "@/components/tools/ToolJsonLd";
import { toolPath, toolUiEn } from "@/lib/tools/tool-en";
import { OWNER_NAME } from "@/lib/site/site";

// 英文版（2026-12-02）：四個分頁跟中文版共用元件，傳 locale="en"。站名是中文資料，元件裡標 lang="zh-Hant"
/** 車站選單：[代碼, 中文, 英文]，只有時刻表會停靠的站（信號站沒有站名） */
const STATIONS = Object.entries(STATION_NAMES).map(([c, n]) => [c, n[0], n[1]] as [string, string, string]);

export const metadata: Metadata = withShare({
  title: `Taiwan Railway Guide: Where Your Train Crosses Others, Train Numbers, Station Codes, Train Types — ${OWNER_NAME}`,
  description: "Taiwan Railway (TRA) tools in one: enter a train number to see when and where it crosses or is overtaken by other trains (from the daily timetable), read a train number (Tze-Chiang, Chu-Kuang, Local, direction type), look up stations' Bopomofo telegraph codes, and tell Puyuma, Taroko, EMU3000, push-pull and Local trains apart. With sources.",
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
      intro="Which train just whooshed past you, what the digits in a train number mean, what the Bopomofo next to a station name is, and what kind of train just pulled in: four small TRA questions on one page."
    >
      <ToolJsonLd href="/tools/tra" locale="en" />
      <DatasetJsonLd tool="tra-timetable" locale="en" />
      <Tabs
        label="Taiwan Railway Guide"
        panelClassName="[&:not([hidden])]:min-h-[420px]"
        items={[
          { key: "numbers", label: "Numbers", labelEn: "Numbers", panel: <TraTrainNumbers locale="en" /> },
          { key: "codes", label: "Codes", labelEn: "Codes", panel: <TraStationCodes locale="en" /> },
          { key: "trains", label: "Types", labelEn: "Types", panel: <TraTrains locale="en" /> },
          { key: "crossing", label: "Crossings", labelEn: "Crossings", panel: <TraCrossing locale="en" /> },
          { key: "live", label: "Live delays", labelEn: "Live delays", panel: <TraLive locale="en" stations={STATIONS} /> },
        ]}
      />
      <ToolFaq href="/tools/tra" locale="en" />
      <ToolNote href="/tools/tra" locale="en">
        <p className="text-(--text)">Crossings</p>
        <p>
          The timetable is the <a href="https://data.gov.tw/dataset/6138" target="_blank" rel="noopener noreferrer" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">TRA railway timetable</a> on data.gov.tw (Taiwan Railway Corporation, Open Government Data License v1.0, no API key): one JSON file a day with the scheduled arrival and departure of every train at every stop plus its class code, published about 60 days ahead.
          My server fetches it and works out the crossings there, so only the result reaches your phone (the file is about 2 MB). If TRA cannot be reached, the last successful copy is used, and the result shows the timetable date and the file’s update time.
          Class codes follow the CarClass table in TRA’s timetable developer manual. The manual only writes abbreviations such as <span lang="zh-Hant">“自強(太,障)”</span> and <span lang="zh-Hant">“自強(普,障)”</span>; reading <span lang="zh-Hant">太</span> as Taroko and <span lang="zh-Hant">普</span> as Puyuma is my own interpretation. Codes the manual lacks (currently 110K) are shown as “Code 110K” rather than guessed.
        </p>
        <p>
          <strong>Mileage is not estimated.</strong> It comes from <a href="https://data.gov.tw/dataset/6999" target="_blank" rel="noopener noreferrer" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">TRA railway mileage</a> (official kilometre figures for each station on each line, same agency and licence); station names and codes come from the <a href="https://data.gov.tw/dataset/33425" target="_blank" rel="noopener noreferrer" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">TRA station basic data set</a>.
          The timetable only lists stops, so the time a train passes a station in between is my interpolation by mileage (assuming constant speed between two stops).
        </p>
        <p>
          <strong>Coverage:</strong> the Western Trunk (including the Mountain Line, Coast Line and Chengzhui Line), the Eastern Trunk (Yilan, North-link and Taitung lines), the South-link Line, and the passenger branches Neiwan, Liujia, Pingxi, Shen’ao, Jiji, Shalun and Suaoxin–Su’ao. Freight, depot sidings and the old Mountain Line are not included. The Mountain and Coast lines are told apart with each train’s “via” field in the data.
        </p>
        <p>
          <strong>How it works:</strong> two opposite-direction trains cross when they are at the same point on the same stretch of track (being at the same station at the same time also counts as crossing there). Same-direction trains overtake when their departure order at two neighbouring stations swaps; if the front train is still in the station when the rear one arrives it is recorded at that station, otherwise between the two stations (an inference from the order, since a real overtake happens at a station, so read it as “nearby”).
          On single track (the branches above, plus Fangliao–Taitung on the South-link Line, which I treat as single track because the <a href="https://zh.wikipedia.org/wiki/南迴鐵路雙軌化暨提升為快鐵計畫" target="_blank" rel="noopener noreferrer" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">Chinese Wikipedia article on the South-link double-tracking plan</a> says most of it is still single) trains can only meet at stations, so only stations are reported. I have no section-by-section data for the remaining single-track stretches of the east coast lines, so a crossing shown “between” two stations there most likely happens at one of them.
        </p>
        <p>
          <strong>Limits:</strong> other dates use the schedule only (a train today gets TDX live delays, see Live delays below), so extra trains and holiday extras that are not in the file are not reflected. Trains that run past midnight from the previous day are approximated with a copy of the same timetable and marked as such. For your trip, use the TRA website.
        </p>
        <p className="text-(--text)">Live delays</p>
        <p>
          Live data comes from the <a href="https://tdx.transportdata.tw/" target="_blank" rel="noopener noreferrer" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">Ministry of Transportation and Communications TDX transport data service</a> (TRA live train board, v3/Rail/TRA/TrainLiveBoard): for every train running, the station it is at or just left, its status and its delay in minutes, refreshed about every 60 seconds at the source.
          TDX allows my key only 5 calls a minute, so only my server fetches it and caches it for 3 minutes: at most 1 call every 3 minutes for the whole site, however many people have the page open. Your browser never contacts TDX. If TDX cannot be reached the last copy is used, and data older than 10 minutes is dropped in favour of the schedule.
          I could not find TDX&apos;s licence text for reuse, so I do not rewrite the data, I only credit the source and show the data time.
        </p>
        <p>
          <strong>How the estimate works</strong>: estimated time = scheduled time + the train&apos;s current delay, added from the station it is at onward; stations already passed keep the schedule. It assumes the delay neither shrinks nor grows, so it is an estimate: a driver catching up, timetable changes or further delays are not reflected.
          Crossings use the same idea: for a train today, the train and the opposing and same-direction trains along the line each get their own delay before crossings are computed; trains not on the live board (not departed, missing data) use the schedule and the page says so.
          The station board does not call TDX&apos;s station board API; it is worked out from the same network-wide data plus today&apos;s timetable (TDX&apos;s quota is too small for a second API).
        </p>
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
