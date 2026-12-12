"use client";

import { useEffect } from "react";
import MaintenancePage from "@/shared/layout/MaintenancePage";
import { captureError } from "@/shared/client/capture-error";
import { fontVariables } from "./fonts";
// 不 import globals.css（2026-12-08）：inlineCss 會把它整份再塞進每一頁的 RSC payload，原因與做法見 global-error.css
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
    <html
      lang="zh-Hant"
      className={`${fontVariables} h-full`}
    >
      <body className="min-h-full">
        <MaintenancePage
          onRetry={retry}
          errorMessage={process.env.NODE_ENV === "development" ? error.message : undefined}
        />
      </body>
    </html>
  );
}
