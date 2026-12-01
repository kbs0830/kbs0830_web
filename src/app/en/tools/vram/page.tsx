import type { Metadata } from "next";
import { withShare } from "@/lib/site/share-meta";
import VramView from "@/components/tools/pages/VramView";
import { OWNER_NAME } from "@/lib/site/site";

export const metadata: Metadata = withShare({
  title: `Which LLMs Can My GPU Run? VRAM Calculator for Ollama, Qwen and Llama (Q4, Q8, FP16) · VRAM — ${OWNER_NAME}`,
  description:
    'Local LLM VRAM calculator: pick your GPU memory (8GB, 12GB, 24GB), quantization and context length to estimate the VRAM Ollama needs for Qwen and Llama 7B to 70B: model weights plus KV cache, at a glance.',
  alternates: { canonical: "/en/tools/vram" },
});

export default function Page() {
  return <VramView locale="en" />;
}
