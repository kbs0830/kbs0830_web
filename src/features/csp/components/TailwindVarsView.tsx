import Link from "next/link";
import TailwindVarCheck from "@/features/csp/components/TailwindVarCheck";
import Phrase from "@/shared/ui/Phrase";
import PageShell from "@/shared/layout/PageShell";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import type { Locale } from "@/shared/i18n/config";
import { toolPath, toolUiEn } from "@/shared/registry/tool-en";

// 中英文頁共用的畫面（2026-12-02 英文版）
export default function TailwindVarsView({ locale = "zh-Hant", embedded = false }: { locale?: Locale; embedded?: boolean }) {
  const en = locale === "en";
  if (embedded) {
    return (
      <>
        <p className="mb-8 text-sm font-light text-(--muted) leading-relaxed">{en ? "After upgrading to Tailwind v4, did some button backgrounds or text colors vanish? It is most likely the v3 square-bracket-plus-CSS-variable syntax. Paste your code to find what to change." : "升級到 Tailwind v4 之後，某些按鈕的背景、文字顏色突然不見了？多半是 v3 的「方括號＋CSS 變數」寫法。貼進來，找出要改的地方。"}</p>
      <TailwindVarCheck locale={locale} />
      <div className="mt-16 pt-6 border-t border-(--border) text-xs text-(--muted) font-light leading-relaxed space-y-2">
        {en ? (
          <>
            <p>
              v4 removed the shorthand that puts a CSS variable straight inside square brackets and replaced it with parentheses, for example <span className="font-mono">bg-(--accent)</span>.
              The old syntax doesn&apos;t raise an error; it compiles to an invalid CSS declaration (the value becomes the literal <span className="font-mono">--accent</span> instead of var()),
              and the browser ignores it. So a theme that happens to get by on an inherited color looks fine while the other theme goes completely invisible.
            </p>
            <p>
              That is exactly what happened to this site in July 2026: 116 places, and the home page buttons turned transparent in light mode. The fix, and another trap I hit (Tailwind compiles counter-examples in .md docs as classes too),
              are written up on{" "}
              <Link href="/en/projects/kbs0830-web" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">
                this site&apos;s project page
              </Link>
              . Square brackets are kept for real literal values (<span className="font-mono">w-[1px]</span>, <span className="font-mono">text-[13px]</span>), and this tool leaves those alone.
            </p>
            <p>Everything is compared in your browser; what you paste is never sent anywhere.</p>
          </>
        ) : (
          <>
            <p>
              v4 把「方括號裡直接放 CSS 變數」的簡寫拿掉了，改成小括號，例如 <span className="font-mono">bg-(--accent)</span>。
              舊寫法不會報錯，而是編譯成一條無效的 CSS（屬性值變成字面上的 <span className="font-mono">--accent</span>，不是 var()），
              瀏覽器直接忽略——所以只有「剛好因為繼承色矇混過關」的主題看起來正常，另一個主題整個看不見。
            </p>
            <p>
              這個網站 2026 年 7 月就是這樣：全站 116 處，淺色模式下首頁按鈕變透明。修法跟踩到的另一個坑（Tailwind 會把 .md 文件裡的反例也當成 class 編進去）
              記在{" "}
              <Link href="/projects/kbs0830-web" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">
                這個網站的作品頁
              </Link>
              。方括號留給真正的字面值（<span className="font-mono">w-[1px]</span>、<span className="font-mono">text-[13px]</span>），這個工具不會動它們。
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
      eyebrow="Tools · Tailwind v4"
      title={en ? "Tailwind v4 Variable Syntax Check" : <Phrase>Tailwind v4 變數寫法檢查</Phrase>}
      intro={en ? "After upgrading to Tailwind v4, did some button backgrounds or text colors vanish? It is most likely the v3 square-bracket-plus-CSS-variable syntax. Paste your code to find what to change." : "升級到 Tailwind v4 之後，某些按鈕的背景、文字顏色突然不見了？多半是 v3 的「方括號＋CSS 變數」寫法。貼進來，找出要改的地方。"}
    >
      <ToolJsonLd href="/tools/tailwind-v4-vars" locale={locale} />
      <TailwindVarCheck locale={locale} />
      <ToolFaq href="/tools/tailwind-v4-vars" locale={locale} />
      <ToolNote href="/tools/tailwind-v4-vars" locale={locale}>
        {en ? (
          <>
            <p>
              v4 removed the shorthand that puts a CSS variable straight inside square brackets and replaced it with parentheses, for example <span className="font-mono">bg-(--accent)</span>.
              The old syntax doesn&apos;t raise an error; it compiles to an invalid CSS declaration (the value becomes the literal <span className="font-mono">--accent</span> instead of var()),
              and the browser ignores it. So a theme that happens to get by on an inherited color looks fine while the other theme goes completely invisible.
            </p>
            <p>
              That is exactly what happened to this site in July 2026: 116 places, and the home page buttons turned transparent in light mode. The fix, and another trap I hit (Tailwind compiles counter-examples in .md docs as classes too),
              are written up on{" "}
              <Link href="/en/projects/kbs0830-web" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">
                this site&apos;s project page
              </Link>
              . Square brackets are kept for real literal values (<span className="font-mono">w-[1px]</span>, <span className="font-mono">text-[13px]</span>), and this tool leaves those alone.
            </p>
            <p>Everything is compared in your browser; what you paste is never sent anywhere.</p>
          </>
        ) : (
          <>
            <p>
              v4 把「方括號裡直接放 CSS 變數」的簡寫拿掉了，改成小括號，例如 <span className="font-mono">bg-(--accent)</span>。
              舊寫法不會報錯，而是編譯成一條無效的 CSS（屬性值變成字面上的 <span className="font-mono">--accent</span>，不是 var()），
              瀏覽器直接忽略——所以只有「剛好因為繼承色矇混過關」的主題看起來正常，另一個主題整個看不見。
            </p>
            <p>
              這個網站 2026 年 7 月就是這樣：全站 116 處，淺色模式下首頁按鈕變透明。修法跟踩到的另一個坑（Tailwind 會把 .md 文件裡的反例也當成 class 編進去）
              記在{" "}
              <Link href="/projects/kbs0830-web" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">
                這個網站的作品頁
              </Link>
              。方括號留給真正的字面值（<span className="font-mono">w-[1px]</span>、<span className="font-mono">text-[13px]</span>），這個工具不會動它們。
            </p>
            <p>全部在你的瀏覽器裡比對，貼的內容不會送出去。</p>
          </>
        )}
      </ToolNote>
    </PageShell>
  );
}
