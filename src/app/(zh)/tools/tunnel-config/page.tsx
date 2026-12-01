import type { Metadata } from "next";
import Link from "next/link";
import { withShare } from "@/lib/site/share-meta";
import PageShell from "@/components/layout/PageShell";
import TunnelCheck from "@/components/tools/TunnelCheck";
import ToolNote from "@/components/tools/ToolNote";
import ToolJsonLd from "@/components/tools/ToolJsonLd";
import { OWNER_NAME } from "@/lib/site/site";

// 2026-11-30：Cloudflare Tunnel config.yml 檢查，規則與官方出處在 lib/tools/tunnel-config.ts 檔頭
export const metadata: Metadata = withShare({
  title: `Cloudflare Tunnel config.yml 檢查：ingress 規則、catch-all、萬用字元 · Tunnel Config — ${OWNER_NAME}`,
  description: "貼上 Cloudflare Tunnel 的 config.yml，檢查 ingress 有沒有以 catch-all 收尾、萬用字元寫法、hostname 格式、重複規則與可能被蓋掉的規則，列出路由順序。在瀏覽器本機檢查，設定檔不上傳。",
  alternates: { canonical: "/tools/tunnel-config" },
});

const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";

export default function Page() {
  return (
    <PageShell narrow backHref="/tools" backLabel="返回小工具" eyebrow="Tools · Tunnel Config" title={<>Tunnel 設定檢查</>} intro="貼上 config.yml，檢查 ingress 規則有沒有寫對，列出路由會怎麼比對。">
      <ToolJsonLd href="/tools/tunnel-config" />
      <TunnelCheck />
      <ToolNote href="/tools/tunnel-config">
        <p>
          檢查依據 Cloudflare 官方「
          <a className={link} href="https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/do-more-with-tunnels/local-management/configuration-file/" target="_blank" rel="noopener noreferrer">
            Configuration file
          </a>
          」頁明確寫到的：有 ingress 的設定檔必須以 catch-all 規則（沒有 hostname 也沒有 path）收尾；萬用字元只支援開頭的 *.example.com；warp-routing 在 cloudflared 2023.9.0 起不再支援。官方沒有明說的（規則是否先符合者優先、service 一定要寫協定）只給提醒，不判錯。
        </p>
        <p>
          這不是完整的 YAML 解析，只認得 tunnel、credentials-file、ingress 清單這幾種常見寫法。最準的檢查是在機器上跑 <code className="font-mono">cloudflared tunnel ingress validate</code>，要看某個網址會比對到第幾條規則用 <code className="font-mono">cloudflared tunnel ingress rule https://你的網址</code>。
        </p>
        <p>
          設定檔沒問題、外網還是連不上？服務的啟動指令有沒有帶 <code className="font-mono">tunnel run</code> 也要看，經過寫在{" "}
          <Link href="/blog/tunnel-down-four-days" className={link}>
            網站斷了 4 天沒人發現
          </Link>
          。
        </p>
      </ToolNote>
    </PageShell>
  );
}
