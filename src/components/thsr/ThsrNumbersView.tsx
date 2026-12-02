import PageShell from "@/components/layout/PageShell";
import ToolNote from "@/components/tools/ToolNote";
import ToolFaq from "@/components/tools/ToolFaq";
import ToolJsonLd from "@/components/tools/ToolJsonLd";
import TrainNumberTool from "@/components/thsr/TrainNumberTool";
import TrainNumberRules from "@/components/thsr/TrainNumberRules";
import type { Locale } from "@/lib/i18n/config";
import { toolPath, toolUiEn } from "@/lib/tools/tool-en";
import { EFFECTIVE, PRINTED, SOURCE, ymdEn, ymdZh } from "@/lib/thsr/timetable";

// 高鐵車次編號的秘密（2026-12-02）：中英共用的頁面本體。規律都從時刻表資料算、有單元測試驗證，不是官方規則。
const link = "underline underline-offset-2 hover:text-(--accent)";

export default function ThsrNumbersView({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  const href = "/tools/thsr-train-numbers";
  return (
    <PageShell
      locale={locale}
      narrow
      backHref={toolPath(locale, "/tools")}
      backLabel={en ? toolUiEn.backToTools : "返回小工具"}
      eyebrow="Tools · THSR Train Numbers"
      title={en ? <>What a THSR train number tells you</> : <>高鐵車次編號的秘密</>}
      intro={en ? "Type a train number: direction, stops and running days from the timetable, plus the patterns I could verify. Not an official rule." : "輸入車次，看方向、停哪幾站、哪幾天開，以及對照時刻表驗證過的編號規律。不是官方規則，只寫查得到、對得上的。"}
    >
      <ToolJsonLd href={href} locale={locale} />
      <TrainNumberTool locale={locale} />
      <TrainNumberRules locale={locale} />
      <ToolFaq href={href} locale={locale} />
      <ToolNote>
        {en ? (
          <>
            <p>
              Timetable data date: <b className="font-medium">effective {ymdEn(EFFECTIVE)}</b> (printed {ymdEn(PRINTED)}), from the timetable PDF on the{" "}
              <a href={SOURCE.url} target="_blank" rel="noopener noreferrer" className={link}>
                Taiwan High Speed Rail website
              </a>
              . I found no published full numbering rule, so every pattern here is something I checked against this timetable (train by train) and will be re-checked when the timetable is updated. A number not in the timetable can only be read by odd or even.
            </p>
          </>
        ) : (
          <>
            <p>
              時刻表資料日期：<b className="font-medium">{ymdZh(EFFECTIVE)} 起適用</b>（PDF 發行日 {ymdZh(PRINTED)}），來源是{" "}
              <a href={SOURCE.url} target="_blank" rel="noopener noreferrer" className={link}>
                台灣高鐵官網「時刻表與票價」頁的時刻表 PDF
              </a>
              。高鐵沒有公開完整的編號規則（查過官網與新聞），所以這裡每一條規律都是我對照這份時刻表逐班驗證過的，時刻表更新後會重新驗證。時刻表裡沒有的車次，只能看奇偶判斷方向。
            </p>
          </>
        )}
      </ToolNote>
    </PageShell>
  );
}
