import type { Project } from "@/features/projects/lib/projects";
import type { Locale } from "@/shared/i18n/config";

const statusColor: Record<Project["status"], string> = {
  "完成":     "text-(--accent) border-(--accent-lt) bg-(--accent-lt)",
  "製作中":   "text-amber-600 border-amber-100 bg-amber-50",
  "課程專題": "text-violet-600 border-violet-100 bg-violet-50",
  "學習記錄": "text-(--muted) border-(--border) bg-(--surface)",
};

// 英文頁（2026-12-01 雙語版）的狀態名稱
const statusEn: Record<Project["status"], string> = {
  "完成": "Done",
  "製作中": "In progress",
  "課程專題": "Course project",
  "學習記錄": "Learning log",
};

// 作品狀態小標籤（作品卡片、作品詳細頁）
export default function StatusBadge({ status, locale = "zh-Hant" }: { status: Project["status"]; locale?: Locale }) {
  return (
    <span className={`text-[11px] sm:text-[10px] px-2 py-0.5 border rounded-sm font-light tracking-wide font-mono ${statusColor[status]}`}>
      {locale === "en" ? statusEn[status] : status}
    </span>
  );
}
