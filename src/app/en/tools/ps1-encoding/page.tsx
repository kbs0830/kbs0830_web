import type { Metadata } from "next";
import { withShare } from "@/lib/site/share-meta";
import Ps1EncodingView from "@/components/tools/pages/Ps1EncodingView";
import { OWNER_NAME } from "@/lib/site/site";

export const metadata: Metadata = withShare({
  title: `PowerShell Garbled Text Check: Does Your .ps1 Need a BOM? (Windows PowerShell 5.1) · PS1 Encoding — ${OWNER_NAME}`,
  description:
    'Non-English text garbled, or a "string is missing the terminator" error, when running a .ps1 in Windows PowerShell 5.1? Usually the file lacks a UTF-8 BOM. Drop it in to check its encoding and download a fixed copy. Files are never uploaded.',
  alternates: { canonical: "/en/tools/ps1-encoding" },
});

export default function Page() {
  return <Ps1EncodingView locale="en" />;
}
