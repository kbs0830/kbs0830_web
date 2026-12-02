import type { Metadata } from "next";
import { withShare } from "@/lib/site/share-meta";
import PageShell from "@/components/layout/PageShell";
import TraStationCodes from "@/components/tools/TraStationCodes";
import ToolNote from "@/components/tools/ToolNote";
import ToolFaq from "@/components/tools/ToolFaq";
import ToolJsonLd from "@/components/tools/ToolJsonLd";
import { toolPath, toolUiEn } from "@/lib/tools/tool-en";
import { OWNER_NAME } from "@/lib/site/site";

// 英文版（2026-12-02）：畫面跟中文版共用，傳 locale="en"。站名是中文資料，元件裡標 lang="zh-Hant"
export const metadata: Metadata = withShare({
  title: `TRA Station Codes: Look Up Taiwan Railway’s Bopomofo Telegraph Codes — ${OWNER_NAME}`,
  description: "Taiwan Railway’s Bopomofo (Zhuyin) telegraph codes for stations: look up a station’s code or the station behind a code, with every station listed by line and the data sources.",
  alternates: { canonical: "/en/tools/tra-station-codes" },
});

export default function EnglishTraStationCodesPage() {
  return (
    <PageShell
      locale="en"
      narrow
      backHref={toolPath("en", "/tools")}
      backLabel={toolUiEn.backToTools}
      eyebrow="Tools · TRA"
      title={<>TRA Station Codes</>}
      intro="Veteran Taiwan Railway staff abbreviate stations with Bopomofo: Taipei is ㄊㄞ, Taichung is ㄊㄓ, Kaohsiung is ㄍㄠ. Look up a station’s code, or type a code to find the station."
    >
      <ToolJsonLd href="/tools/tra-station-codes" locale="en" />
      <TraStationCodes locale="en" />
      <ToolFaq href="/en/tools/tra-station-codes" locale="en" />
      <ToolNote href="/tools/tra-station-codes" locale="en">
        <p>
          The “Guoyin” telegraph code is a TRA-only code that uses Bopomofo (Zhuyin) symbols, devised to replace the Japanese-era kana code so that staff schooled in Japanese could pick it up easily. It has been abolished, but still turns up in internal faxes and in the markings on freight wagons (source: <a href="https://zh.wikipedia.org/wiki/國音電報" target="_blank" rel="noopener noreferrer" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">Chinese Wikipedia, Guoyin telegraph code</a>). Telegraph paper ran horizontally, so the symbol ㄧ is traditionally written as <span lang="zh-Hant">丨</span> in this code; you can type either.
        </p>
        <p>
          <strong>The TRA has not published an official code list.</strong> The station codes here come from a <a href="https://zh.wikiversity.org/wiki/台灣鐵路車站代碼對照表" target="_blank" rel="noopener noreferrer" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">Wikiversity table</a> (CC BY-SA 4.0, retrieved 2026-12-02, community-maintained). I checked nine stations (Taipei, Taichung, Tainan, Taitung, Keelung, Qidu, Changhua, Kaohsiung, Hualien) against the main-station list in the Chinese Wikipedia article and they match; the rest are not checked one by one, so treat them as a reference. Stations the table marks N/A (no code) show “—”, mostly later stations; closed stations and signal stations are left out. Station names are shown in Chinese because they are the data; the symbols are Bopomofo, the phonetic script used in Taiwan.
        </p>
      </ToolNote>
    </PageShell>
  );
}
