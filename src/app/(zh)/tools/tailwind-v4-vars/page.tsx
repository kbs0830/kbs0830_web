import type { Metadata } from "next";
import { withShare } from "@/lib/site/share-meta";
import TailwindVarsView from "@/components/tools/pages/TailwindVarsView";
import { OWNER_NAME } from "@/lib/site/site";

// Tailwind v4 CSS 變數寫法檢查（TODO J14，2026-11-25）
export const metadata: Metadata = withShare({
  title: `Tailwind v4 CSS 變數寫法檢查：方括號改小括號（bg-(--x)） · Tailwind v4 — ${OWNER_NAME}`,
  description: "升級 Tailwind CSS v4 後顏色、背景突然不見？v3 的方括號變數寫法在 v4 會編譯成無效的 CSS。貼上 class 找出要改的地方，一鍵換成 v4 的小括號寫法。",
  alternates: { canonical: "/tools/tailwind-v4-vars" },
});

export default function Page() {
  return <TailwindVarsView />;
}
