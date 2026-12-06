import type { ReactNode } from "react";

// 航線頁、日本城市天氣頁（現在／每月）的版型（2026-12-07 流量分析：桌機訪客從 25% 變 44%，拿到答案就走）。
// 手機（< 1024px）：DOM 順序就是畫面順序——答案（top）→ 互連卡片（aside）→ 其他內容，跟原本單欄一樣，只是答案下面多了卡片。
// 桌機（≥ 1024px）：兩欄。左邊主內容；右邊側欄 sticky（答案摘要＋互連卡片＋同類頁面），捲到下面還看得到。
//   側欄跨第 1、2 列，第 2 列是 1fr：側欄比答案高時多出來的高度算進第 2 列，不會在答案跟下面內容之間撐出空白。
//   側欄比視窗高（768px 高的筆電）時側欄自己捲，不會有一截永遠看不到（左右各留 8px：連結的 hover 底色、對焦外框是往外凸的，捲動容器會裁掉）。
//   左欄的段落限制 68ch（中文約 37 字、英文約 70 字），表格、圖、格子不限，用滿左欄。
export default function AnswerLayout({ top, aside, asideLabel, children }: { top: ReactNode; aside: ReactNode; asideLabel: string; children: ReactNode }) {
  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_17rem] lg:grid-rows-[auto_1fr] lg:gap-x-12 xl:grid-cols-[minmax(0,1fr)_19rem] xl:gap-x-16">
      <div className="min-w-0 lg:col-start-1 lg:row-start-1 lg:[&_p]:max-w-[68ch]">{top}</div>
      <aside aria-label={asideLabel} className="mb-10 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:mb-0">
        <div className="space-y-4 lg:sticky lg:top-20 lg:max-h-[calc(100svh-6rem)] lg:space-y-5 lg:-mx-2 lg:overflow-y-auto lg:px-2 lg:pt-1 lg:pb-6 lg:[scrollbar-width:thin]">{aside}</div>
      </aside>
      <div className="min-w-0 lg:col-start-1 lg:row-start-2 lg:[&_p]:max-w-[68ch]">{children}</div>
    </div>
  );
}
