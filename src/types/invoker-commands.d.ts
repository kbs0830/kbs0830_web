// HTML 的 Invoker Commands（<button command="show-modal" commandfor="某個 dialog 的 id">，2026-12-01 新技術第五輪 B1）。
// @types/react 19.3 還沒有這兩個屬性；React DOM 也不認得，小寫屬性名會原樣輸出到 HTML，所以這裡用小寫。
// 支援度（MDN browser-compat-data）：Chrome 135、Firefox 144、Safari／iOS Safari 26.2。不支援的瀏覽器會忽略這兩個屬性，
// 按鈕的 onClick 自己判斷要不要用 JS 打開（QuickJumpButton）。
import "react";

declare module "react" {
  // 型別參數要跟 @types/react 的宣告同名才能合併，用不到也得留著
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface ButtonHTMLAttributes<T> {
    command?: "show-modal" | "close" | "request-close" | "show-popover" | "hide-popover" | "toggle-popover" | `--${string}` | undefined;
    commandfor?: string | undefined;
  }
}
