import { createHash } from "node:crypto";
import { mermaidConfig } from "./mermaid-config.ts";

// 預先畫好的架構圖 SVG 檔名：圖的原始碼＋主題設定的雜湊。任何一邊改了 key 就變，
// 舊的 SVG 不會被誤用（ArchitectureDiagram 找不到檔案就退回瀏覽器端即時渲染）。
// 只給 server 端跟 scripts/render-diagrams.mjs 用（node:crypto 不能進 client bundle）。
// 量字的方法改了（render-diagrams.mjs 的字型、lang）就加 1：key 全部變掉，部署時整批重畫。
// 2（2026-12-08）：照網站的字型順序量（Geist Mono 只用 latin 子集＋next/font 的 Geist Mono Fallback）、中文圖設 lang="zh-Hant"。
// 之前沒設 lang，Chromium 挑的中文字一個 13px，網站上（lang="zh-Hant"）是 14px，框小了 7%、標籤被切
const MEASURE_VERSION = 2;

export function diagramKey(chart: string) {
  return createHash("sha256")
    .update(chart)
    .update(`measure:${MEASURE_VERSION}`)
    .update(JSON.stringify([mermaidConfig(false), mermaidConfig(true)]))
    .digest("hex")
    .slice(0, 16);
}
