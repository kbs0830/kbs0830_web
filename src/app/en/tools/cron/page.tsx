import type { Metadata } from "next";
import { withShare } from "@/lib/site/share-meta";
import CronView from "@/components/tools/pages/CronView";
import { OWNER_NAME } from "@/lib/site/site";

export const metadata: Metadata = withShare({
  title: `Cron Expression Explainer: Plain English and the Next 5 Run Times · Cron — ${OWNER_NAME}`,
  description:
    'Paste a cron expression such as */5 * * * * or 0 9 * * 1-5 to get plain English and the next 5 run times, in Taipei, Tokyo or UTC. Supports @daily-style macros and month and weekday names.',
  alternates: { canonical: "/en/tools/cron" },
});

export default function Page() {
  return <CronView locale="en" />;
}
