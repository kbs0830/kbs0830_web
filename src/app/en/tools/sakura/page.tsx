import type { Metadata } from "next";
import { withShare } from "@/shared/site/share-meta";
import PageShell from "@/shared/layout/PageShell";
import SakuraList, { ForecastLinks, SakuraLead } from "@/features/sakura/components/SakuraList";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import { toolPath, toolUiEn } from "@/shared/registry/tool-en";
import { OWNER_NAME } from "@/shared/site/site";

// 英文版（2026-12-02）：資料與算法跟中文版共用（features/sakura/lib/sakura.ts）
export const metadata: Metadata = withShare({
  title: `When Do Cherry Blossoms Bloom in Japan in 2027? Tokyo, Osaka, Fukuoka, Kyoto, Sapporo, Okinawa — ${OWNER_NAME}`,
  description: "Cherry blossom first-bloom and full-bloom dates for 13 Japanese cities (Fukuoka, Osaka, Tokyo, Kyoto, Nagoya, Hiroshima, Sendai, Kumamoto, Kagoshima, Hakodate, Kanazawa, Sapporo, Okinawa), from the Japan Meteorological Agency's 1991–2020 normals, with suggested viewing dates and where to find the official 2027 forecasts. Okinawa blooms in January; Sapporo is about five weeks after Tokyo.",
  alternates: { canonical: "/en/tools/sakura" },
});

const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";

export default function EnglishSakuraPage() {
  return (
    <PageShell locale="en" narrow backHref={toolPath("en", "/tools")} backLabel={toolUiEn.backToTools} eyebrow="Tools · Sakura" title={<>Japan Cherry Blossom Dates</>} intro="When will the cherry blossoms bloom in 2027? Start with the Japan Meteorological Agency's normal dates: one row per city, with first bloom, full bloom and suggested dates, earliest first.">
      <ToolJsonLd href="/tools/sakura" locale="en" />
      <SakuraLead locale="en" />
      <section className="mb-10 rounded-sm border border-(--border) p-4" aria-labelledby="sakura-forecast">
        <h2 id="sakura-forecast" className="text-sm font-normal text-(--text)">The 2027 forecasts are not out yet</h2>
        <p className="mt-2 text-sm font-light text-(--muted) leading-relaxed text-pretty">
          The dates below are normals (a 30-year average), not a forecast for this year. The JMA publishes observations and normals only; bloom forecasts come from private weather companies, usually starting early in the year and updated weekly until the trees bloom (dates differ by company and year, so check their sites):
        </p>
        <ForecastLinks locale="en" />
      </section>
      <SakuraList locale="en" />
      <section className="mt-12 space-y-3 text-sm font-light text-(--text) leading-relaxed text-pretty" aria-labelledby="sakura-howto">
        <h2 id="sakura-howto" className="text-[11px] text-(--muted) font-mono tracking-[0.2em] uppercase">
          How to read this
        </h2>
        <p>&ldquo;Plan your trip for&rdquo; runs from 3 days before to 4 days after full bloom: blossoms look best in the week after they open, and petals start to fall about a week after full bloom. It is a rough range this site derives from the normals, not an official one. Real years shift by a week or more (in 2026 Tokyo was 5 days early, Fukuoka 2 days late and Sapporo 13 days early), so check the forecasts again about a month before you go.</p>
        <p>Okinawa&rsquo;s trees are Taiwan cherry (hikanzakura), which bloom from mid-January and peak in early February; by March they are over. Hokkaido is much later: Sapporo&rsquo;s normal first bloom is May 1, about five weeks after Tokyo, and the JMA stations in eastern and northern Hokkaido track Ezo-yamazakura, which comes later still.</p>
      </section>
      <ToolFaq href="/tools/sakura" locale="en" />
      <ToolNote locale="en" href="/tools/sakura">
        <p>
          First-bloom and full-bloom dates are the normal dates from the Japan Meteorological Agency&rsquo;s phenological observations (1991–2020 average, read on 2 December 2026):{" "}
          <a href="https://www.data.jma.go.jp/sakura/data/sakura_kaika.html" target="_blank" rel="noopener noreferrer" className={link}>first bloom</a>,{" "}
          <a href="https://www.data.jma.go.jp/sakura/data/sakura_mankai.html" target="_blank" rel="noopener noreferrer" className={link}>full bloom</a>.
          Each uses the reference tree at the local weather station (Okinawa is Naha, hikanzakura). First bloom means five or six or more blossoms open on that tree; full bloom means about 80% or more of the buds are open.
        </p>
        <p>This site makes no bloom forecast of its own and cannot promise any year&rsquo;s dates; the 2026 dates come from the &ldquo;last year&rdquo; column of the JMA&rsquo;s 2027 bloom page. For forecasts use the official and established sources above. For park opening hours and night-viewing events, check each venue&rsquo;s website.</p>
      </ToolNote>
    </PageShell>
  );
}
