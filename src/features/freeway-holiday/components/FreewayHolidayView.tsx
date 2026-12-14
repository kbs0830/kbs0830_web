import Link from "next/link";
import PageShell from "@/shared/layout/PageShell";
import Phrase from "@/shared/ui/Phrase";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import TimeMachine, { type Choice } from "@/features/freeway-holiday/components/TimeMachine";
import { HOLIDAYS } from "@/features/freeway-holiday/lib/holidays";
import { NOT_COVERED, isHolidayFile } from "@/features/freeway-holiday/lib/routes";
import { keysOf, trimToKey } from "@/features/freeway-holiday/lib/view";
// 預設那一份（2026 春節・國 1 南下）在 build 時讀進來，只把「初二」各年份傳給 client（約 20KB），整份等使用者換選項才抓
import defaultFile from "../../../../public/freeway-holiday/cny-1-s.json";

// 國道連假塞車時光機 /tools/freeway-holiday（2026-12-14）：全靜態（資料是 build 好的 JSON，不連 TISV、不吃 TDX）。
// 資料流程：scripts/fetch-freeway-holiday.mjs 下載 → scripts/build-freeway-holiday.mjs 降採樣 → public/freeway-holiday/*.json。
const DEF: Choice = { kind: "cny", code: "1", dir: "S", key: 2, year: 2026 };
const link = "underline underline-offset-2 hover:text-(--accent)";

if (!isHolidayFile(defaultFile)) throw new Error("public/freeway-holiday/cny-1-s.json 格式不對");
const INITIAL = trimToKey(defaultFile, DEF.key);
const INITIAL_KEYS = keysOf(defaultFile);
const years = (k: keyof typeof HOLIDAYS) => HOLIDAYS[k].years.map((y) => y.year).join("、");

export default function FreewayHolidayView() {
  return (
    <PageShell
      backHref="/tools"
      backLabel="返回小工具"
      eyebrow="Tools · Freeway Holiday"
      title={<Phrase>國道連假塞車時光機</Phrase>}
      intro="過去幾年的春節、228 連假，國道每 30 分鐘哪一段塞、塞多久。選國道、方向跟連假哪一天，看歷年同一天的實測。"
    >
      <ToolJsonLd href="/tools/freeway-holiday" />
      <TimeMachine initial={INITIAL} initialKeys={INITIAL_KEYS} def={DEF} />

      <section className="mt-12 text-sm font-light leading-relaxed text-(--muted) text-pretty">
        <h2 className="text-sm font-normal tracking-wide text-(--text)">怎麼看、哪些沒有</h2>
        <ul className="mt-3 space-y-2">
          <li>這是過去實際的車速，不是預報。春節用農曆對齊（除夕、初一…），所以每年同一欄是同一個農曆日；228 用連假第幾天。</li>
          <li>「前一天」是連假前的上班日，出發潮常在那天晚上，所以也收進來。</li>
          <li>
            只有國 1、國 3、國 5 與汐五高架：<b className="font-normal text-(--text)">{NOT_COVERED}沒有歷史資料</b>（高公局的門架歷史檔沒有這幾條）。2021 年的資料抓不到，2024 年 228 只放一天，沒有收。
          </li>
          <li>
            今天的路況看{" "}
            <Link href="/tools/freeway" className={link}>
              國道即時路況
            </Link>
            。
          </li>
        </ul>
      </section>

      <ToolFaq href="/tools/freeway-holiday" />
      <ToolNote href="/tools/freeway-holiday">
        <p>
          資料：交通部高速公路局「交通資料庫」（
          <a href="https://tisvcloud.freeway.gov.tw/" target="_blank" rel="noopener noreferrer" className={link}>
            tisvcloud.freeway.gov.tw
          </a>
          ）的 M05A 各類車種區間平均速率，依該資料庫「使用下載資料應注意事項」免費利用（未盡事宜依政府資料開放授權條款）。資料由系統自動產出，僅供參考。
        </p>
        <p>
          做法：只用小客車；ETC 門架之間每 5 分鐘的車速，依車輛數加權合成 30 分鐘一格，再依里程換算到交流道之間的路段（每個連假用當時的門架清單，門架移位換號也對得上）。
          30 分鐘內小客車不到 20 輛、或單筆時速超過 160 的不算。壅塞＝時速不到 40，分級跟國道即時路況相同。
        </p>
        <p>
          收錄：春節 {years("cny")} 年、228 {years("228")} 年，每個連假另收前一天。路段名稱與里程來自交通部 TDX 路段資料。
        </p>
      </ToolNote>
    </PageShell>
  );
}
