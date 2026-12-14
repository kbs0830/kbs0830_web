import { Suspense } from "react";
import Link from "next/link";
import VramCalc from "@/features/vram/components/VramCalc";
import PowerCost from "@/features/vram/components/PowerCost";
import PageShell from "@/shared/layout/PageShell";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import Tabs from "@/shared/ui/Tabs";
import type { Locale } from "@/shared/i18n/config";
import { DATA_CHECKED, GPU_SOURCES, MODEL_PRESETS, estimateVram } from "@/features/vram/lib/vram";
import { toolPath, toolUiEn } from "@/shared/registry/tool-en";

// 出處清單（收在 ToolNote 裡）：每個模型一行，帶模型卡與 config.json；再列顯卡顯存的 NVIDIA 官方頁，最後是站主實測
function SourceList({ en = false }: { en?: boolean }) {
  const link = "text-(--accent) underline underline-offset-4";
  const est = (id: string) => estimateVram(MODEL_PRESETS.find((m) => m.id === id)!, 4.85, 6144).total.toFixed(1);
  return (
    <>
      <p>{en ? `Model sources (checked ${DATA_CHECKED}; parameters are the total shown on the Hugging Face page, so models with a vision encoder read slightly high):` : `模型出處（查證日 ${DATA_CHECKED}；參數量取 Hugging Face 頁面顯示的總數，含視覺編碼器的模型會略高）：`}</p>
      <ul className="space-y-1">
        {MODEL_PRESETS.map((m) => (
          <li key={m.id}>
            {m.name}: {m.paramsB} B, {m.layers} {en ? "layers" : "層"}, {m.kvHeads} KV {en ? "heads" : "head"}, {en ? "head dim" : "head 維度"} {m.headDim}
            {" · "}
            <a href={m.card} target="_blank" rel="noopener noreferrer" className={link}>
              {en ? "model card" : "模型卡"}
            </a>
            {" · "}
            <a href={m.config} target="_blank" rel="noopener noreferrer" className={link}>
              config.json
            </a>
          </li>
        ))}
      </ul>
      <p>{en ? "Meta and Google's official repos need a login to read config.json, so the Llama and Gemma 3 rows take config.json from the ungated unsloth mirror (its base_model points back to the official repo). GPU memory (NVIDIA product pages):" : "Meta、Google 的官方 repo 要登入才讀得到 config.json，所以 Llama、Gemma 3 這幾列的 config.json 取自 unsloth 的非受限鏡像（base_model 指回官方 repo）。顯卡顯存（NVIDIA 官網規格頁）："}</p>
      <ul className="space-y-1">
        {GPU_SOURCES.map((g) => (
          <li key={g.url}>
            <a href={g.url} target="_blank" rel="noopener noreferrer" className={link}>
              {g.name}
            </a>
          </li>
        ))}
      </ul>
      <p>
        {en
          ? `Measured on this site's RTX 3070 8 GB (Ollama, context 6,144; ollama ps size): Llama 3.1 8B 5.6 GB, Gemma 3 12B 8.9 GB with only 59% on the GPU (about 7–8 tokens/s). Same settings in this calculator (Q4_K_M): Llama 3.1 8B ${est("llama3.1-8b")} GB, Gemma 3 12B ${est("gemma3-12b")} GB. The estimate is on the cautious side. Details: `
          : `站主 RTX 3070 8 GB 實測（Ollama、context 6144、ollama ps 的大小）：Llama 3.1 8B 5.6 GB、Gemma 3 12B 8.9 GB 且只有 59% 在 GPU 上（約 7～8 tokens/s）。同條件在這個計算器（Q4_K_M）：Llama 3.1 8B ${est("llama3.1-8b")} GB、Gemma 3 12B ${est("gemma3-12b")} GB，估算偏保守。細節在`}
        <Link href="/blog/rtx-3070-local-llm-benchmark" className={link}>
          {en ? "the benchmark post (Chinese)" : "實測文"}
        </Link>
        {en ? "." : "。"}
      </p>
    </>
  );
}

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
                <p className="text-[11px] text-(--muted) font-mono tracking-wide leading-relaxed" data-testid="vram-checked">
                  {en
                    ? `Data checked ${DATA_CHECKED} · models: Hugging Face, GPU memory: NVIDIA (sources at the bottom)`
                    : `資料查證日 ${DATA_CHECKED} · 模型取自 Hugging Face、顯存取自 NVIDIA（出處在頁底）`}
                </p>
                <Suspense fallback={<div className="min-h-[760px]" />}>
                  <VramCalc locale={locale} />
                </Suspense>
                <ToolNote locale={locale}>
                  {en ? (
                    <>
                      <p>Weights = parameters × average bits per weight of the quantization ÷ 8; KV cache = 2 × layers × KV heads × head dimension × context × 2 bytes (FP16); plus about 0.8 GB of runtime overhead. Architecture numbers (layers, KV heads, head dimension) come from each model&apos;s config.json on Hugging Face, checked {DATA_CHECKED}.</p>
                      <p>Models with hybrid attention only keep a growing KV cache on some layers: Gemma 3 has 1 full-attention layer in every 6, the rest use a 1,024-token sliding window; Qwen3.5 and Qwen3.6 have 1 full-attention layer in every 4, the rest are linear-attention layers whose fixed-size state is not counted here. Gemma 4 and gpt-oss are not listed because their attention layout is not covered by this formula.</p>
                      <p>Cross-check against the default Ollama tags (Q4-class file sizes): the weights estimate here is 0–10% lower than the file (for example Llama 3.1 8B 4.9 GB, Qwen3 8B 5.2 GB, Qwen3 14B 9.3 GB, Qwen3 32B 20 GB, Gemma 3 12B 8.2 GB, Gemma 3 27B 17 GB, Llama 3.3 70B 43 GB), so keep some headroom.</p>
                      <SourceList en />
                      <p>These are estimates: llama.cpp, Ollama and vLLM each have different overhead, and the KV cache can be quantized too. This site&apos;s desktop runs an RTX 3070 (8 GB); the real numbers are in <Link href="/blog/rtx-3070-local-llm-benchmark" className="text-(--accent) underline underline-offset-4">this benchmark post</Link> (in Chinese): speed, VRAM and power draw for 8 models.</p>
                    </>
                  ) : (
                    <>
                      <p>權重＝參數量 × 量化的平均位元數 ÷ 8；KV cache＝2 × 層數 × KV head 數 × head 維度 × context × 2 bytes（FP16）；再加約 0.8 GB 執行環境開銷。架構數字（層數、KV head 數、head 維度）取自各模型在 Hugging Face 的 config.json，{DATA_CHECKED} 對照過。</p>
                      <p>混合注意力的模型只有一部分層的 KV cache 會一路長大：Gemma 3 每 6 層有 1 層全注意力，其餘用 1024 token 的滑動視窗；Qwen3.5、Qwen3.6 每 4 層有 1 層全注意力，其餘是線性注意力（固定大小的狀態，這裡不計）。Gemma 4、gpt-oss 的注意力配置不在這條公式涵蓋的範圍，所以沒列。</p>
                      <p>對照 Ollama 預設標籤（Q4 級）的檔案大小：這裡估的權重比檔案小 0～10%（例：Llama 3.1 8B 4.9 GB、Qwen3 8B 5.2 GB、Qwen3 14B 9.3 GB、Qwen3 32B 20 GB、Gemma 3 12B 8.2 GB、Gemma 3 27B 17 GB、Llama 3.3 70B 43 GB），規劃時要留餘裕。</p>
                      <SourceList />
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
