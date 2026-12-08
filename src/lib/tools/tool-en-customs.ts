// 小工具英文版：回台灣入境免稅額檢查（2026-12-08）。另放一檔，不跟 tool-en-b.ts 的「B 組 9 個」測試互相衝突。
// key 是「中文網址」；desc 寫英文使用者會搜尋的字（duty-free allowance、alcohol、cigarettes、prohibited items、meat），給 JSON-LD 用。
export const TOOL_EN_CUSTOMS: Record<string, { name: string; desc: string }> = {
  "/tools/taiwan-customs": {
    name: "Taiwan Customs Duty-Free Allowance Checker",
    desc: "What you can bring into Taiwan duty-free: 1.5 liters of alcohol (18+), 200 cigarettes (20+) and NT$35,000 of other goods. Enter alcohol, cigarettes, medicine, supplements, tea, food and cash to see the red or green channel; banned items include meat products, fresh fruit and e-cigarettes.",
  },
};
