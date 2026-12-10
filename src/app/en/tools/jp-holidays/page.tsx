import type { Metadata } from "next";
import { Suspense } from "react";
import { withShare } from "@/shared/site/share-meta";
import PageShell from "@/shared/layout/PageShell";
import JpHolidays from "@/features/jp-holidays/components/JpHolidays";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import { toolPath, toolUiEn } from "@/shared/registry/tool-en";
import { OWNER_NAME } from "@/shared/site/site";

// 英文版（2026-12-02）：工具元件跟中文版共用，傳 locale="en"；邏輯與依據在 features/jp-holidays/lib/jp-holidays.ts
export const metadata: Metadata = withShare({
  title: `When Is Japan Least Crowded? 2027 Japan Long Weekends vs Taiwan Holidays (Golden Week, Obon, New Year) — ${OWNER_NAME}`,
  description: "Which months are quietest in Japan? See Golden Week, Obon and the New Year break lined up against Taiwan's long weekends (2027 included), month by month, from holiday data. Also look up Japan's national holidays, substitute holidays and citizens' holidays for any year from 2022 to 2099, plus every run of three or more days off (Golden Week, Silver Week, the New Year break). Plan trips around crowds and closures. Calculated from the holiday law, not a hand-typed list.",
  alternates: { canonical: "/en/tools/jp-holidays" },
});

export default function EnglishJpHolidaysPage() {
  return (
    <PageShell locale="en" narrow backHref={toolPath("en", "/tools")} backLabel={toolUiEn.backToTools} eyebrow="Tools · JP Holidays" title={<>Japan Holidays &amp; Long Weekends</>} intro="Which months are quietest in Japan? Pick a year to see holiday days per month, when Taiwan and Japan are both off at once, and every national holiday and long weekend.">
      <ToolJsonLd href="/tools/jp-holidays" locale="en" />
      <Suspense fallback={<div className="min-h-[900px]" />}>
        <JpHolidays locale="en" />
      </Suspense>
      <ToolFaq href="/tools/jp-holidays" locale="en" />
      <ToolNote locale="en">
        <p>
          Calculated from Japan&rsquo;s Act on National Holidays: fixed dates; the Nth Monday of a month (Coming of Age Day, Marine Day, Respect for the Aged Day, Sports Day); substitute holidays (when a holiday falls on a Sunday, the next day that is not a holiday is a day off); and citizens&rsquo; holidays (a weekday sandwiched between two holidays). The law only says &ldquo;the vernal equinox&rdquo; and &ldquo;the autumnal equinox&rdquo;, so the dates use an approximation valid for 1980–2099; the 2026 and 2027 dates were checked against the Cabinet Office&rsquo;s published list. The Cabinet Office and the National Astronomical Observatory of Japan publish the official dates each year and take precedence.
        </p>
        <p>
          The &ldquo;quietest months&rdquo; view is an indicator built from holiday data: for each month it counts the days that fall inside a Japanese long weekend (3+ days off), the New Year break, Obon (Aug 13–16) or a Taiwanese long weekend (3+ days); the more days, the busier. Taiwan&rsquo;s days follow the government office calendar from the Directorate-General of Personnel Administration; 2027 is included (published 21 May 2026 and checked against the official calendar on 10 Dec 2026; the day-by-day list and leave combinations are in the Leave Planner). Years not included are counted for Japan only. Cherry-blossom and foliage seasons, school vacations and events are not counted.
        </p>
        <p>
          Only 2022–2099 is supported: the 2019 era change had special cases, and in 2020 and 2021 Marine Day, Sports Day and Mountain Day were moved for the Tokyo Olympics. The New Year break (Dec 29 – Jan 3), Obon (around Aug 13–16) and bridge days between holidays are not statutory holidays but government or company custom; only the New Year break is counted in the long weekends. Closing days of shops, attractions and restaurants vary, so check their official sites.
        </p>
      </ToolNote>
    </PageShell>
  );
}
