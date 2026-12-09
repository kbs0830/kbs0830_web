import { NextResponse, connection, type NextRequest } from "next/server";
import { isAdminRequest, isSameOriginWrite } from "@/features/admin/lib/auth";
import { listDrafts } from "@/features/admin/lib/blog-drafts";
import { aiReview, ruleChecks } from "@/features/admin/lib/draft-check";
import { readLimitedJson } from "@/shared/server/request-guard";

// 草稿發布前檢查（/admin/blog 的「檢查」按鈕）：規則檢查馬上有，AI 檢查要等本機模型（約 10～40 秒）。只有站長能用，別人一律 404。
const noStore = { "cache-control": "private, no-store" };

export async function POST(req: NextRequest) {
  await connection();
  if (!(await isAdminRequest(req))) return new NextResponse(null, { status: 404 });
  if (!isSameOriginWrite(req.headers)) return NextResponse.json({ error: "origin" }, { status: 403, headers: noStore });

  const body = (await readLimitedJson(req, 1024)) as { slug?: unknown } | undefined;
  const slug = typeof body?.slug === "string" ? body.slug : "";
  const draft = listDrafts().find((d) => d.slug === slug);
  if (!draft) return NextResponse.json({ error: "unknown draft" }, { status: 404, headers: noStore });
  const rules = ruleChecks(draft);
  const ai = await aiReview(draft, AbortSignal.any([AbortSignal.timeout(120_000), req.signal]));
  return NextResponse.json({ rules, ai }, { headers: noStore });
}
