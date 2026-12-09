import CspAnalyzer from "@/features/csp/components/CspAnalyzer";
import PageShell from "@/shared/layout/PageShell";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import type { Locale } from "@/shared/i18n/config";
import { toolPath, toolUiEn } from "@/shared/registry/tool-en";

// 中英文頁共用的畫面（2026-12-02 英文版）。CSP 標頭解讀（TODO J16，2026-11-26）
export default function CspView({ locale = "zh-Hant", embedded = false }: { locale?: Locale; embedded?: boolean }) {
  const en = locale === "en";
  if (embedded) {
    return (
      <>
        <p className="mb-8 text-sm font-light text-(--muted) leading-relaxed">{en
          ? "A long Content-Security-Policy you can't read? Paste it to see what each directive does, where it's too loose and what's missing, all at once."
          : "Content-Security-Policy 一長串看不懂？貼進來，每條指令在管什麼、哪裡寫得太鬆、少了什麼，一次看完。"}</p>
      <CspAnalyzer locale={locale} />
      <div className="mt-16 pt-6 border-t border-(--border) text-xs text-(--muted) font-light leading-relaxed space-y-2">
        {en ? (
          <>
            <p>
              This site&apos;s own CSP was tuned from Report-Only up to enforcing: collect violation reports first, add the sources that were blocked by mistake, then switch to a policy that really blocks.
              This tool turns the things I kept checking during that process into a checklist.
            </p>
            <p>
              It only judges how the policy is written: for example <span className="font-mono">&apos;unsafe-inline&apos;</span> in script-src, <span className="font-mono">*</span>, a bare <span className="font-mono">https:</span>,
              or a public CDN without a path all let an XSS-injected script run anyway.
              It doesn&apos;t connect to check that URLs exist and doesn&apos;t know what your site actually loads, so &quot;no findings&quot; doesn&apos;t mean &quot;no problems&quot;.
              Frameworks (Next.js inline scripts, for example) sometimes have to accept certain patterns first, so tighten gradually with Report-Only after you get the results.
            </p>
            <p>Everything is compared in your browser; what you paste is never sent anywhere.</p>
          </>
        ) : (
          <>
            <p>
              這個網站自己的 CSP 是從 Report-Only 一路調到正式開的：先收違規報告、把誤擋的來源補進去，再切成會真的擋。
              這個工具把那段過程裡常查的東西整理成檢查表。
            </p>
            <p>
              判斷只看「寫法」：例如 script-src 的 <span className="font-mono">&apos;unsafe-inline&apos;</span>、<span className="font-mono">*</span>、
              整個 <span className="font-mono">https:</span>、公共 CDN 沒加路徑，都會讓 XSS 注入的腳本照樣被放行。
              它不會去連線檢查網址是否存在，也不知道你的網站實際載入了什麼，所以「沒有風險」不等於「沒有問題」。
              框架（例如 Next.js 的行內腳本）有時必須先接受某些寫法，建議拿到結果後搭配 Report-Only 慢慢收緊。
            </p>
            <p>全部在你的瀏覽器裡比對，貼的內容不會送出去。</p>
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
      eyebrow="Tools · CSP"
      title={en ? "CSP Header Analyzer" : <>CSP 標頭解讀</>}
      intro={
        en
          ? "A long Content-Security-Policy you can't read? Paste it to see what each directive does, where it's too loose and what's missing, all at once."
          : "Content-Security-Policy 一長串看不懂？貼進來，每條指令在管什麼、哪裡寫得太鬆、少了什麼，一次看完。"
      }
    >
      <ToolJsonLd href="/tools/csp" locale={locale} />
      <CspAnalyzer locale={locale} />
      <ToolFaq href="/tools/csp" locale={locale} />
      <ToolNote locale={locale}>
        {en ? (
          <>
            <p>
              This site&apos;s own CSP was tuned from Report-Only up to enforcing: collect violation reports first, add the sources that were blocked by mistake, then switch to a policy that really blocks.
              This tool turns the things I kept checking during that process into a checklist.
            </p>
            <p>
              It only judges how the policy is written: for example <span className="font-mono">&apos;unsafe-inline&apos;</span> in script-src, <span className="font-mono">*</span>, a bare <span className="font-mono">https:</span>,
              or a public CDN without a path all let an XSS-injected script run anyway.
              It doesn&apos;t connect to check that URLs exist and doesn&apos;t know what your site actually loads, so &quot;no findings&quot; doesn&apos;t mean &quot;no problems&quot;.
              Frameworks (Next.js inline scripts, for example) sometimes have to accept certain patterns first, so tighten gradually with Report-Only after you get the results.
            </p>
            <p>Everything is compared in your browser; what you paste is never sent anywhere.</p>
          </>
        ) : (
          <>
            <p>
              這個網站自己的 CSP 是從 Report-Only 一路調到正式開的：先收違規報告、把誤擋的來源補進去，再切成會真的擋。
              這個工具把那段過程裡常查的東西整理成檢查表。
            </p>
            <p>
              判斷只看「寫法」：例如 script-src 的 <span className="font-mono">&apos;unsafe-inline&apos;</span>、<span className="font-mono">*</span>、
              整個 <span className="font-mono">https:</span>、公共 CDN 沒加路徑，都會讓 XSS 注入的腳本照樣被放行。
              它不會去連線檢查網址是否存在，也不知道你的網站實際載入了什麼，所以「沒有風險」不等於「沒有問題」。
              框架（例如 Next.js 的行內腳本）有時必須先接受某些寫法，建議拿到結果後搭配 Report-Only 慢慢收緊。
            </p>
            <p>全部在你的瀏覽器裡比對，貼的內容不會送出去。</p>
          </>
        )}
      </ToolNote>
    </PageShell>
  );
}
