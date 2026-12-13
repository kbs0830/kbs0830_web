// 「我的顯卡跑得動幾 B 模型？」顯存估算（TODO J10，2026-11-25）。全部是公開的架構數字＋簡單公式，瀏覽器端算。
//   模型權重 ≈ 參數量 × 每個參數的位元數 ÷ 8
//   KV cache ≈ 2（K、V）× 層數 × KV head 數 × head 維度 × context 長度 × 每個值的位元組（FP16＝2）
//   再加執行環境的固定開銷（CUDA context、暫存）約 0.8 GB
// 只是估算：不同推論程式（llama.cpp、vLLM、Ollama）的開銷不一樣，實際以跑起來為準。
//
// 2026-12-13 麻糬審查 C-15：清單換成現在 Ollama／Hugging Face 上常見的模型，每一列都帶出處，頁面標查證日。
// 公式只多一個一般化：混合注意力的模型只有一部分層的 KV 會隨 context 一路長大（全注意力層）、
// 滑動視窗層最多留 window 個 token、線性注意力層是固定大小的狀態（不計）。沒有這些欄位的模型＝每層都是全注意力，跟原本的公式完全一樣。

/** 資料查證日：模型參數量、架構（config.json）、顯卡顯存都是這天對照出處核過的 */
export const DATA_CHECKED = "2026-12-13";

interface ModelPreset {
  id: string;
  name: string;
  paramsB: number; // 參數量（十億），取 Hugging Face 頁面顯示的 safetensors 總參數（含視覺編碼器的模型會略高於純文字）
  layers: number;
  kvHeads: number;
  headDim: number;
  fullLayers?: number; // 每個 token 都留 KV 的全注意力層數；沒寫＝layers
  swa?: { layers: number; window: number }; // 滑動視窗層：KV 最多留 window 個 token
  card: string; // 模型卡（官方 Hugging Face 頁）
  config: string; // config.json 原檔（層數、KV head 數、head 維度從這裡來）
}

const hf = (repo: string) => `https://huggingface.co/${repo}`;
const cfg = (repo: string) => `https://huggingface.co/${repo}/raw/main/config.json`;

// 架構數字取自各模型 Hugging Face 的 config.json。
// 例外：Meta 與 Google 的官方 repo 要登入才讀得到 config.json，這幾列的 config 取自 unsloth 的非受限鏡像（base_model 指回官方 repo）。
// Gemma 3：每 6 層有 1 層全注意力、其餘 5 層是 1024 token 的滑動視窗（config 的 sliding_window、sliding_window_pattern＝6；Gemma 3 技術報告）。
// Qwen3.5／3.6：config 的 layer_types 是 3 層線性注意力（Gated DeltaNet）接 1 層全注意力，只有全注意力層的 KV 隨 context 增長。
export const MODEL_PRESETS: ModelPreset[] = [
  { id: "llama3.1-8b", name: "Llama 3.1 8B", paramsB: 8.0, layers: 32, kvHeads: 8, headDim: 128, card: hf("meta-llama/Llama-3.1-8B-Instruct"), config: cfg("unsloth/Llama-3.1-8B-Instruct") },
  { id: "qwen3-8b", name: "Qwen3 8B", paramsB: 8.2, layers: 36, kvHeads: 8, headDim: 128, card: hf("Qwen/Qwen3-8B"), config: cfg("Qwen/Qwen3-8B") },
  { id: "qwen3.5-9b", name: "Qwen3.5 9B", paramsB: 9.7, layers: 32, kvHeads: 4, headDim: 256, fullLayers: 8, card: hf("Qwen/Qwen3.5-9B"), config: cfg("Qwen/Qwen3.5-9B") },
  { id: "gemma3-12b", name: "Gemma 3 12B", paramsB: 12.2, layers: 48, kvHeads: 8, headDim: 256, fullLayers: 8, swa: { layers: 40, window: 1024 }, card: hf("google/gemma-3-12b-it"), config: cfg("unsloth/gemma-3-12b-it") },
  { id: "qwen3-14b", name: "Qwen3 14B", paramsB: 14.8, layers: 40, kvHeads: 8, headDim: 128, card: hf("Qwen/Qwen3-14B"), config: cfg("Qwen/Qwen3-14B") },
  { id: "gemma3-27b", name: "Gemma 3 27B", paramsB: 27.4, layers: 62, kvHeads: 16, headDim: 128, fullLayers: 10, swa: { layers: 52, window: 1024 }, card: hf("google/gemma-3-27b-it"), config: cfg("unsloth/gemma-3-27b-it") },
  { id: "qwen3.6-27b", name: "Qwen3.6 27B", paramsB: 27.8, layers: 64, kvHeads: 4, headDim: 256, fullLayers: 16, card: hf("Qwen/Qwen3.6-27B"), config: cfg("Qwen/Qwen3.6-27B") },
  { id: "qwen3-32b", name: "Qwen3 32B", paramsB: 32.8, layers: 64, kvHeads: 8, headDim: 128, card: hf("Qwen/Qwen3-32B"), config: cfg("Qwen/Qwen3-32B") },
  { id: "llama3.3-70b", name: "Llama 3.3 70B", paramsB: 70.6, layers: 80, kvHeads: 8, headDim: 128, card: hf("meta-llama/Llama-3.3-70B-Instruct"), config: cfg("unsloth/Llama-3.3-70B-Instruct") },
];

