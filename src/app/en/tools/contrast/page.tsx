import type { Metadata } from "next";
import { withShare } from "@/lib/site/share-meta";
import ContrastView from "@/components/tools/pages/ContrastView";
import { OWNER_NAME } from "@/lib/site/site";

export const metadata: Metadata = withShare({
  title: `WCAG Color Contrast Checker: Does Your Text Pass AA or AAA? · Contrast — ${OWNER_NAME}`,
  description:
    'Enter a text color and a background to get the WCAG contrast ratio and see whether normal text, large text and UI components pass AA (4.5, 3) and AAA (7, 4.5), with a lightness-only fix if not. Ratios are truncated, never rounded up.',
  alternates: { canonical: "/en/tools/contrast" },
});

export default function Page() {
  return <ContrastView locale="en" />;
}
