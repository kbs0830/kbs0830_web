"use client";

import { useEffect } from "react";
import MaintenancePage from "@/shared/layout/MaintenancePage";
import { captureError } from "@/shared/client/capture-error";
// 不 import globals.css（2026-12-08）、也不 import ./fonts（2026-12-12）：inlineCss 會把 global-error 用到的 CSS
// 整份再塞進每一頁的 RSC payload（字型那份 9 KB 跟 root layout 重複）。字型變數改由 global-error.css 給，原因與做法見該檔
import "./global-error.css";

// global-error 取代整個 root layout，需要自帶 <html>/<body> 與字型
export default function GlobalError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    console.error(
      `[global-error-boundary] ${new Date().toISOString()} digest=${error.digest ?? "n/a"} path=${window.location.pathname}`,
      error
    );
    // 整個 root layout 被換掉，但 ErrorReporter 裝的監聽還在（不拆），這裡把這個錯送 Sentry（只在正式網域）
    captureError(error);
  }, [error]);

  return (
    <html lang="zh-Hant" className="h-full">
      <body className="min-h-full">
        <MaintenancePage
          onRetry={retry}
          errorMessage={process.env.NODE_ENV === "development" ? error.message : undefined}
        />
      </body>
    </html>
  );
}
