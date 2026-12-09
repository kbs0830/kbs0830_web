import type { Metadata } from "next";
import { withShare } from "@/shared/site/share-meta";
import DevConvertView from "@/features/timestamp/components/DevConvertView";
import { OWNER_NAME } from "@/shared/site/site";

// 2026-12-02 小工具整併：Base64・URL・JWT、Cron 表達式解讀併進來當分頁（#encode、#cron）
export const metadata: Metadata = withShare({
  title: `Unix Timestamp Converter, Base64 & JWT Decoder, Cron Explainer · Dev Converters — ${OWNER_NAME}`,
  description:
    "Paste a Unix timestamp (seconds or milliseconds) to get UTC, Taipei and Tokyo time; encode and decode Base64 and URLs and read a JWT (exp shown in Taipei time, expiry check); translate a cron expression into plain English with the next 5 run times. Runs in your browser; nothing is uploaded.",
  alternates: { canonical: "/en/tools/timestamp" },
});

export default function Page() {
  return <DevConvertView locale="en" />;
}
