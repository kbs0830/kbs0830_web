import PageShell from "@/components/layout/PageShell";
import ToolNote from "@/components/tools/ToolNote";
import ToolFaq from "@/components/tools/ToolFaq";
import ToolJsonLd from "@/components/tools/ToolJsonLd";
import OvertakingTool from "@/components/thsr/OvertakingTool";
import type { Locale } from "@/lib/i18n/config";
import { toolPath, toolUiEn } from "@/lib/tools/tool-en";
import { EFFECTIVE, PRINTED, SOURCE, ymdEn, ymdZh } from "@/lib/thsr/timetable";

// 高鐵待避（2026-12-02）：中英共用的頁面本體，路由檔只剩 metadata。資料：scripts/build-thsr-timetable.py → lib/thsr/timetable.json
const link = "underline underline-offset-2 hover:text-(--accent)";

export default function ThsrOvertakingView({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  const href = "/tools/thsr-overtaking";
  return (
    <PageShell
      locale={locale}
      narrow
      backHref={toolPath(locale, "/tools")}
      backLabel={en ? toolUiEn.backToTools : "返回小工具"}
      eyebrow="Tools · THSR Overtaking"
      title={en ? <>Which THSR trains wait to be passed, and where?</> : <>高鐵待避：慢車在哪一站等快車</>}
      intro={en ? "Pick a train to see where it waits and which trains pass it, worked out from the scheduled timetable. Plus the stations where it happens most." : "選一班車，看它在哪一站停等、被哪幾班車超過；下面有全線最常待避的站。依表定時刻推算，實際以高鐵公告為準。"}
    >
      <ToolJsonLd href={href} locale={locale} />
      <OvertakingTool locale={locale} />
      <ToolFaq href={href} locale={locale} />
      <ToolNote>
        {en ? (
          <>
            <p>
              Timetable data date: <b className="font-medium">effective {ymdEn(EFFECTIVE)}</b> (printed {ymdEn(PRINTED)}), from the timetable PDF on the{" "}
              <a href={SOURCE.url} target="_blank" rel="noopener noreferrer" className={link}>
                Taiwan High Speed Rail website
              </a>
              . The Ministry of Transportation&apos;s TDX timetable API needs an API key, so it is not used here.
            </p>
            <p>
              A train is counted as passed when, at two consecutive stations where both have a time, it leaves the first one earlier than the other train but is later at the second. Worked out from scheduled times only, with no live positions or delays. The timetable gives departure times (arrival at the terminus), so waiting minutes are estimates, shown as extra time over the fastest train on the same leg. A station a train skips has no time and is not compared, so real overtaking may be more than shown. Extra holiday trains announced separately are not included. THSRC announcements take precedence.
            </p>
          </>
        ) : (
          <>
            <p>
              時刻表資料日期：<b className="font-medium">{ymdZh(EFFECTIVE)} 起適用</b>（PDF 發行日 {ymdZh(PRINTED)}），來源是{" "}
              <a href={SOURCE.url} target="_blank" rel="noopener noreferrer" className={link}>
                台灣高鐵官網「時刻表與票價」頁的時刻表 PDF
              </a>
              。交通部 TDX 的高鐵時刻表 API 需要申請金鑰，所以沒有用。
            </p>
            <p>
              算法：兩班同方向的車，在它們都有時刻的相鄰兩站，如果某班在前一站比另一班早出發、到下一站卻比它晚，就算被超過。完全依表定時刻推算，沒有即時位置、也不含延誤。時刻表只有出發時間（終點站是抵達時間），所以停等分鐘是推算值，寫成「比同區間最快的班次多花幾分」；一班車不停的站沒有時刻，不納入比較，實際待避可能比表上多。連假另外公告的加開班次不在資料裡。實際以台灣高鐵公告為準。
            </p>
          </>
        )}
      </ToolNote>
    </PageShell>
  );
}
