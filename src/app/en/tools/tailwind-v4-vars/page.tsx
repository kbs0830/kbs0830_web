import type { Metadata } from "next";
import { withShare } from "@/lib/site/share-meta";
import TailwindVarsView from "@/components/tools/pages/TailwindVarsView";
import { OWNER_NAME } from "@/lib/site/site";

export const metadata: Metadata = withShare({
  title: `Tailwind v4 CSS Variable Syntax Check: Square Brackets to Parentheses (bg-(--x)) · Tailwind v4 — ${OWNER_NAME}`,
  description:
    'Colors or backgrounds suddenly gone after upgrading to Tailwind CSS v4? The v3 square-bracket variable syntax compiles to invalid CSS in v4. Paste your classes to find what to fix and convert it to the v4 parentheses syntax in one click.',
  alternates: { canonical: "/en/tools/tailwind-v4-vars" },
});

export default function Page() {
  return <TailwindVarsView locale="en" />;
}
