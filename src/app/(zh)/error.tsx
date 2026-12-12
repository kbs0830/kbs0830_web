"use client";

import { useEffect } from "react";
import MaintenancePage from "@/shared/layout/MaintenancePage";
import { captureError } from "@/shared/client/capture-error";

// Next 16.3 起用 retry（重新向伺服器要資料再 render）取代 reset（只重 render，暫時性的伺服器錯誤按了也救不回來）
export default function Error({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    console.error(
      `[error-boundary] ${new Date().toISOString()} digest=${error.digest ?? "n/a"} path=${window.location.pathname}`,
      error
    );
    // React 接住的 render 錯誤不會到 window 的 error 事件，這裡自己送 Sentry（只在正式網域）
    captureError(error);
  }, [error]);

  return (
    <MaintenancePage
      onRetry={retry}
      errorMessage={process.env.NODE_ENV === "development" ? error.message : undefined}
    />
  );
}
