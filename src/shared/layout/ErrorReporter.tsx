"use client";

import { useEffect } from "react";
import { installErrorReporter } from "@/shared/client/error-report";

// 前端錯誤回報到 Sentry（2026-12-12）：掛在 SiteDocument（中文、英文、日文三個 root layout 共用），一次載入只裝一次監聽。
// 送件網址 SENTRY_ENVELOPE_URL 是 next.config.ts 在 build 時從 .env.local 的 SENTRY_DSN 算的；空字串（沒設 DSN）＝不動作。
// 規則（只在正式網域、去掉網址查詢字串、最多 5 筆…）都在 shared/client/error-report.ts
export default function ErrorReporter() {
  useEffect(() => installErrorReporter(process.env.SENTRY_ENVELOPE_URL ?? "", process.env.BUILD_COMMIT_SHA ?? ""), []);
  return null;
}
