import Link from "next/link";
import VramCalc from "@/features/vram/components/VramCalc";
import PowerCost from "@/features/vram/components/PowerCost";
import PageShell from "@/shared/layout/PageShell";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import Tabs from "@/shared/ui/Tabs";
import type { Locale } from "@/shared/i18n/config";
import { toolPath, toolUiEn } from "@/shared/registry/tool-en";

// 中英文頁共用的畫面（2026-12-02 英文版）。
// 2026-12-10 小工具整理（站長：「幫我整理 tools，能合併就合併」）：/tools/power-cost（架站電費）併進來當 #power 分頁——
// 同一個人（在家跑本機 LLM、自架網站）算完顯存會接著問「這張卡開一年多少電費」；舊網址在 next.config.ts 轉過來，兩份問答併成一份。
// 分頁 key＝舊網址最後一段（power）。兩個分頁各帶自己的出處說明，常見問答在分頁外面（只輸出一個 FAQPage）
export default function VramView({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  return (
    <PageShell
      narrow
      locale={locale}
      backHref={toolPath(locale, "/tools")}
      backLabel={en ? toolUiEn.backToTools : "返回小工具"}
      eyebrow="Tools · VRAM & Power"
      title={en ? "Local AI & Home-Server Math" : <>本機 AI・架站算數</>}
      intro={
        en
          ? "Two calculators for running things at home: how many billion parameters your GPU's VRAM can hold, and what keeping a computer on all year costs in electricity."
          : "在家跑本機模型、自己架站會算的兩件事：顯卡顯存跑得動幾 B 模型，以及電腦 24 小時開機一年多少電費。"
      }
    >
      <ToolJsonLd href="/tools/vram" locale={locale} />
      <Tabs
        syncHash
        label={en ? "VRAM and power cost" : "顯存與電費"}
        items={[
          {
            key: "vram",
            label: en ? "VRAM" : "顯存估算",
            labelEn: "VRAM",
            panel: (
              <div className="space-y-8">
                <VramCalc locale={locale} />
                <ToolNote locale={locale}>
                  {en ? (
                    <>
                      <p>Weights = parameters × average bits per weight of the quantization ÷ 8; KV cache = 2 × layers × KV heads × head dimension × context × 2 bytes (FP16); plus about 0.8 GB of runtime overhead. Architecture numbers come from each model&apos;s public config.json.</p>
                      <p>These are estimates: llama.cpp, Ollama and vLLM each have different overhead, and the KV cache can be quantized too. This site&apos;s desktop runs an RTX 3070 (8 GB); the real numbers are in <Link href="/blog/rtx-3070-local-llm-benchmark" className="text-(--accent) underline underline-offset-4">this benchmark post</Link> (in Chinese): speed, VRAM and power draw for 8 models.</p>
                    </>
                  ) : (
                    <>
                      <p>權重＝參數量 × 量化的平均位元數 ÷ 8；KV cache＝2 × 層數 × KV head 數 × head 維度 × context × 2 bytes（FP16）；再加約 0.8 GB 執行環境開銷。架構數字取自各模型公開的 config.json。</p>
                      <p>只是估算：llama.cpp、Ollama、vLLM 的開銷不一樣，KV cache 也可以量化。這個站的桌機是 RTX 3070（8 GB），實際跑起來的數字在<Link href="/blog/rtx-3070-local-llm-benchmark" className="text-(--accent) underline underline-offset-4">這篇實測</Link>：8 個模型的速度、顯存跟功耗。</p>
                    </>
                  )}
                </ToolNote>
              </div>
            ),
          },
          {
            key: "power",
            label: en ? "Power cost" : "架站電費",
            labelEn: "Power cost",
            panel: (
              <div className="space-y-8">
                <PowerCost locale={locale} />
                <ToolNote locale={locale}>
                  {en ? (
                    <>
                      <p>
                        Taipower (Taiwan&rsquo;s utility) uses tiered pricing that differs between summer and non-summer months, so you enter the price yourself: the total on your latest bill divided by the kilowatt-hours used is the most accurate figure. Measure power draw with a plug-in power meter; idle and full load are very different. Prices here are in New Taiwan dollars (NT$).
                      </p>
                      <p>This website runs on a desktop at home (through a Cloudflare Tunnel). The costs beyond electricity: you handle power cuts, internet outages and hardware failures yourself.</p>
                    </>
                  ) : (
                    <>
                      <p>台電是累進電價、夏月跟非夏月不同，所以電價讓你自己填：拿最近一期帳單的「總金額 ÷ 用電度數」最準。耗電建議用插座電表實際量，閒置跟滿載差很多。</p>
                      <p>這個網站就是架在家裡的桌機上（Cloudflare Tunnel），電費以外的成本：要自己顧停電、斷網、硬體壞掉。</p>
                    </>
                  )}
                </ToolNote>
              </div>
            ),
          },
        ]}
      />
      <ToolFaq href="/tools/vram" locale={locale} />
    </PageShell>
  );
}
