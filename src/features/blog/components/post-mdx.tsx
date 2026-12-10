import { Children, Fragment, isValidElement, type ReactNode } from "react";
import { headingId } from "@/features/blog/lib/blog";
import CopyCodeButton from "@/shared/ui/CopyCodeButton";
import Phrase from "@/shared/ui/Phrase";
import type { Locale } from "@/shared/i18n/config";

// 文章內文（MDX）用的元件：中文文章頁 app/(zh)/blog/[slug] 跟英文文章頁 app/en/blog/[slug] 共用（2026-12-01，待辦 A5；
// 原本寫在中文文章頁裡）。兩種語言的差別只有小標：中文包 <Phrase>（只在詞之間換行），英文不用。
//
// 2026-12-01 改版（文章頁閱讀體驗）：所有元素收成同一套尺度，新元素照這幾個常數排，不要再各寫各的數字。
// - 字：內文跟清單一樣（手機 15px／1.7、桌機 14px／relaxed；2026-12-02 手機從 1.9 收到 1.7，使用者：「行距太開了」）；程式碼、表格、行內 code 一律 13px；圖說、註腳 12px 灰字
// - 間距：文字段落之間 mb-4（16px，手機桌機同）；有框的區塊（程式碼、表格、引言、圖）上下手機 my-5（20px）／桌機 my-6（24px），
//   跟段落的 margin 疊在一起時取大的（margin collapse），所以框的上下一邊不會 20 一邊 0；小標上下手機也比桌機緊一級
// 改之前量到的問題（390px）：有序清單編號全不見（li 一律畫 ▸、preflight 拿掉了 list-style）而且下面黏著下一段（mb 0）；
// 引言沒有樣式、字比內文大（16px）；程式碼手機 12.5px、表格 13px 兩種小字
const BODY = "text-[15px] sm:text-sm font-light text-(--text) leading-[1.7] sm:leading-relaxed";
const TEXT_GAP = "mb-4";
const BOX_GAP = "my-5 sm:my-6";
const SMALL = "text-[13px]";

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

// 圖：Markdown 的 ![說明](路徑 "圖說") 有 title 就變成 <figure>＋<figcaption>。
// 文章目前還沒有圖，先把樣式定好（跟程式碼框同一種框線、圓角、上下間距）
function Img({ title, alt = "", ...props }: React.ComponentPropsWithoutRef<"img">) {
  // 文章裡的圖寬高不固定（MDX 拿不到尺寸），next/image 用不了
  // eslint-disable-next-line @next/next/no-img-element
  const img = <img alt={alt} loading="lazy" decoding="async" className="block max-w-full h-auto mx-auto rounded-sm border border-(--border)" {...props} />;
  return (
    <figure className={`${BOX_GAP} break-inside-avoid`}>
      {img}
      {title && <figcaption className="mt-2 text-xs font-light text-(--muted) leading-relaxed">{title}</figcaption>}
    </figure>
  );
}

