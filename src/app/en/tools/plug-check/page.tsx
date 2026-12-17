import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { withShare } from "@/shared/site/share-meta";
import PageShell from "@/shared/layout/PageShell";
import PlugCheck from "@/features/plug-check/components/PlugCheck";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import { toolPath, toolUiEn } from "@/shared/registry/tool-en";
import { OWNER_NAME } from "@/shared/site/site";

// 英文版（2026-12-02）：工具元件跟中文版共用，傳 locale="en"；判斷邏輯在 features/plug-check/lib/plug-check.ts
export const metadata: Metadata = withShare({
  title: `Can Taiwan Hair Dryers, Laptops and Rice Cookers Work in Japan? Plug & Voltage Check — ${OWNER_NAME}`,
  description: "Can a Taiwanese hair dryer, straightener, laptop, phone charger, toothbrush or rice cooker work in Japan? Tap an appliance for the answer. Or pick where you are going (east and west Japan use different frequencies), the voltage and frequency printed on your appliance and your plug type. It tells you if you need a transformer or adapter, and how much a hair dryer's power will change.",
  alternates: { canonical: "/en/tools/plug-check" },
});

const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";

export default function EnglishPlugCheckPage() {
  return (
    <PageShell locale="en" narrow backHref={toolPath("en", "/tools")} backLabel={toolUiEn.backToTools} eyebrow="Tools · Plug Check" title={<>Travel Plug &amp; Voltage Check</>} intro="Japan runs on 100V, Taiwan on 110V. Tap an appliance to see if it can come along, then check your own label in detail.">
      <ToolJsonLd href="/tools/plug-check" locale="en" />
      <p className="text-xs font-light text-(--muted)">About the data: nominal voltage and frequency for each place (official standards, no check date) plus a rule of thumb. Not a safety certification.</p>
      <Suspense fallback={<div className="min-h-[900px] sm:min-h-[886px]" />}>
        <PlugCheck locale="en" />
      </Suspense>
      <ToolFaq href="/tools/plug-check" locale="en" />
      <ToolNote locale="en">
        <p>
          The figures for each place are nominal values: Taiwan 110V/60Hz; Japan 100V, with eastern Japan on 50Hz and western Japan on 60Hz (the dividing line runs roughly from Itoigawa in Niigata Prefecture to the Shizuoka area). The verdicts use a rule of thumb: a voltage difference within 5% is normal; within 10% it works, but a heating appliance&rsquo;s power scales with the square of the voltage (a 110V appliance on Japan&rsquo;s 100V gets about 83%); beyond 10%, do not plug in directly.
          This is not a safety certification. For high-wattage heating appliances (space heaters, hot-water kettles, curling irons), read the manual or ask the manufacturer before you travel.
        </p>
        <p>
          Phone and laptop chargers are usually marked 100–240V, so if the plug fits, you can use them. If you are flying between Taiwan and Japan, the{" "}
          <Link href={toolPath("en", "/tools/airport-distance#arrival")} className={link}>
            airport distance &amp; arrival time
          </Link>{" "}
          tool covers the time difference and flight time.
        </p>
      </ToolNote>
    </PageShell>
  );
}
