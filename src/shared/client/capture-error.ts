// error.tsx／global-error.tsx 把 React 接住的 render 錯誤交給 Sentry 回報器（shared/client/error-report.ts）。
// 用 window 事件傳、不直接 import 回報器：error.tsx 在另一個 chunk，直接 import 的話 Turbopack 會把整支回報器
// 再複製一份進那個 chunk，首頁兩個 chunk 都會載入，JS 多一倍（2026-12-12 實測首頁 JS gzip +3,415 B；拆開後 +1,797 B，文章 sentry-without-sdk）
export const CAPTURE_EVENT = "kbs-capture-error";

export function captureError(error: Error & { digest?: string }) {
  dispatchEvent(new CustomEvent(CAPTURE_EVENT, { detail: error }));
}
