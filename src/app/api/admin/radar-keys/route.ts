import { NextResponse, connection, type NextRequest } from "next/server";
import { isAdminRequest, isSameOriginWrite } from "@/features/admin/lib/auth";
import { revokeById } from "@/features/radar-data/lib/api-keys";
import { readLimitedJson } from "@/shared/server/request-guard";

// 後台撤銷某一把雷達 API 金鑰（POST {id}）。只有站長，別人 404。
const noStore = { "cache-control": "private, no-store" };

export async function POST(req: NextRequest) {
  await connection();
  if (!(await isAdminRequest(req))) return new NextResponse(null, { status: 404 });
  if (!isSameOriginWrite(req.headers)) return NextResponse.json({ error: "origin" }, { status: 403, headers: noStore });
  const body = (await readLimitedJson(req, 128)) as { id?: unknown } | undefined;
  if (typeof body?.id !== "number" || !Number.isInteger(body.id)) return NextResponse.json({ error: "bad request" }, { status: 400, headers: noStore });
  return NextResponse.json({ revoked: revokeById(body.id) }, { headers: noStore });
}
