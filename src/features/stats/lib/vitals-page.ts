// Web Vitals 回報用的頁面 key（features/stats/components/WebVitals.tsx 用；/api/web-vitals 只收這種形狀）：
// - 作品／文章頁統一記成 /projects/slug、/blog/slug，同一類頁面的樣本才會合在一起算
// - 三層以上（/tools/airport-distance/tpe-nrt、/blog/tags/隱私）第三層起收成 /x/y/slug（2026-11-29）：
//   之前原樣送出、被 API 的路徑格式擋成 400，42 頁的速度資料都沒記到，每個訪客的 console 還多一行紅字
export function vitalsPage(pathname: string): string {
  const parts = pathname.split("/").filter(Boolean);
  if (parts.length > 2) return `/${parts[0]}/${parts[1]}/slug`;
  return pathname.replace(/^\/(projects|blog)\/[^/]+$/, "/$1/slug");
}
