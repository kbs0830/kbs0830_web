"use client";

import type { ReactNode } from "react";

// 文字連結樣子的按鈕（站內互動：點了切換站、跳到別的分頁）。觸控 ≥44px、底線；不是真的換網址所以用 button。
export default function LinkButton({ onClick, children, className = "" }: { onClick: () => void; children: ReactNode; className?: string }) {
  return (
    <button type="button" onClick={onClick} className={`inline-flex min-h-11 items-center text-left underline underline-offset-4 transition-colors hover:text-(--accent) ${className}`}>
      {children}
    </button>
  );
}
