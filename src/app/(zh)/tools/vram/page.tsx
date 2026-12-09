import type { Metadata } from "next";
import { withShare } from "@/shared/site/share-meta";
import VramView from "@/features/vram/components/VramView";
import { OWNER_NAME } from "@/shared/site/site";

// 2026-11-25（TODO J10）：計算全部在瀏覽器，邏輯在 features/vram/lib/
export const metadata: Metadata = withShare({
  title: `顯卡跑得動幾 B 模型？VRAM 計算器：Ollama、Qwen、Llama 顯存需求（Q4、Q8、FP16） · VRAM — ${OWNER_NAME}`,
  description: "本機 LLM 顯存計算器：選顯卡顯存（8GB、12GB、24GB）、量化跟 context 長度，估算 Ollama 跑 Qwen、Llama 7B～70B 需要多少 VRAM：模型權重＋KV cache，跑不跑得動一眼看完。",
  alternates: { canonical: "/tools/vram" },
});

export default function Page() {
  return <VramView />;
}
