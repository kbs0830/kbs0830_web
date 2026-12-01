import type { Metadata } from "next";
import { withShare } from "@/lib/site/share-meta";
import TunnelConfigView from "@/components/tools/pages/TunnelConfigView";
import { OWNER_NAME } from "@/lib/site/site";

export const metadata: Metadata = withShare({
  title: `Cloudflare Tunnel config.yml Checker: Ingress Rules, Catch-All, Wildcards · Tunnel Config — ${OWNER_NAME}`,
  description:
    'Paste a Cloudflare Tunnel config.yml to check that ingress ends with a catch-all, wildcard syntax, hostname format, duplicate and shadowed rules, and see the route order. Checked locally in your browser; the config is never uploaded.',
  alternates: { canonical: "/en/tools/tunnel-config" },
});

export default function Page() {
  return <TunnelConfigView locale="en" />;
}
