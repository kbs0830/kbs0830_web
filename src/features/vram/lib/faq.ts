import { mergeFaq, type FaqItem } from "@/shared/registry/faq-sources";
import { POWER_COST_FAQ } from "@/features/vram/lib/faq-power";

// 2026-12-10 /tools/power-cost 併進這頁（#power 分頁）：兩份問答交錯併成一份（頁面只顯示前 3 題），只輸出一個 FAQPage
const VRAM_ONLY_FAQ: FaqItem[] = [
  {
    q: "跑一個 7B 的 LLM 要多少 VRAM？",
    a: "權重 = 參數量 × 量化平均位元數 ÷ 8，7B 以 4-bit 估約 3.5 GB；再加 KV cache（隨 context 長度增加）和約 0.8 GB 的執行環境開銷。選顯存、量化、context，工具直接算出總量。",
  },
  {
    q: "KV cache 佔多少顯存？",
    a: "KV cache = 2 × 層數 × KV head 數 × head 維度 × context 長度 × 2 bytes（FP16），context 越長越大。",
  },
  {
    q: "工具用的模型架構數字從哪來？",
    a: "取自各模型在 Hugging Face 的 config.json（層數、KV head 數、head 維度），參數量取自模型頁；頁面第一屏標了資料查證日，每個模型的模型卡與 config.json 連結在頁尾「出處與說明」。",
  },
  {
    q: "這是估算還是實測？",
    a: "是用公式估算，不是實測；實際用量以你跑的程式為準。",
  },
];

export const VRAM_FAQ: FaqItem[] = mergeFaq(VRAM_ONLY_FAQ, POWER_COST_FAQ);
