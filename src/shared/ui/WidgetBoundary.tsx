"use client";

import { Component, type ReactNode } from "react";
import { useLocale } from "@/shared/client/use-locale";

// 即時小工具的元件層級錯誤邊界（2026-12-06，邊界狀態掃描）：API 回了怪形狀、元件 render 丟例外時，
// 只這一塊換成一行「暫時讀不到」，不讓頁面層級的 error.tsx 把整頁換成維修畫面。只用中性色，不是紅色。

const TEXT = {
  "zh-Hant": "這塊暫時讀不到 · Temporarily unavailable",
  en: "Temporarily unavailable",
  ja: "この部分は一時的に読み込めません",
} as const;

/** 一行提示（加重試）；錯誤邊界、各工具的 500 狀態共用。stale＝畫面上還留著上一次的資料，要標「可能不是最新」 */
export function LiveError({ message, stale, onRetry, className = "" }: { message?: string; stale?: boolean; onRetry?: () => void; className?: string }) {
  const locale = useLocale();
  const retry = locale === "en" ? "Retry" : locale === "ja" ? "再試行" : "重試";
  const staleText = locale === "en" ? "Data may be out of date" : locale === "ja" ? "データは最新でない可能性があります" : "資料可能不是最新的";
  return (
    <p role="status" className={`text-sm text-(--muted) font-light ${className}`}>
      {message ?? TEXT[locale]}
      {stale ? ` · ${staleText}` : ""}
      {onRetry && (
        <button type="button" onClick={onRetry} className="ml-3 min-h-11 sm:min-h-0 px-2 text-(--accent) underline underline-offset-4">
          {retry}
        </button>
      )}
    </p>
  );
}

function Fallback({ onRetry }: { onRetry: () => void }) {
  return <LiveError onRetry={onRetry} />;
}

export default class WidgetBoundary extends Component<{ children: ReactNode; fallback?: ReactNode }, { hasError: boolean }> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: unknown) {
    console.error("widget render failed:", error);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return this.props.fallback ?? <Fallback onRetry={() => this.setState({ hasError: false })} />;
  }
}
