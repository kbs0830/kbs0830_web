import type { MermaidConfig } from "mermaid";

// 架構圖的 mermaid 設定。scripts/render-diagrams.mjs（部署前預先畫成 SVG）跟
// MermaidDiagram（還沒預先畫好時的瀏覽器端備援）共用，兩邊畫出來才會一樣。
// 改這裡會讓 diagramKey 變掉，部署時自動重畫全部架構圖。
export function mermaidConfig(dark: boolean): MermaidConfig {
  return {
    startOnLoad: false,
    theme: dark ? "dark" : "neutral",
    themeVariables: {
      primaryColor: dark ? "#1a2a3a" : "#e8f0f8",
      primaryBorderColor: dark ? "#6295cc" : "#2d5a8e",
      primaryTextColor: dark ? "#e8e6e1" : "#1a1a1a",
      lineColor: dark ? "#6295cc" : "#2d5a8e",
      // 深色的線上標籤：mermaid dark 預設底色 #585858 配 #ccc 字只有 4.43:1，axe 判對比不足（要 4.5）。
      // 底色壓深到接近頁面底色（2026-11-09）；淺色的預設值本來就過
      ...(dark ? { edgeLabelBackground: "#262624" } : {}),
      // 執行時解析成 next/font 載入的 Geist Mono（預先渲染時腳本也用同一套字量文字寬度）
      fontFamily: "var(--font-mono), monospace",
      fontSize: "13px",
    },
    securityLevel: "strict",
    // 節點文字超過多寬就自動折行。Mermaid 12 預設降到 120px（約 15 個英數字／8 個漢字），中文會斷在詞中間（「維／修模式」）；
    // 圖的原始碼都自己用 <br/> 分行、每行抓 ≤ 10 個漢字／約 22 個英數字，照舊版的 200px 設計（2026-12-08 實測 12.4：init 指令、頂層 wrappingWidth 都沒用，只有 flowchart.wrappingWidth 有效）
    flowchart: { wrappingWidth: 200 },
  };
}
