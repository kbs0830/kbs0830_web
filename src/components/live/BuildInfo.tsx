// 頁尾的「最後更新」時間：build 時 HEAD 的 commit 時間（next.config.ts 的 env 寫死），台灣時間到分鐘。
// Server Component、零 JS。2026-11-05 依使用者要求先拿掉版本號（commit hash），
// 2026-11-24 使用者決定加回來（決策表 Q5）：時間後面接 7 碼 commit hash
// 2026-11-21 起整段連到 /changelog（TODO B1）
import Link from "next/link";
import { twStamp } from "@/lib/format";
import type { Locale } from "@/lib/i18n/config";

const time = process.env.BUILD_COMMIT_TIME || "";
const sha = (process.env.BUILD_COMMIT_SHA || "").slice(0, 7);


// 英文頁（2026-12-01 雙語版）：「Updated」＋同樣的台灣時間（標 TWT，免得以為是當地時間）；/changelog 只有中文
export default function BuildInfo({ className = "", locale = "zh-Hant", prefetch }: { className?: string; locale?: Locale; /** false＝不預先載入（後台頁尾用，見 SiteFooter） */ prefetch?: false }) {
  if (!time) return null;
  const en = locale === "en";
  const ja = locale === "ja";
  return (
    <Link href="/changelog" prefetch={prefetch} className={className} title={ja ? "更新履歴（中国語）" : en ? "Changelog (in Chinese)" : "更新紀錄 · Changelog"}>
      {ja ? "最終更新" : en ? "Updated" : "最後更新"} <time dateTime={time}>{twStamp(time)}</time>
      {en && " TWT"}{ja && "（台湾時間）"}
      {/* commit 代號只在 640px 以上顯示：手機頁尾右邊要讓位給 ↑ 按鈕，360px 會被擠成兩行（2026-11-26） */}
      {sha && <span className="hidden sm:inline ml-2">· {sha}</span>}
    </Link>
  );
}
