import type { Metadata } from "next";
import { withShare } from "@/lib/site/share-meta";
import CspView from "@/components/tools/pages/CspView";
import { OWNER_NAME } from "@/lib/site/site";

export const metadata: Metadata = withShare({
  title: `CSP Header Analyzer: Explain Every Directive, Flag unsafe-inline Risks · CSP Analyzer — ${OWNER_NAME}`,
  description:
    'Paste a Content-Security-Policy to get every directive explained, risks such as unsafe-inline, unsafe-eval, wildcards and a missing base-uri flagged, and fixes suggested. Runs entirely in your browser.',
  alternates: { canonical: "/en/tools/csp" },
});

export default function Page() {
  return <CspView locale="en" />;
}
