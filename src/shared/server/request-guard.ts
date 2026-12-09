// 收訪客 POST 的 API 共用的防濫用（2026-11-25 安全檢查）：
//   - readLimitedText：body 邊讀邊算，超過上限就停（原本先 req.text() 整包讀進記憶體才檢查大小，Cloudflare 免費版放行到 100MB）
//   - RateLimiter：只在記憶體算次數（重啟就清空），不寫檔、不存 IP 以外的東西
// /api/tools/robots、/api/visitor-stats 等共用。

/** 讀 body，超過 maxBytes 回 null（content-length 先擋一次，沒帶長度的 chunked 邊讀邊算） */
export async function readLimitedText(req: Request, maxBytes: number): Promise<string | null> {
  const declared = Number(req.headers.get("content-length") ?? 0);
  if (declared > maxBytes) return null;
  if (!req.body) return "";
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel().catch(() => {});
      return null;
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString("utf8");
}

/** 讀 body 並 JSON.parse；太大或格式壞掉回 undefined */
export async function readLimitedJson(req: Request, maxBytes: number): Promise<unknown> {
  const text = await readLimitedText(req, maxBytes);
  if (!text) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

/** 訪客 IP：經過 Cloudflare 的一定有 cf-connecting-ip；本機、CI 沒有就是 "local" */
export const clientIp = (req: Request) =>
  req.headers.get("cf-connecting-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";

/**
 * 限流用的 key（2026-11-30，資安檢查提醒）：IPv6 一個使用者通常拿到整個 /64（2^64 個位址），照完整位址算的話換個位址就能繞過每 IP 上限，
 * 所以 IPv6 只取前 64 位元（前 4 組）當 key；IPv4、"local" 照舊。
 */
export function ipKey(ip: string): string {
  if (!ip.includes(":") || ip.includes(".")) return ip; // IPv4、"local"、IPv4-mapped（::ffff:1.2.3.4）
  const [head, tail = ""] = ip.split("::");
  const h = head ? head.split(":") : [];
  const groups = ip.includes("::") ? [...h, ...Array(Math.max(0, 8 - h.length - (tail ? tail.split(":").length : 0))).fill("0"), ...(tail ? tail.split(":") : [])] : h;
  return `${groups.slice(0, 4).map((g) => g.toLowerCase().replace(/^0+(?=.)/, "")).join(":")}::/64`;
}

/** 滑動視窗計數：每個 key 在 windowMs 內最多 perKey 次，全部加起來最多 total 次（不給就不限） */
export class RateLimiter {
  private hits = new Map<string, number[]>();
  private all: number[] = [];
  constructor(
    private windowMs: number,
    private perKey: number,
    private total = Infinity,
    private maxKeys = 5000,
  ) {}

  /** 超過上限回 true（這次不算進去）；沒超過就記一次、回 false */
  limited(rawKey: string, now = Date.now()): boolean {
    const key = ipKey(rawKey);
    // 沒有全站總額度（total＝Infinity）就不用記 all：不然洪水一來這個陣列會一直長、每次還要整個 filter 一遍
    const counted = Number.isFinite(this.total);
    if (counted) this.all = this.all.filter((t) => now - t < this.windowMs);
    const mine = (this.hits.get(key) ?? []).filter((t) => now - t < this.windowMs);
    if ((counted && this.all.length >= this.total) || mine.length >= this.perKey) return true;
    mine.push(now);
    if (counted) this.all.push(now);
    // key 太多時只丟掉最久沒出現的（Map 照插入順序），不整個清空：以前 clear() 會讓別人洗 key 就能把所有人的計數歸零
    this.hits.delete(key);
    if (this.hits.size >= this.maxKeys) this.hits.delete(this.hits.keys().next().value as string);
    this.hits.set(key, mine);
    return false;
  }
}
