import { Suspense } from "react";
import PageShell from "@/shared/layout/PageShell";
import Phrase from "@/shared/ui/Phrase";
import TaskXmlExplainer from "@/features/csp/components/TaskXmlExplainer";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import type { Locale } from "@/shared/i18n/config";
import { toolPath, toolUiEn } from "@/shared/registry/tool-en";

// 中英文頁共用的畫面（2026-12-02）
const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";
const SRC = "https://learn.microsoft.com/en-us/windows/win32/taskschd/task-scheduler-schema";

export default function TaskXmlView({ locale = "zh-Hant", embedded = false }: { locale?: Locale; embedded?: boolean }) {
  const en = locale === "en";
  if (embedded) {
    return (
      <>
        <p className="mb-8 text-sm font-light text-(--muted) leading-relaxed">{en ? "Paste the XML exported from Windows Task Scheduler to see when the task runs, what it runs and as whom, with the settings that usually bite flagged." : "貼上工作排程器匯出的 XML，翻成白話：什麼時候跑、跑什麼、以誰的身分，並標出 72 小時上限這類容易踩的設定。"}</p>
      <Suspense fallback={<div className="min-h-[360px]" />}>
        <TaskXmlExplainer locale={locale} />
      </Suspense>
      <div className="mt-16 pt-6 border-t border-(--border) text-xs text-(--muted) font-light leading-relaxed space-y-2">
        {en ? (
          <>
            <p>
              The facts here come from Microsoft Learn&apos;s{" "}
              <a href={SRC} className={link} target="_blank" rel="noopener noreferrer">
                Task Scheduler schema reference
              </a>
              : without ExecutionTimeLimit a task is stopped after 72 hours (PT0S means no limit), and RestartOnFailure takes an interval of 1 minute to 31 days and a count of 1 to 255. Settings the documentation does not pin down, such as the default of MultipleInstancesPolicy, are only described as written, never guessed.
            </p>
            <p>The XML is read by a small parser in your browser and never uploaded; the tool explains the file and does not change any task.</p>
          </>
        ) : (
          <>
            <p>
              依據是 Microsoft Learn 的{" "}
              <a href={SRC} className={link} target="_blank" rel="noopener noreferrer">
                工作排程器結構描述
              </a>
              ：沒寫 ExecutionTimeLimit 的工作跑到 72 小時會被停止（PT0S 才是不限時間）；RestartOnFailure 的間隔要 1 分鐘到 31 天、次數 1 到 255。文件沒有明確寫的設定（例如 MultipleInstancesPolicy 的預設值），工具只照 XML 寫的描述，不猜。
            </p>
            <p>XML 由瀏覽器裡的小解析器讀取，不會上傳；工具只解讀檔案，不會改動任何工作。</p>
          </>
        )}
      </div>
      </>
    );
  }
  return (
    <PageShell
      narrow
      locale={locale}
      backHref={toolPath(locale, "/tools")}
      backLabel={en ? toolUiEn.backToTools : "返回小工具"}
      eyebrow="Tools · Task XML"
      title={en ? "Task Scheduler XML Explainer" : <Phrase>Windows 工作排程器 XML 解讀</Phrase>}
      intro={en ? "Paste the XML exported from Windows Task Scheduler to see when the task runs, what it runs and as whom, with the settings that usually bite flagged." : "貼上工作排程器匯出的 XML，翻成白話：什麼時候跑、跑什麼、以誰的身分，並標出 72 小時上限這類容易踩的設定。"}
    >
      <ToolJsonLd href="/tools/task-xml" locale={locale} />
      <Suspense fallback={<div className="min-h-[360px]" />}>
        <TaskXmlExplainer locale={locale} />
      </Suspense>
      <ToolFaq href="/tools/task-xml" locale={locale} />
      <ToolNote href="/tools/task-xml" locale={locale}>
        {en ? (
          <>
            <p>
              The facts here come from Microsoft Learn&apos;s{" "}
              <a href={SRC} className={link} target="_blank" rel="noopener noreferrer">
                Task Scheduler schema reference
              </a>
              : without ExecutionTimeLimit a task is stopped after 72 hours (PT0S means no limit), and RestartOnFailure takes an interval of 1 minute to 31 days and a count of 1 to 255. Settings the documentation does not pin down, such as the default of MultipleInstancesPolicy, are only described as written, never guessed.
            </p>
            <p>The XML is read by a small parser in your browser and never uploaded; the tool explains the file and does not change any task.</p>
          </>
        ) : (
          <>
            <p>
              依據是 Microsoft Learn 的{" "}
              <a href={SRC} className={link} target="_blank" rel="noopener noreferrer">
                工作排程器結構描述
              </a>
              ：沒寫 ExecutionTimeLimit 的工作跑到 72 小時會被停止（PT0S 才是不限時間）；RestartOnFailure 的間隔要 1 分鐘到 31 天、次數 1 到 255。文件沒有明確寫的設定（例如 MultipleInstancesPolicy 的預設值），工具只照 XML 寫的描述，不猜。
            </p>
            <p>XML 由瀏覽器裡的小解析器讀取，不會上傳；工具只解讀檔案，不會改動任何工作。</p>
          </>
        )}
      </ToolNote>
    </PageShell>
  );
}