export function postMdxComponents(locale: Locale = "zh-Hant") {
  const heading = (children: ReactNode) => (locale === "en" ? children : phrased(children));
  return {
    // id 給目錄跳過來；scroll-mt 留固定導覽列的高度
    // 小標的文字部分包 <Phrase>（2026-11-30，A21s／411px 全站掃描：17 個小標在詞中間換行，例「設／定」「政／黨」）；行內 code、連結照舊
    h2: ({ children, ...props }: React.ComponentPropsWithoutRef<"h2">) => (
      <h2 id={headingId(textOf(children))} className="text-xl font-light text-(--text) mt-10 sm:mt-12 mb-3 sm:mb-4 font-serif scroll-mt-24 leading-snug" {...props}>
        {heading(children)}
      </h2>
    ),
    h3: ({ children, ...props }: React.ComponentPropsWithoutRef<"h3">) => (
      <h3 className="text-base font-normal text-(--text) mt-7 sm:mt-8 mb-2 sm:mb-3 scroll-mt-24 leading-snug" {...props}>
        {heading(children)}
      </h3>
    ),
    // 段落裡只有一張圖：不包 <p>（<figure> 不能放在 <p> 裡，瀏覽器會把 <p> 拆開、水合對不上）
    p: ({ children, ...props }: React.ComponentPropsWithoutRef<"p">) => {
      const only = Children.toArray(children);
      if (only.length === 1 && isValidElement(only[0]) && only[0].type === Img) return <>{children}</>;
      return (
        <p className={`${BODY} ${TEXT_GAP}`} {...props}>
          {children}
        </p>
      );
    },
    img: Img,
    // 清單：無序是 ▸（accent）、有序是等寬灰字編號，兩種都放在同一個寬度的欄裡，文字左緣對齊。
    // 有序清單的編號用 CSS counter（li 是 flex，瀏覽器內建的 list-item 編號不會算），start 從 Markdown 的「5.」接著編
    ul: (props: React.ComponentPropsWithoutRef<"ul">) => <ul className={`space-y-1.5 sm:space-y-2 ${TEXT_GAP}`} {...props} />,
    ol: ({ start, style, ...props }: React.ComponentPropsWithoutRef<"ol">) => (
      <ol className={`space-y-1.5 sm:space-y-2 ${TEXT_GAP}`} style={{ counterReset: `post-ol ${(start ?? 1) - 1}`, ...style }} start={start} {...props} />
    ),
    li: ({ children, ...props }: React.ComponentPropsWithoutRef<"li">) => (
      <li
        className={`flex items-start gap-2 ${BODY} [ol>&]:[counter-increment:post-ol] [ol>&]:before:content-[counter(post-ol)_'.'] [ol>&]:before:shrink-0 [ol>&]:before:w-5 [ol>&]:before:font-mono [ol>&]:before:text-[13px] [ol>&]:before:text-(--muted) [ol>&]:before:pt-px`}
        {...props}
      >
        <span className="w-5 shrink-0 text-(--accent) [ol>li>&]:hidden" aria-hidden>
          ▸
        </span>
        <span className="min-w-0 flex-1">{children}</span>
      </li>
    ),
    // 引言：左邊一條細線＋灰字，跟系列框、目錄同一個語彙（border-l-2）。裡面的段落沿用內文尺寸
    blockquote: (props: React.ComponentPropsWithoutRef<"blockquote">) => (
      <blockquote className={`${BOX_GAP} border-l-2 border-(--border) pl-4 [&>p]:text-(--muted) [&>*:last-child]:mb-0 break-inside-avoid`} {...props} />
    ),
    hr: () => <hr className="my-8 sm:my-12 border-(--border)" />,
    code: (props: React.ComponentPropsWithoutRef<"code">) => (
      <code className={`${SMALL} px-1.5 py-0.5 rounded-sm bg-(--surface) border border-(--border) font-mono [overflow-wrap:anywhere]`} {...props} />
    ),
    // 程式碼區塊：右上角有「複製」（CopyCodeButton 是唯一的 client 部分，程式碼本身照舊 server 產生）
    // tabIndex={0}（2026-11-30，A21s 上跑 axe 抓到 scrollable-region-focusable）：手機寬度下長的程式碼會左右捲，
    // 鍵盤要能對焦到才捲得動。桌機通常放得下所以之前的 a11y 測試沒抓到；e2e/a11y.spec.ts 的手機段加了這頁
    // ⚠️ 按鈕要是這個 div 的直接子元素：CopyCodeButton 用 parentElement 找 <pre>。2026-11-25 列印版在按鈕外面包了一層
    // <span className="print:hidden">，之後「複製」按了都沒反應（找到的是 span），到 2026-12-01 改版才發現；列印隱藏改寫在 div 上
    // 2026-12-10（健檢 P1-14）：① 底色與邊框搬到外層 div——pre 自己要套 .filter-scroll（右緣淡出提示還能橫捲），遮罩會把 pre 的底色邊框一起淡掉；
    // ② 手機（< 640px）pre 上方多留 40px（pt-10）給「複製」鈕：原本鈕絕對定位壓在第一、二行的行尾；桌機鈕只在 hover 才出現，照舊浮在右上角
    pre: (props: React.ComponentPropsWithoutRef<"pre">) => (
      <div className={`relative group ${BOX_GAP} -mx-6 sm:mx-0 rounded-none sm:rounded-sm border-y sm:border-x bg-(--surface) border-(--border) print:mx-0 print:border print:[&>button]:hidden`}>
        <pre
          tabIndex={0}
          className={`filter-scroll ${SMALL} leading-relaxed p-4 max-sm:pt-10 print:pt-4 overflow-x-auto [&_code]:bg-transparent [&_code]:border-0 [&_code]:p-0 font-mono print:whitespace-pre-wrap print:break-words print:overflow-visible`}
          {...props}
        />
        <CopyCodeButton />
      </div>
    ),
    strong: (props: React.ComponentPropsWithoutRef<"strong">) => <strong className="font-medium text-(--accent)" {...props} />,
    // 站外連結開新分頁；站內（/blog/… 互相引用）、頁內（#…，例如註腳）照常在同一頁
    a: (props: React.ComponentPropsWithoutRef<"a">) => (
      // oxlint-disable-next-line jsx-a11y/anchor-has-content -- 內容來自 MDX 傳進來的 props.children（{...props}），靜態看不到
      <a
        className="text-(--accent) underline decoration-(--border) underline-offset-2 hover:decoration-(--accent) transition-colors"
        {...(props.href?.startsWith("/") || props.href?.startsWith("#") ? {} : { target: "_blank", rel: "noopener noreferrer" })}
        {...props}
      />
    ),
    // Markdown 表格（remark-gfm，2026-11-09）：窄螢幕可以左右滑，不會把整頁撐寬。
    // tabIndex：可以左右捲的區塊要能用鍵盤對焦（axe scrollable-region-focusable，2026-11-30 手機寬度全站掃描）
    table: (props: React.ComponentPropsWithoutRef<"table">) => (
      <div tabIndex={0} className={`filter-scroll overflow-x-auto ${BOX_GAP} -mx-6 sm:mx-0 px-6 sm:px-0 print:mx-0 print:px-0 print:overflow-visible`}>
        <table className={`w-full ${SMALL} leading-relaxed border-collapse`} {...props} />
      </div>
    ),
    th: (props: React.ComponentPropsWithoutRef<"th">) => (
      <th className="text-left align-bottom font-normal text-(--muted) border-b border-(--border) py-2 pr-4 last:pr-0 whitespace-nowrap" {...props} />
    ),
    // 第一欄 break-keep（2026-12-01 A21s 全站掃描）：漢字之間都能斷行，表格自動排版會把第一欄（「軟體」「長提示」這類標籤）
    // 壓到一個字寬、一字一行。keep-all 讓漢字之間不能自己斷，只在空白、標點換行；只放第一欄，後面的長句照常折行。
    // min-w-[6em]（2026-12-01 改版）：其他欄也至少 6 個字寬，欄位多的表格寧可左右滑，也不要擠成一欄兩三個字
    td: (props: React.ComponentPropsWithoutRef<"td">) => (
      <td className="font-light text-(--text) border-b border-(--border) py-2 pr-4 last:pr-0 align-top min-w-[6em] first:min-w-0 first:break-keep [&_code]:whitespace-nowrap" {...props} />
    ),
    tr: (props: React.ComponentPropsWithoutRef<"tr">) => <tr className="break-inside-avoid" {...props} />,
    // 註腳（remark-gfm 的 [^1]）：內文的上標用等寬小字，文末那一區跟圖說同一級（12px 灰字），上面一條細線隔開。
    // 「註腳」那個 h2 是 remark 加的 sr-only（props 的 className 會蓋掉上面 h2 的樣式），畫面上不出現
    sup: (props: React.ComponentPropsWithoutRef<"sup">) => <sup className="font-mono text-[11px] ml-0.5 [&>a]:no-underline" {...props} />,
    // remark 給這個 section 的 class 是 footnotes：要合併，不能讓 props 蓋掉
    section: ({ className = "", ...props }: React.ComponentPropsWithoutRef<"section"> & { "data-footnotes"?: boolean }) =>
      props["data-footnotes"] ? (
        <section
          className={`${className} mt-12 pt-6 border-t border-(--border) [&_li]:text-xs [&_li]:leading-relaxed [&_li]:text-(--muted) [&_p]:text-xs [&_p]:text-(--muted) [&_p]:mb-0 [&_ol]:mb-0 break-inside-avoid`}
          {...props}
        />
      ) : (
        <section className={className} {...props} />
      ),
  };
}
