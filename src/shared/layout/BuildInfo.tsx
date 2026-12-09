// 頁尾的「最後更新」時間：build 時 HEAD 的 commit 時間（next.config.ts 的 env 寫死），台灣時間到分鐘。
// Server Component、零 JS。2026-11-05 依使用者要求先拿掉版本號（commit hash），
// 2026-11-24 使用者決定加回來（決策表 Q5）：時間後面接 7 碼 commit hash
// 2026-11-21 起整段連到 /changelog（TODO B1）
import Link from "next/link";
import { twStamp } from "@/shared/format";
import type { Locale } from "@/shared/i18n/config";

const time = process.env.BUILD_COMMIT_TIME || "";
const sha = (process.env.BUILD_COMMIT_SHA || "").slice(0, 7);


// 英文頁（2026-12-01 雙語版）：「Updated」＋同樣的台灣時間（標 TWT，免得以為是當地時間）；/changelog 只有中文
export default function BuildInfo({ className = "", locale = "zh-Hant", prefetch, track }: { className?: string; locale?: Locale; /** false＝不預先載入（後台頁尾用，見 SiteFooter） */ prefetch?: false; /** data-track 名稱（點擊彙總，usage-tracker） */ track?: string }) {
  if (!time) return null;
  const en = locale === "en";
  const ja = locale === "ja";
  // 手機只寫月日（2026-12-08 頁尾瘦身，使用者選方案 A）：「© 2026 PINGWEI LI　12-08 更新」放同一列，頁尾少一列；年份版權已經有
  const md = twStamp(time).slice(5, 10);
  return (
    <Link href="/changelog" prefetch={prefetch} data-track={track} className={className} title={ja ? "更新履歴（中国語）" : en ? "Changelog (in Chinese)" : "更新紀錄 · Changelog"}>
      <span className="sm:hidden">
        {en ? "Updated " : ""}
        <time dateTime={time}>{md}</time>
        {en ? "" : " 更新"}
      </span>
      <span className="max-sm:hidden">
        {ja ? "最終更新" : en ? "Updated" : "最後更新"} <time dateTime={time}>{twStamp(time)}</time>
        {en && " TWT"}{ja && "（台湾時間）"}
        {/* commit 代號只在 640px 以上顯示：手機頁尾右邊要讓位給 ↑ 按鈕，360px 會被擠成兩行（2026-11-26） */}
        {sha && <span className="ml-2">· {sha}</span>}
      </span>
    </Link>
  );
}
