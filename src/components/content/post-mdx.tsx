import { Fragment, type ReactNode } from "react";
import { headingId } from "@/lib/content/blog";
import CopyCodeButton from "@/components/ui/CopyCodeButton";
import Phrase from "@/components/ui/Phrase";
import type { Locale } from "@/lib/i18n/config";

// 文章內文（MDX）用的元件：中文文章頁 app/(zh)/blog/[slug] 跟英文文章頁 app/en/blog/[slug] 共用（2026-12-01，待辦 A5；
// 原本寫在中文文章頁裡）。兩種語言的差別只有小標：中文包 <Phrase>（只在詞之間換行），英文不用。

// h2 的純文字（目錄的 id 要跟它一樣）
const textOf = (node: ReactNode): string =>
  typeof node === "string" || typeof node === "number"
    ? String(node)
    : Array.isArray(node)
      ? node.map(textOf).join("")
      : node && typeof node === "object" && "props" in node
        ? textOf((node.props as { children?: ReactNode }).children)
        : "";

// 標題裡的純文字段包 <Phrase>（只在詞之間換行）；<code>、<a> 這些元素原樣留著
const phrased = (node: ReactNode): ReactNode =>
  typeof node === "string" ? <Phrase>{node}</Phrase> : Array.isArray(node) ? node.map((n, i) => <Fragment key={i}>{phrased(n)}</Fragment>) : node;

export function postMdxComponents(locale: Locale = "zh-Hant") {
  const heading = (children: ReactNode) => (locale === "en" ? children : phrased(children));
  return {
    // id 給目錄跳過來；scroll-mt 留固定導覽列的高度
    // 小標的文字部分包 <Phrase>（2026-11-30，A21s／411px 全站掃描：17 個小標在詞中間換行，例「設／定」「政／黨」）；行內 code、連結照舊
    h2: ({ children, ...props }: React.ComponentPropsWithoutRef<"h2">) => (
      <h2 id={headingId(textOf(children))} className="text-xl font-light text-(--text) mt-10 mb-4 font-serif scroll-mt-24" {...props}>
        {heading(children)}
      </h2>
    ),
    h3: ({ children, ...props }: React.ComponentPropsWithoutRef<"h3">) => (
      <h3 className="text-base font-normal text-(--text) mt-8 mb-3" {...props}>
        {heading(children)}
      </h3>
    ),
    p: (props: React.ComponentPropsWithoutRef<"p">) => (
      <p className="text-[15px] sm:text-sm font-light text-(--text) leading-[1.9] sm:leading-relaxed mb-5 sm:mb-4" {...props} />
    ),
    ul: (props: React.ComponentPropsWithoutRef<"ul">) => (
      <ul className="space-y-2 mb-4 pl-1" {...props} />
    ),
    li: (props: React.ComponentPropsWithoutRef<"li">) => (
      <li className="flex items-start gap-3 text-[15px] sm:text-sm leading-[1.8] sm:leading-normal font-light text-(--text)">
        <span className="text-(--accent) mt-0.5 shrink-0" aria-hidden>▸</span>
        <span {...props} />
      </li>
    ),
    code: (props: React.ComponentPropsWithoutRef<"code">) => (
      <code
        className="text-[13px] px-1.5 py-0.5 rounded-sm bg-(--surface) border border-(--border) font-mono [overflow-wrap:anywhere]"
        {...props}
      />
    ),
    // 程式碼區塊：右上角有「複製」（CopyCodeButton 是唯一的 client 部分，程式碼本身照舊 server 產生）
    // tabIndex={0}（2026-11-30，A21s 上跑 axe 抓到 scrollable-region-focusable）：手機寬度下長的程式碼會左右捲，
    // 鍵盤要能對焦到才捲得動。桌機通常放得下所以之前的 a11y 測試沒抓到；e2e/a11y.spec.ts 的手機段加了這頁
    pre: (props: React.ComponentPropsWithoutRef<"pre">) => (
      <div className="relative group mb-5 -mx-6 sm:mx-0">
        <pre
          tabIndex={0}
          className="text-[12.5px] sm:text-[13px] leading-relaxed p-4 rounded-none sm:rounded-sm border-y sm:border-x bg-(--surface) border-(--border) overflow-x-auto [&_code]:bg-transparent [&_code]:border-0 [&_code]:p-0 font-mono print:whitespace-pre-wrap print:break-words print:overflow-visible print:border print:mx-0"
          {...props}
        />
        <span className="print:hidden">
          <CopyCodeButton />
        </span>
      </div>
    ),
    strong: (props: React.ComponentPropsWithoutRef<"strong">) => (
      <strong className="font-medium text-(--accent)" {...props} />
    ),
    // 站外連結開新分頁；站內（/blog/… 互相引用）照常在同一頁換過去
    a: (props: React.ComponentPropsWithoutRef<"a">) => (
      <a
        className="text-(--accent) underline decoration-(--border) underline-offset-2 hover:decoration-(--accent) transition-colors"
        {...(props.href?.startsWith("/") ? {} : { target: "_blank", rel: "noopener noreferrer" })}
        {...props}
      />
    ),
    // Markdown 表格（remark-gfm，2026-11-09）：窄螢幕可以左右滑，不會把整頁撐寬。
    // tabIndex：可以左右捲的區塊要能用鍵盤對焦（axe scrollable-region-focusable，2026-11-30 手機寬度全站掃描）
    table: (props: React.ComponentPropsWithoutRef<"table">) => (
      <div tabIndex={0} className="overflow-x-auto mb-5 -mx-6 sm:mx-0 px-6 sm:px-0">
        <table className="w-full text-[13px] border-collapse" {...props} />
      </div>
    ),
    th: (props: React.ComponentPropsWithoutRef<"th">) => (
      <th className="text-left font-normal text-(--muted) border-b border-(--border) py-2 pr-4 whitespace-nowrap" {...props} />
    ),
    // 第一欄 break-keep（2026-12-01 A21s 全站掃描）：漢字之間都能斷行，表格自動排版會把第一欄（「軟體」「長提示」這類標籤）
    // 壓到一個字寬、一字一行。keep-all 讓漢字之間不能自己斷，只在空白、標點換行；只放第一欄，後面的長句照常折行
    td: (props: React.ComponentPropsWithoutRef<"td">) => (
      <td className="font-light text-(--text) border-b border-(--border) py-2 pr-4 align-top first:break-keep" {...props} />
    ),
  };
}
