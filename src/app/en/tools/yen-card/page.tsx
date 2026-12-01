import type { Metadata } from "next";
import Link from "next/link";
import PageShell from "@/components/layout/PageShell";
import YenCard from "@/components/tools/YenCard";
import ToolNote from "@/components/tools/ToolNote";
import ToolJsonLd from "@/components/tools/ToolJsonLd";
import { withShare } from "@/lib/site/share-meta";
import { toolPath, toolUiEn } from "@/lib/tools/tool-en";
import { OWNER_NAME } from "@/lib/site/site";

export const metadata: Metadata = withShare({
  title: `Yen to NT$ Quick-Reference Card: Today's Rate as a Phone Wallpaper — ${OWNER_NAME}`,
  description: "Make a cheat sheet from today's best bank cash rate for yen: yen prices in NT$ and NT$ amounts in yen. Download it as a PNG and use it as a phone wallpaper, so you don't need a calculator in Japan.",
  alternates: { canonical: "/en/tools/yen-card" },
});

const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";

export default function EnglishYenCardPage() {
  return (
    <PageShell locale="en" backHref={toolPath("en", "/tools")} backLabel={toolUiEn.backToTools} eyebrow="Tools · Yen Card" title={<>Yen Quick-Reference Card</>} intro="Today's exchange rate as a phone wallpaper: what ¥100 to ¥20,000 prices cost in NT$, and roughly how many yen your NT$ will buy.">
      <ToolJsonLd href="/tools/yen-card" locale="en" />
      <YenCard locale="en" />
      <ToolNote locale="en">
        <p>
          The rate is the lowest cash selling rate among five Taiwanese banks (Bank of Taiwan, E.SUN, Mega, SinoPac and Hua Nan), from the same data as the{" "}
          <Link href={toolPath("en", "/tools/jpy")} className={link}>
            yen exchange comparison
          </Link>
          . The card is drawn as a PNG in your browser and is never uploaded. It uses system fonts, so letterforms may differ slightly between phones.
        </p>
        <p>Once saved, the card&rsquo;s rate is frozen. Make a fresh one the day before you leave; the price you actually get when exchanging cash or paying by card depends on the moment.</p>
      </ToolNote>
    </PageShell>
  );
}
