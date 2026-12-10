import type { Metadata } from "next";
import { withShare } from "@/shared/site/share-meta";
import VramView from "@/features/vram/components/VramView";
import { OWNER_NAME } from "@/shared/site/site";

export const metadata: Metadata = withShare({
  title: `Which LLMs Can My GPU Run? VRAM Calculator for Ollama, Qwen and Llama (Q4, Q8, FP16) · VRAM — ${OWNER_NAME}`,
  description:
    'Local LLM VRAM calculator: pick your GPU memory (8GB, 12GB, 24GB), quantization and context length to estimate the VRAM Ollama needs for Qwen and Llama 7B to 70B: model weights plus KV cache, at a glance. A second tab works out what a computer running 24/7 costs in electricity and whether that beats a VPS.',
  alternates: { canonical: "/en/tools/vram" },
});

export default function Page() {
  return <VramView locale="en" />;
}
