// 最小的 S3 用戶端（GET／PUT／DELETE／ListObjectsV2），建在 sigv4.mjs 上。沒有 Node 專用 API，Cloudflare Worker 也能 import。
// 金鑰、bucket、region 全部由呼叫端傳入（腳本從 .env.local 讀、Worker 從 secret 讀）；這個檔案不碰環境變數。
// endpoint：測試用，指到本機假 S3（path-style：http://127.0.0.1:port/<bucket>/<key>）；不給就用真的 virtual-hosted：https://<bucket>.s3.<region>.amazonaws.com/<key>
import { encodeS3Path, sha256Hex, signRequest } from "./sigv4.mjs";
import { pathToKey } from "./core.mjs";

export function objectUrl({ bucket, region, endpoint }, key = "") {
  const path = encodeS3Path(key);
  if (endpoint) return `${endpoint.replace(/\/+$/, "")}/${bucket}/${path}`;
  return `https://${bucket}.s3.${region}.amazonaws.com/${path}`;
}

const decodeXml = (s) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");

/** 簽名後送出。成功與否由呼叫端看 res.status（這裡不丟例外，Worker 要自己處理 403／404） */
export async function s3Fetch(cfg, { method, key = "", query = "", headers = {}, body, payloadHash, cf }) {
  const url = objectUrl(cfg, key) + (query ? `?${query}` : "");
  const hash = payloadHash ?? (await sha256Hex(body ?? ""));
  const signed = await signRequest({ method, url, region: cfg.region, accessKeyId: cfg.accessKeyId, secretAccessKey: cfg.secretAccessKey, headers, payloadHash: hash, now: cfg.now?.() });
  // cf：只有 Cloudflare Worker 認得（Node 的 fetch 會忽略），讓邊緣快取幫忙擋掉重複的 S3 GET
  return (cfg.fetchImpl ?? fetch)(url, { method, headers: signed, body, ...(cf ? { cf } : {}) });
}

/** 列出 bucket（可限 prefix）：回傳 Map<key, {etag, size}>。etag 是單次 PUT 時的 MD5（十六進位小寫） */
export async function s3List(cfg, prefix = "") {
  const out = new Map();
  let token = "";
  for (;;) {
    const q = new URLSearchParams({ "list-type": "2", "encoding-type": "url" });
    if (prefix) q.set("prefix", prefix);
    if (token) q.set("continuation-token", token);
    const res = await s3Fetch(cfg, { method: "GET", query: q.toString() });
    const xml = await res.text();
    if (!res.ok) throw new Error(`S3 list 失敗 ${res.status}：${xml.slice(0, 200)}`);
    for (const m of xml.matchAll(/<Contents>([\s\S]*?)<\/Contents>/g)) {
      const key = decodeURIComponent(decodeXml(/<Key>([\s\S]*?)<\/Key>/.exec(m[1])?.[1] ?? "").replace(/\+/g, " "));
      const etag = decodeXml(/<ETag>([\s\S]*?)<\/ETag>/.exec(m[1])?.[1] ?? "").replace(/"/g, "");
      out.set(key, { etag, size: Number(/<Size>(\d+)<\/Size>/.exec(m[1])?.[1] ?? 0) });
    }
    const next = /<NextContinuationToken>([\s\S]*?)<\/NextContinuationToken>/.exec(xml)?.[1];
    if (/<IsTruncated>true<\/IsTruncated>/.test(xml) && next) token = decodeXml(next);
    else return out;
  }
}

/** 上傳一個物件（body 是 Uint8Array／Buffer）。meta：contentType、contentEncoding、cacheControl */
export async function s3Put(cfg, key, body, meta = {}) {
  const headers = {};
  if (meta.contentType) headers["content-type"] = meta.contentType;
  if (meta.contentEncoding) headers["content-encoding"] = meta.contentEncoding;
  if (meta.cacheControl) headers["cache-control"] = meta.cacheControl;
  const res = await s3Fetch(cfg, { method: "PUT", key, headers, body, payloadHash: await sha256Hex(body) });
  if (!res.ok) throw new Error(`S3 PUT ${key} 失敗 ${res.status}：${(await res.text()).slice(0, 200)}`);
}

export async function s3Delete(cfg, key) {
  const res = await s3Fetch(cfg, { method: "DELETE", key });
  if (!res.ok && res.status !== 404) throw new Error(`S3 DELETE ${key} 失敗 ${res.status}`);
}

/**
 * 給 Worker 用的備份讀取器：path（已整理過的請求路徑）→ Response。
 * S3 回 403／404（沒有這個物件；bucket 沒給 ListBucket 權限時不存在會是 403）→ 404；其他錯誤（5xx、網路）→ 丟例外，由 core 回 502。
 */
export function createS3Backup(cfg) {
  return async (path) => {
    const key = pathToKey(path);
    if (key === null) return new Response(null, { status: 404 });
    // _next/static 檔名帶 hash、內容不會變：讓 Cloudflare 邊緣快取一天（斷線期間同一支 JS 不會每個訪客各打一次 S3）；HTML 不快取（發佈後要立刻換新）
    const cf = key.startsWith("_next/static/") ? { cacheEverything: true, cacheTtl: 86400 } : undefined;
    const res = await s3Fetch(cfg, { method: "GET", key, cf });
    if (res.status === 403 || res.status === 404) {
      await res.body?.cancel();
      return new Response(null, { status: 404 });
    }
    if (!res.ok) {
      await res.body?.cancel();
      throw new Error(`S3 GET ${res.status}`);
    }
    return res;
  };
}
