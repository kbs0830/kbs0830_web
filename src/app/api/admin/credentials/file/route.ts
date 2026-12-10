import fs from "node:fs";
import { Readable } from "node:stream";
import { NextResponse, connection, type NextRequest } from "next/server";
import { isAdminRequest } from "@/features/admin/lib/auth";
import { resolveCredentialFile } from "@/features/admin/lib/credentials";

// 證照庫的檔案（2026-12-10）：GET /api/admin/credentials/file?id=<證照 id>~<第幾個檔>[&preview=1][&download=1]。
// 只有「通過門禁的站長」拿得到；proxy.ts 已經擋過一次，這裡開頭再驗一次，不是站長一律 404（跟其他後台 API 一樣不透露存在）。
// 檔案不在 public/、不進 sitemap；id 只認 credentials.json 登記過的，前端拿不到路徑，亂寫的 id、路徑穿越、清單沒有的檔都是 404。
const noStore = { "cache-control": "private, no-store", "x-robots-tag": "noindex, nofollow", "x-content-type-options": "nosniff" };

export async function GET(req: NextRequest) {
  await connection();
  if (!(await isAdminRequest(req))) return new NextResponse(null, { status: 404 });
  const q = req.nextUrl.searchParams;
  const file = resolveCredentialFile(q.get("id") ?? "", q.get("preview") === "1");
  if (!file) return new NextResponse(null, { status: 404, headers: noStore });
  const disposition = q.get("download") === "1" ? "attachment" : "inline";
  return new NextResponse(Readable.toWeb(fs.createReadStream(/* turbopackIgnore: true */ file.full)) as ReadableStream, {
    headers: {
      ...noStore,
      "content-type": file.mime,
      "content-length": String(fs.statSync(/* turbopackIgnore: true */ file.full).size),
      "content-disposition": `${disposition}; filename*=UTF-8''${encodeURIComponent(file.name)}`,
    },
  });
}
