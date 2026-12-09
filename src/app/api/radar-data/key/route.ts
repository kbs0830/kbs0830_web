import { NextResponse, connection, type NextRequest } from "next/server";
import { isSameOriginWrite } from "@/features/admin/lib/auth";
import { whoCanReadRadarData } from "@/features/radar-data/lib/access";
import { KEY_TTL_MS, activeKeyOf, createKey, revokeOwn } from "@/features/radar-data/lib/api-keys";
import { RateLimiter } from "@/shared/server/request-guard";

// 「我的 API 金鑰」：POST 產生（舊的作廢，回明文金鑰——只有這一次）、DELETE 撤銷。在 Access 保護範圍內（/api/radar-data/*），
// 身分是 JWT 裡的 email（@nkust.edu.tw 或站長）；本機請求（沒有 email）用 "local"，只給開發測試。寫入類一定要同源（CSRF）。
const noStore = { "cache-control": "private, no-store" };
const limiter = new RateLimiter(60_000, 10);

async function who(req: NextRequest) {
  const id = await whoCanReadRadarData(req.headers);
  return id ? (id.via === "local" ? "local" : id.email) : null;
}

export async function POST(req: NextRequest) {
  await connection();
  const email = await who(req);
  if (!email) return new NextResponse(null, { status: 404 });
  if (!isSameOriginWrite(req.headers)) return NextResponse.json({ error: "origin" }, { status: 403, headers: noStore });
  if (limiter.limited(email)) return NextResponse.json({ error: "too many" }, { status: 429, headers: noStore });
  const { key, row } = createKey(email);
  return NextResponse.json({ key, prefix: row.prefix, createdAt: row.created_at, expiresAt: row.expires_at, ttlDays: KEY_TTL_MS / 86_400_000 }, { headers: noStore });
}

export async function DELETE(req: NextRequest) {
  await connection();
  const email = await who(req);
  if (!email) return new NextResponse(null, { status: 404 });
  if (!isSameOriginWrite(req.headers)) return NextResponse.json({ error: "origin" }, { status: 403, headers: noStore });
  if (limiter.limited(email)) return NextResponse.json({ error: "too many" }, { status: 429, headers: noStore });
  return NextResponse.json({ revoked: revokeOwn(email) }, { headers: noStore });
}

export async function GET(req: NextRequest) {
  await connection();
  const email = await who(req);
  if (!email) return new NextResponse(null, { status: 404 });
  const k = activeKeyOf(email);
  return NextResponse.json({ active: k ? { prefix: k.prefix, createdAt: k.created_at, lastUsedAt: k.last_used_at, expiresAt: k.expires_at } : null }, { headers: noStore });
}
