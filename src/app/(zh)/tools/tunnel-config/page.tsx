import type { Metadata } from "next";
import { withShare } from "@/lib/site/share-meta";
import TunnelConfigView from "@/components/tools/pages/TunnelConfigView";
import { OWNER_NAME } from "@/lib/site/site";

// 2026-11-30：Cloudflare Tunnel config.yml 檢查，規則與官方出處在 lib/tools/tunnel-config.ts 檔頭
export const metadata: Metadata = withShare({
  title: `Cloudflare Tunnel config.yml 檢查：ingress 規則、catch-all、萬用字元 · Tunnel Config — ${OWNER_NAME}`,
  description: "貼上 Cloudflare Tunnel 的 config.yml，檢查 ingress 有沒有以 catch-all 收尾、萬用字元寫法、hostname 格式、重複規則與可能被蓋掉的規則，列出路由順序。在瀏覽器本機檢查，設定檔不上傳。",
  alternates: { canonical: "/tools/tunnel-config" },
});

export default function Page() {
  return <TunnelConfigView />;
}
