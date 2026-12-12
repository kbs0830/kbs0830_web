"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";

// 滑雪場天氣讀不到時的「重試」：重新跑伺服器元件（router.refresh）。伺服器端失敗後 5 分鐘內不會再問外部來源，所以按了可能還是同一份結果。
export default function SkiRetryButton({ label, busyLabel }: { label: string; busyLabel: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      onClick={() => start(() => router.refresh())}
      disabled={pending}
      className="inline-flex min-h-11 items-center rounded-sm border border-(--border) px-4 text-sm font-light text-(--text) transition-colors hover:border-(--accent) hover:text-(--accent) disabled:opacity-60"
    >
      {pending ? busyLabel : label}
    </button>
  );
}
