import { cacheLife } from "next/cache";
import { SECURITY_EMAIL, SITE_URL } from "@/shared/site/site";

// /.well-known/security.txt（RFC 9116，TODO B8，2026-11-23）：發現安全問題的人要聯絡誰。
// Expires 是產生當下 + 180 天（RFC 建議不超過一年）。Cache Components 下用 "use cache"＋cacheLife("days")：
// 當靜態檔，最多一天重算一次，到期日跟著往後延（原本靠每次部署重 build）。
// 這個網站幾乎每天部署，實際上不會過期；真的半年沒部署才會過期（過期只代表聯絡方式「可能過時」，檔案照樣讀得到）。
// 聯絡信箱用系統信箱（使用者指定）。2026-11-30 起頁面上公開的 EMAIL 也改成同一個系統信箱。

const DAY = 24 * 60 * 60 * 1000;

async function body() {
  "use cache";
  cacheLife("days");
  const expires = new Date(Date.now() + 180 * DAY).toISOString().replace(/\.\d{3}Z$/, "Z");
  const text = [
    `Contact: mailto:${SECURITY_EMAIL}`,
    `Expires: ${expires}`,
    "Preferred-Languages: zh-TW, en, ja",
    `Canonical: ${SITE_URL}/.well-known/security.txt`,
    // 回報方式、範圍、測試規則（2026-11-29，app/security）
    `Policy: ${SITE_URL}/security`,
    "",
  ].join("\n");
  return text;
}

export async function GET() {
  return new Response(await body(), { headers: { "content-type": "text/plain; charset=utf-8" } });
}
