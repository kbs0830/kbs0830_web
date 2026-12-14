import { permanentRedirect } from "next/navigation";

// 訪客參觀 · 寄信（TODO G4）→ 2026-12-14 跟真的後台一樣併進報表頁的「寄信」段，舊網址轉過去
export default function Page() {
  return permanentRedirect("/demo/admin/reports#rep-mail");
}
