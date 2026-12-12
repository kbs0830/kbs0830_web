import type { Metadata } from "next";
import { withShare } from "@/shared/site/share-meta";
import PageShell from "@/shared/layout/PageShell";
import LeavePlanner from "@/features/leave-planner/components/LeavePlanner";
import { RelatedPostsForTool } from "@/features/blog/components/RelatedLinks";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import { TW_SOURCE_DATASET, TW_SOURCE_DGPA, TW_VERIFIED } from "@/features/leave-planner/lib/tw-calendar";
import { OWNER_NAME } from "@/shared/site/site";

// 2026-12-10：台灣請假攻略 × 日本連假人潮。台灣日期取自人事行政總處公告的辦公日曆（features/leave-planner/lib/tw-calendar.ts 記著來源與查證日），日本祝日用 features/jp-holidays
export const metadata: Metadata = withShare({
  title: `2027 請假攻略：請幾天假可以連休幾天？台灣連假 × 日本連假人潮 · Leave Planner — ${OWNER_NAME}`,
  description: "請 1～5 天假最多可以連休幾天？用人事行政總處公告的 2027 年辦公日曆（春節、228、清明、端午、中秋、國慶、元旦）算出最值得請假的組合，同時標出那幾天日本是不是黃金週、お盆、年末年始等連假人潮期，給「推薦、普通、避開」。2027、2026 剩餘都有，月曆圖可以點日期看細節。",
  alternates: { canonical: "/tools/leave-planner" },
});

export default function Page() {
  return (
    <PageShell narrow backHref="/tools" backLabel="返回小工具" eyebrow="Tools · Leave Planner" title={<>請假攻略 × 日本連假人潮</>} intro="我可以請幾天假？選年份和天數，看台灣連假加上請假最長能連休幾天，還有那幾天日本是不是連假（機票、住宿貴、人多）。">
      <ToolJsonLd href="/tools/leave-planner" />
      <LeavePlanner />
      <ToolFaq href="/tools/leave-planner" />
      <ToolNote related={<RelatedPostsForTool href="/tools/leave-planner" inFold />}>
        <p>
          台灣的放假日取自行政院人事行政總處公告的政府行政機關辦公日曆表：
          <a href={TW_SOURCE_DGPA.url} className="text-(--accent) underline underline-offset-4" rel="noopener noreferrer">
            116 年（2027）：2026-05-21 公告
          </a>
          、115 年（2026）：2025-06-13 公告，日期與政府資料開放平臺的
          <a href={TW_SOURCE_DATASET.url} className="text-(--accent) underline underline-offset-4" rel="noopener noreferrer">
            辦公日曆表資料集
          </a>
          逐日一致（{TW_VERIFIED} 查證；2027 年另對過公告頁附件的 xlsx，放假日都是 121 天）。2026、2027 年都沒有補班日。2028 年的日曆依規定在 2027-06-30 前公告，公告前這頁只算到 2027-12-31。
          這是政府機關的辦公日曆，民間企業依勞動基準法由勞資協商，補假與特別休假請以公司規定為準。
        </p>
        <p>
          演算法：每個方案是一段日期，裡面的上班日全部請假——可以把請的假接在連假前後（12/25 放假、12/24 請 1 天就連休 4 天），也可以請假銜接兩段連假；請 N 天就列剛好請滿 N 天、連休最長的方案，同一段假期只留最長的一個，不用請假的連休另外列。
          只列至少含一個平日放假日的方案（不然「請 5 天連休 9 天」到處都是）。日本側用祝日法計算的休假日，加上黃金週（4/29～5/5）、お盆（8/13～16）、年末年始（12/29～1/3，官廳休息）；
          祝日對照內閣府公布的日期。評等只看日本人潮，台灣連假期間機票住宿本來就貴；賞櫻、紅葉、學校假期與活動沒有算進去。
        </p>
      </ToolNote>
    </PageShell>
  );
}