/** 常見顯卡的顯存（GB）。cards 的顯存取自 NVIDIA 各型號官方規格頁（source）；4 GB 找不到官方頁，所以不寫卡名 */
export interface VramTier {
  gb: number;
  cards: string[];
}
const NV = "https://www.nvidia.com/en-us/geforce/graphics-cards";
export const VRAM_TIERS: VramTier[] = [
  { gb: 4, cards: [] },
  { gb: 6, cards: ["RTX 3050 6GB"] },
  { gb: 8, cards: ["RTX 5060", "RTX 5050", "RTX 3060 Ti", "RTX 3070"] },
  { gb: 12, cards: ["RTX 5070", "RTX 3060 12GB"] },
  { gb: 16, cards: ["RTX 5080", "RTX 5070 Ti", "RTX 5060 Ti 16GB"] },
  { gb: 24, cards: ["RTX 4090", "RTX 3090"] },
  { gb: 32, cards: ["RTX 5090"] },
];
/** 顯存出處：NVIDIA 官方規格頁（顯示在中英文兩頁，所以名稱只用英數字；RTX 3070 的 8 GB 見站主實測文） */
export const GPU_SOURCES: { name: string; url: string }[] = [
  { name: "RTX 5090 (32 GB)", url: `${NV}/50-series/rtx-5090/` },
  { name: "RTX 5080 (16 GB)", url: `${NV}/50-series/rtx-5080/` },
  { name: "RTX 5070 Ti (16 GB), RTX 5070 (12 GB)", url: `${NV}/50-series/rtx-5070-family/` },
  { name: "RTX 5060 Ti (16/8 GB), RTX 5060 (8 GB)", url: `${NV}/50-series/rtx-5060-family/` },
  { name: "RTX 5050 (8 GB)", url: `${NV}/50-series/rtx-5050/` },
  { name: "RTX 4090 (24 GB)", url: `${NV}/40-series/rtx-4090/` },
  { name: "RTX 3090 (24 GB)", url: `${NV}/30-series/rtx-3090-3090ti/` },
  { name: "RTX 3060 (12 GB), RTX 3060 Ti (8 GB)", url: `${NV}/30-series/rtx-3060-3060ti/` },
  { name: "RTX 3050 6GB", url: `${NV}/30-series/rtx-3050/` },
];

// GGUF 常見量化的平均位元數（含 scale 等額外資料，不是整數 4／5／8）
export const QUANTS = [
  { id: "q4_k_m", name: "Q4_K_M", bits: 4.85 },
  { id: "q5_k_m", name: "Q5_K_M", bits: 5.69 },
  { id: "q6_k", name: "Q6_K", bits: 6.56 },
  { id: "q8_0", name: "Q8_0", bits: 8.5 },
  { id: "fp16", name: "FP16", bits: 16 },
] as const;

const RUNTIME_OVERHEAD_GB = 0.8;
const GB = 1024 ** 3;

export function estimateVram(model: ModelPreset, quantBits: number, context: number) {
  const weights = (model.paramsB * 1e9 * quantBits) / 8 / GB;
  const fullLayers = model.fullLayers ?? model.layers;
  const cachedTokens = fullLayers * context + (model.swa ? model.swa.layers * Math.min(context, model.swa.window) : 0);
  const kvCache = (2 * model.kvHeads * model.headDim * cachedTokens * 2) / GB;
  const total = weights + kvCache + RUNTIME_OVERHEAD_GB;
  return { weights, kvCache, overhead: RUNTIME_OVERHEAD_GB, total };
}

/** 夠不夠：留 10% 餘裕才算「夠」，超過顯存但在 1.5 倍內算「要部分放到記憶體（會慢很多）」 */
export function fitVerdict(totalGb: number, vramGb: number): "fits" | "tight" | "offload" | "no" {
  if (totalGb <= vramGb * 0.9) return "fits";
  if (totalGb <= vramGb) return "tight";
  if (totalGb <= vramGb * 1.5) return "offload";
  return "no";
}
