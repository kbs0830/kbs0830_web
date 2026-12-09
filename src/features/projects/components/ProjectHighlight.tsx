import type { Project } from "@/features/projects/lib/projects";
import type { Locale } from "@/shared/i18n/config";

// 作品的一句話成果（中文＋灰色英文；2026-11-09 axe 抓到 opacity-50 對比不足），作品卡片跟詳細頁共用；字級/間距由 className 決定
// zhOnly：首頁卡片只放中文那行（2026-11-30 美編：首頁作品集桌機 4,904px，中英各寫一次是主因；英文在作品頁看）
// locale="en"（2026-12-01 雙語版）：英文頁只放英文那行，字體跟中文那行一樣（內文字體＋等寬數字），不再當灰色註記
export default function ProjectHighlight({ project, className, zhOnly = false, locale = "zh-Hant" }: { project: Project; className: string; zhOnly?: boolean; locale?: Locale }) {
  if (locale === "en") {
    return (
      <div className={`text-(--accent) font-light pl-3 border-l-2 border-(--accent-lt) ${className}`}>
        <div className="tabular-nums">{project.highlight}</div>
      </div>
    );
  }
  return (
    // 2026-11-26（TODO M8）：中文那行改回內文字體＋等寬數字——整句中文用等寬字體時「5 - 40 秒」被拉得很散；英文那行留等寬當技術註記
    <div className={`text-(--accent) font-light pl-3 border-l-2 border-(--accent-lt) space-y-0.5 ${className}`}>
      <div className="tabular-nums">{project.highlightZh}</div>
      {!zhOnly && <div className="text-(--muted) font-mono">{project.highlight}</div>}
    </div>
  );
}
