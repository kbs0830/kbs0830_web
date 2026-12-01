import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { withShare } from "@/lib/site/share-meta";
import PageShell from "@/components/layout/PageShell";
import PlugCheck from "@/components/tools/PlugCheck";
import ToolNote from "@/components/tools/ToolNote";
import ToolJsonLd from "@/components/tools/ToolJsonLd";
import { toolPath, toolUiEn } from "@/lib/tools/tool-en";
import { OWNER_NAME } from "@/lib/site/site";

// 英文版（2026-12-02）：工具元件跟中文版共用，傳 locale="en"；判斷邏輯在 lib/tools/plug-check.ts
export const metadata: Metadata = withShare({
  title: `Can Your Appliance Work in Japan? Voltage, Frequency and Plug Compatibility Check — ${OWNER_NAME}`,
  description: "Check before you travel: pick where you are going (east and west Japan use different frequencies), the voltage and frequency printed on your appliance and your plug type. It tells you if you need a transformer or adapter, and how much a hair dryer's power will change.",
  alternates: { canonical: "/en/tools/plug-check" },
});

const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";

export default function EnglishPlugCheckPage() {
  return (
    <PageShell locale="en" narrow backHref={toolPath("en", "/tools")} backLabel={toolUiEn.backToTools} eyebrow="Tools · Plug Check" title={<>Travel Plug &amp; Voltage Check</>} intro="Can your hair dryer, laptop or rice cooker go with you? Voltage, frequency and plug are checked separately, and if one fails you are told what to bring.">
      <ToolJsonLd href="/tools/plug-check" locale="en" />
      <Suspense fallback={<div className="min-h-[900px] sm:min-h-[886px]" />}>
        <PlugCheck locale="en" />
      </Suspense>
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
