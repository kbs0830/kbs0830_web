import Ps1EncodingCheck from "@/features/csp/components/Ps1EncodingCheck";
import Phrase from "@/shared/ui/Phrase";
import PageShell from "@/shared/layout/PageShell";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import type { Locale } from "@/shared/i18n/config";
import { toolPath, toolUiEn } from "@/shared/registry/tool-en";

// 中英文頁共用的畫面（2026-12-02 英文版）
export default function Ps1EncodingView({ locale = "zh-Hant", embedded = false }: { locale?: Locale; embedded?: boolean }) {
  const en = locale === "en";
  if (embedded) {
    return (
      <>
        <p className="mb-8 text-sm font-light text-(--muted) leading-relaxed">{en ? "Does a .ps1 with non-English text come out garbled, or fail with a baffling \"string is missing the terminator\" error under Windows PowerShell 5.1? Drop it in to see whether it's missing a BOM." : "有中文的 .ps1 用 Windows PowerShell 5.1 跑，出現亂碼或莫名其妙的「字串沒有結束字元」？拖進來看是不是少了 BOM。"}</p>
      <Ps1EncodingCheck locale={locale} />
      <div className="mt-16 pt-6 border-t border-(--border) text-xs text-(--muted) font-light leading-relaxed space-y-2">
        {en ? (
          <>
            <p>
              When the Windows built-in PowerShell 5.1 (powershell.exe) reads a file without a BOM, it doesn&apos;t guess UTF-8; it uses the system code page, which is Big5 on Traditional Chinese Windows and Shift-JIS on Japanese Windows.
              A UTF-8 CJK character is 3 bytes, and read as a legacy code page the bytes are split in the wrong places and swallow the quotes, giving errors like &quot;the string is missing the terminator&quot; that have nothing to do with your logic, and that land somewhere different each time.
            </p>
            <p>
              The fix is to save as &quot;UTF-8 with BOM&quot;: 3 extra bytes (EF BB BF) at the start, which tell PowerShell 5.1 the file is UTF-8. PowerShell 7 (pwsh) defaults to UTF-8 and doesn&apos;t have the problem,
              but plenty of scheduled tasks and older servers still run 5.1. This site&apos;s own monitoring scripts hit it once.
            </p>
            <p>Adding a BOM doesn&apos;t change a single character, only prepends 3 bytes. Files are read in your browser and never uploaded.</p>
          </>
        ) : (
          <>
            <p>
              Windows 內建的 PowerShell 5.1（powershell.exe）讀沒有 BOM 的檔案時，不會猜 UTF-8，而是用系統語系——繁體中文 Windows 就是 Big5。
              UTF-8 的中文一個字 3 個 byte，被當成 Big5 讀會拆錯位，引號跟著被吃掉，於是出現「字串沒有結束字元」這種跟程式邏輯無關的錯誤，而且每次錯的地方還不一樣。
            </p>
            <p>
              修法是存成「UTF-8 with BOM」：檔案最前面多 3 個 byte（EF BB BF），PowerShell 5.1 看到就知道是 UTF-8。PowerShell 7（pwsh）預設就是 UTF-8，沒有這個問題，
              但很多排程工作、舊伺服器還是用 5.1 跑。這個網站自己的監控腳本就踩過一次。
            </p>
            <p>補 BOM 不會改動任何一個字，只是在最前面加 3 個 byte。檔案只在你的瀏覽器裡讀，不會上傳。</p>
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
      eyebrow="Tools · PS1 Encoding"
      title={en ? "PowerShell Encoding Check" : <Phrase>PowerShell 中文亂碼檢查</Phrase>}
      intro={en ? "Does a .ps1 with non-English text come out garbled, or fail with a baffling \"string is missing the terminator\" error under Windows PowerShell 5.1? Drop it in to see whether it's missing a BOM." : "有中文的 .ps1 用 Windows PowerShell 5.1 跑，出現亂碼或莫名其妙的「字串沒有結束字元」？拖進來看是不是少了 BOM。"}
    >
      <ToolJsonLd href="/tools/ps1-encoding" locale={locale} />
      <Ps1EncodingCheck locale={locale} />
      <ToolFaq href="/tools/ps1-encoding" locale={locale} />
      <ToolNote href="/tools/ps1-encoding" locale={locale}>
        {en ? (
          <>
            <p>
              When the Windows built-in PowerShell 5.1 (powershell.exe) reads a file without a BOM, it doesn&apos;t guess UTF-8; it uses the system code page, which is Big5 on Traditional Chinese Windows and Shift-JIS on Japanese Windows.
              A UTF-8 CJK character is 3 bytes, and read as a legacy code page the bytes are split in the wrong places and swallow the quotes, giving errors like &quot;the string is missing the terminator&quot; that have nothing to do with your logic, and that land somewhere different each time.
            </p>
            <p>
              The fix is to save as &quot;UTF-8 with BOM&quot;: 3 extra bytes (EF BB BF) at the start, which tell PowerShell 5.1 the file is UTF-8. PowerShell 7 (pwsh) defaults to UTF-8 and doesn&apos;t have the problem,
              but plenty of scheduled tasks and older servers still run 5.1. This site&apos;s own monitoring scripts hit it once.
            </p>
            <p>Adding a BOM doesn&apos;t change a single character, only prepends 3 bytes. Files are read in your browser and never uploaded.</p>
          </>
        ) : (
          <>
            <p>
              Windows 內建的 PowerShell 5.1（powershell.exe）讀沒有 BOM 的檔案時，不會猜 UTF-8，而是用系統語系——繁體中文 Windows 就是 Big5。
              UTF-8 的中文一個字 3 個 byte，被當成 Big5 讀會拆錯位，引號跟著被吃掉，於是出現「字串沒有結束字元」這種跟程式邏輯無關的錯誤，而且每次錯的地方還不一樣。
            </p>
            <p>
              修法是存成「UTF-8 with BOM」：檔案最前面多 3 個 byte（EF BB BF），PowerShell 5.1 看到就知道是 UTF-8。PowerShell 7（pwsh）預設就是 UTF-8，沒有這個問題，
              但很多排程工作、舊伺服器還是用 5.1 跑。這個網站自己的監控腳本就踩過一次。
            </p>
            <p>補 BOM 不會改動任何一個字，只是在最前面加 3 個 byte。檔案只在你的瀏覽器裡讀，不會上傳。</p>
          </>
        )}
      </ToolNote>
    </PageShell>
  );
}
