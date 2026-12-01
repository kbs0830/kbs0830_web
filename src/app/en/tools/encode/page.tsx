import type { Metadata } from "next";
import { withShare } from "@/lib/site/share-meta";
import EncodeView from "@/components/tools/pages/EncodeView";
import { OWNER_NAME } from "@/lib/site/site";

export const metadata: Metadata = withShare({
  title: `Base64, URL Encode/Decode and JWT Decoder: UTF-8 Safe, Runs in Your Browser · Encode — ${OWNER_NAME}`,
  description:
    'Base64 encode and decode (UTF-8 and URL-safe), URL percent-encoding, and a JWT decoder that shows the header and payload, converts exp to Taipei time and checks for expiry. All local; pasted tokens are never uploaded.',
  alternates: { canonical: "/en/tools/encode" },
});

export default function Page() {
  return <EncodeView locale="en" />;
}
