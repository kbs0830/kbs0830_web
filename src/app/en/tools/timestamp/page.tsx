import type { Metadata } from "next";
import { withShare } from "@/lib/site/share-meta";
import TimestampView from "@/components/tools/pages/TimestampView";
import { OWNER_NAME } from "@/lib/site/site";

export const metadata: Metadata = withShare({
  title: `Unix Timestamp Converter: Seconds and Milliseconds to Taipei and Tokyo Time · Timestamp — ${OWNER_NAME}`,
  description:
    'Paste a Unix timestamp (seconds or milliseconds) or a date to get UTC, Taipei and Tokyo time and ISO 8601 at once, plus how long ago it was. Runs in your browser; nothing is uploaded.',
  alternates: { canonical: "/en/tools/timestamp" },
});

export default function Page() {
  return <TimestampView locale="en" />;
}
