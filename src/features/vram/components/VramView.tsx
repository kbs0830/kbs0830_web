import Link from "next/link";
import VramCalc from "@/features/vram/components/VramCalc";
import PageShell from "@/shared/layout/PageShell";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import type { Locale } from "@/shared/i18n/config";
import { toolPath, toolUiEn } from "@/shared/registry/tool-en";

// 中英文頁共用的畫面（2026-12-02 英文版）
export default function VramView({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  return (
    <PageShell
      narrow
      locale={locale}
      backHref={toolPath(locale, "/tools")}
      backLabel={en ? toolUiEn.backToTools : "返回小工具"}
      eyebrow="Tools · VRAM"
      title={en ? "How Many Billion Parameters Can My GPU Run?" : <>我的顯卡跑得動幾 B 模型？</>}
      intro={en ? "Pick your VRAM, quantization and context length to estimate how much memory common local models need." : "選顯存、量化跟 context 長度，估算常見本機模型需要多少顯存。"}
    >
      <ToolJsonLd href="/tools/vram" locale={locale} />
      <VramCalc locale={locale} />
      <ToolFaq href="/tools/vram" locale={locale} />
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
    </PageShell>
  );
}
