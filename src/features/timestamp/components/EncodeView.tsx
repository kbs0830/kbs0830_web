import { Suspense } from "react";
import EncodeTool from "@/features/timestamp/components/EncodeTool";
import PageShell from "@/shared/layout/PageShell";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import type { Locale } from "@/shared/i18n/config";
import { toolPath, toolUiEn } from "@/shared/registry/tool-en";

// 中英文頁共用的畫面（2026-12-02 英文版）
export default function EncodeView({ locale = "zh-Hant", embedded = false }: { locale?: Locale; embedded?: boolean }) {
  const en = locale === "en";
  if (embedded) {
    return (
      <>
        <p className="mb-8 text-sm font-light text-(--muted) leading-relaxed">{en ? "Encode and decode, see what's inside a JWT and whether it has expired. Whatever you paste is processed only in your browser." : "編碼解碼、看 JWT 裡面寫什麼、過期了沒。貼上的東西只在你的瀏覽器裡處理。"}</p>
      {/* fallback＝載入後還沒輸入時的高度（2026-12-01 實測）：400px 以下「URL-safe」那行會折成兩行 289px，以上 253px */}
      <Suspense fallback={<div className="min-h-[289px] min-[400px]:min-h-[253px]" />}>
        <EncodeTool locale={locale} />
      </Suspense>
      <div className="mt-16 pt-6 border-t border-(--border) text-xs text-(--muted) font-light leading-relaxed space-y-2">
        {en ? (
          <>
            <p>Base64 is always treated as UTF-8 text, so non-ASCII characters don&apos;t turn into garbage; if the decoded bytes aren&apos;t valid UTF-8 (an image&apos;s Base64, for example) it says so instead of printing gibberish. URL decoding treats + as a space (the form-submission format).</p>
            <p>
              For JWTs this only &quot;opens them up&quot;: the header and payload are just Base64 that anyone can read, so never put secrets in them. <strong className="font-normal">The signature is not verified</strong>, so seeing &quot;not expired&quot; doesn&apos;t mean the token is genuine or untampered. Everything runs locally in your browser and nothing is sent, but it is still safer to rotate production tokens after use.
            </p>
          </>
        ) : (
          <>
            <p>Base64 一律當 UTF-8 文字處理，中文不會變亂碼；解出來不是有效 UTF-8（例如圖片的 Base64）會直接告訴你，不會顯示一堆亂碼。URL 解碼會把 + 當成空白（表單送出的格式）。</p>
            <p>
              JWT 這裡只做「解開來看」：header 跟 payload 只是 Base64，任何人都讀得到，所以不要把秘密放在裡面。<strong className="font-normal">不會驗證簽章</strong>，所以看到「還沒過期」不代表這個 token 是真的、沒被改過。全部在瀏覽器本機運算，不會送出；但正式環境的 token 還是用完就換比較保險。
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
      eyebrow="Tools · Encode"
      title={en ? "Base64, URL & JWT" : <>Base64・URL・JWT</>}
      intro={en ? "Encode and decode, see what's inside a JWT and whether it has expired. Whatever you paste is processed only in your browser." : "編碼解碼、看 JWT 裡面寫什麼、過期了沒。貼上的東西只在你的瀏覽器裡處理。"}
    >
      <ToolJsonLd href="/tools/encode" locale={locale} />
      {/* fallback＝載入後還沒輸入時的高度（2026-12-01 實測）：400px 以下「URL-safe」那行會折成兩行 289px，以上 253px */}
      <Suspense fallback={<div className="min-h-[289px] min-[400px]:min-h-[253px]" />}>
        <EncodeTool locale={locale} />
      </Suspense>
      <ToolFaq href="/tools/encode" locale={locale} />
      <ToolNote locale={locale}>
        {en ? (
          <>
            <p>Base64 is always treated as UTF-8 text, so non-ASCII characters don&apos;t turn into garbage; if the decoded bytes aren&apos;t valid UTF-8 (an image&apos;s Base64, for example) it says so instead of printing gibberish. URL decoding treats + as a space (the form-submission format).</p>
            <p>
              For JWTs this only &quot;opens them up&quot;: the header and payload are just Base64 that anyone can read, so never put secrets in them. <strong className="font-normal">The signature is not verified</strong>, so seeing &quot;not expired&quot; doesn&apos;t mean the token is genuine or untampered. Everything runs locally in your browser and nothing is sent, but it is still safer to rotate production tokens after use.
            </p>
          </>
        ) : (
          <>
            <p>Base64 一律當 UTF-8 文字處理，中文不會變亂碼；解出來不是有效 UTF-8（例如圖片的 Base64）會直接告訴你，不會顯示一堆亂碼。URL 解碼會把 + 當成空白（表單送出的格式）。</p>
            <p>
              JWT 這裡只做「解開來看」：header 跟 payload 只是 Base64，任何人都讀得到，所以不要把秘密放在裡面。<strong className="font-normal">不會驗證簽章</strong>，所以看到「還沒過期」不代表這個 token 是真的、沒被改過。全部在瀏覽器本機運算，不會送出；但正式環境的 token 還是用完就換比較保險。
            </p>
          </>
        )}
      </ToolNote>
    </PageShell>
  );
}
