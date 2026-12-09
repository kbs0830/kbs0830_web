import Link from "next/link";
import TunnelCheck from "@/features/csp/components/TunnelCheck";
import PageShell from "@/shared/layout/PageShell";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import type { Locale } from "@/shared/i18n/config";
import { toolPath, toolUiEn } from "@/shared/registry/tool-en";

const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";

// 中英文頁共用的畫面（2026-12-02 英文版）
export default function TunnelConfigView({ locale = "zh-Hant", embedded = false }: { locale?: Locale; embedded?: boolean }) {
  const en = locale === "en";
  const docs = "https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/do-more-with-tunnels/local-management/configuration-file/";
  if (embedded) {
    return (
      <>
        <p className="mb-8 text-sm font-light text-(--muted) leading-relaxed">{en ? "Paste a config.yml to check the ingress rules and see how routes will be matched." : "貼上 config.yml，檢查 ingress 規則有沒有寫對，列出路由會怎麼比對。"}</p>
      <TunnelCheck locale={locale} />
      <div className="mt-16 pt-6 border-t border-(--border) text-xs text-(--muted) font-light leading-relaxed space-y-2">
        {en ? (
          <>
            <p>
              The checks follow what Cloudflare&apos;s{" "}
              <a className={link} href={docs} target="_blank" rel="noopener noreferrer">
                Configuration file
              </a>{" "}
              page says explicitly: a config with ingress must end in a catch-all rule (no hostname and no path); wildcards are only supported at the start (*.example.com); warp-routing is no longer supported from cloudflared 2023.9.0. Things the docs don&apos;t spell out (whether the first matching rule wins, whether service must include a protocol) only get a note, not an error.
            </p>
            <p>
              This is not a full YAML parser; it only understands the common shapes of tunnel, credentials-file and the ingress list. The most reliable check is <code className="font-mono">cloudflared tunnel ingress validate</code> on the machine itself, and to see which rule a URL matches use <code className="font-mono">cloudflared tunnel ingress rule https://your-url</code>.
            </p>
            <p>
              Config looks fine but the site is still unreachable? Check that the service&apos;s start command includes <code className="font-mono">tunnel run</code>; how I found that out is in{" "}
              <Link href="/en/blog/tunnel-down-four-days" className={link}>
                the post about the site being down for 4 days without anyone noticing
              </Link>
              .
            </p>
          </>
        ) : (
          <>
            <p>
              檢查依據 Cloudflare 官方「
              <a className={link} href={docs} target="_blank" rel="noopener noreferrer">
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
          </>
        )}
      </div>
      </>
    );
  }
  return (
    <PageShell
      narrow
      locale={locale}
      backHref={toolPath(locale, "/tools")}
      backLabel={en ? toolUiEn.backToTools : "返回小工具"}
      eyebrow="Tools · Tunnel Config"
      title={en ? "Tunnel Config Check" : <>Tunnel 設定檢查</>}
      intro={en ? "Paste a config.yml to check the ingress rules and see how routes will be matched." : "貼上 config.yml，檢查 ingress 規則有沒有寫對，列出路由會怎麼比對。"}
    >
      <ToolJsonLd href="/tools/tunnel-config" locale={locale} />
      <TunnelCheck locale={locale} />
      <ToolFaq href="/tools/tunnel-config" locale={locale} />
      <ToolNote href="/tools/tunnel-config" locale={locale}>
        {en ? (
          <>
            <p>
              The checks follow what Cloudflare&apos;s{" "}
              <a className={link} href={docs} target="_blank" rel="noopener noreferrer">
                Configuration file
              </a>{" "}
              page says explicitly: a config with ingress must end in a catch-all rule (no hostname and no path); wildcards are only supported at the start (*.example.com); warp-routing is no longer supported from cloudflared 2023.9.0. Things the docs don&apos;t spell out (whether the first matching rule wins, whether service must include a protocol) only get a note, not an error.
            </p>
            <p>
              This is not a full YAML parser; it only understands the common shapes of tunnel, credentials-file and the ingress list. The most reliable check is <code className="font-mono">cloudflared tunnel ingress validate</code> on the machine itself, and to see which rule a URL matches use <code className="font-mono">cloudflared tunnel ingress rule https://your-url</code>.
            </p>
            <p>
              Config looks fine but the site is still unreachable? Check that the service&apos;s start command includes <code className="font-mono">tunnel run</code>; how I found that out is in{" "}
              <Link href="/en/blog/tunnel-down-four-days" className={link}>
                the post about the site being down for 4 days without anyone noticing
              </Link>
              .
            </p>
          </>
        ) : (
          <>
            <p>
              檢查依據 Cloudflare 官方「
              <a className={link} href={docs} target="_blank" rel="noopener noreferrer">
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
          </>
        )}
      </ToolNote>
    </PageShell>
  );
}
