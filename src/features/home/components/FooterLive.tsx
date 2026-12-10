"use client";

import Link from "next/link";
import { useJson } from "@/shared/client/hooks";
import { useLocale } from "@/shared/client/use-locale";
import { ui } from "@/shared/i18n/ui";

type Data = { status: { downMinutes: number } | null };

// 首頁頁尾的「● 正常運作」（「今日は珍しい機体」2026-11-29 拿掉）（TODO F11、B16；Q2 起改成瀏覽器載入後才抓，讓首頁維持純靜態）。
// 抓不到或沒資料就什麼都不顯示，頁尾不會跳版（兩個都在 flex-wrap 的最後面）。
export default function FooterLive({ className = "" }: { className?: string }) {
  const data = useJson<Data>("/api/footer-live");
  const t = ui(useLocale());
  if (!data || data === "error") return null;
  const { status } = data;
  const ok = status?.downMinutes === 0;
  return (
    <>
      {status && (
        <Link href="/status" data-track="footer:status" className={`${className} inline-flex items-center gap-1.5 max-sm:min-h-11 max-sm:-my-3 sm:py-1 sm:-my-1 transition-colors hover:text-(--accent) enter-fade`} title={t.statusTitle}>
          <span aria-hidden className={`size-1.5 rounded-full ${ok ? "bg-(--ok)" : "bg-(--warn)"}`} />
          <span className={ok ? "" : "text-(--warn)"}>{ok ? t.statusOk : t.statusDown(status.downMinutes)}</span>
        </Link>
      )}
      {/* 「今日は珍しい機体」那行：2026-11-28 手機拿掉、2026-11-29 桌機也拿掉（使用者）。稀有機在 /radar/zukan 看 */}
    </>
  );
}
