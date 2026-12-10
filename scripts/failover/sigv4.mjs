// AWS Signature Version 4（只做 S3 要用的部分）。零依賴、只用 WebCrypto（crypto.subtle），所以 Node 與 Cloudflare Worker 共用同一份。
// 為什麼不用 AWS SDK／CLI：專案不手動裝套件（deploy.ps1 管），而且 Worker 裡要簽名讀 S3，SDK 太大；S3 的簽名規則很固定，自己寫 80 行就夠，
// 並且用 AWS 官方文件的範例向量測過（failover.test.ts）。金鑰一律從參數傳進來，這個檔案不讀環境變數、不寫檔、不印東西。

const enc = new TextEncoder();
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");

export async function sha256Hex(data) {
  return hex(await crypto.subtle.digest("SHA-256", typeof data === "string" ? enc.encode(data) : data));
}

async function hmac(key, data) {
  const k = await crypto.subtle.importKey("raw", typeof key === "string" ? enc.encode(key) : key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", k, enc.encode(data)));
}

// 簽名金鑰一天內不變（只跟日期、region、service 有關）：快取起來，Worker 每個請求只剩最後一次 HMAC
const keyCache = new Map();
async function signingKey(secret, date, region, service) {
  const id = `${date}/${region}/${service}/${secret.length}/${secret.slice(-4)}`;
  let p = keyCache.get(id);
  if (!p) {
    p = (async () => {
      const kDate = await hmac("AWS4" + secret, date);
      const kRegion = await hmac(kDate, region);
      const kService = await hmac(kRegion, service);
      return hmac(kService, "aws4_request");
    })();
    if (keyCache.size > 8) keyCache.clear();
    keyCache.set(id, p);
  }
  return p;
}

/** S3 的路徑編碼：每一段單獨做 RFC 3986 編碼（不重複編碼 %，保留 /） */
export function encodeS3Path(path) {
  return path
    .split("/")
    .map((seg) => encodeURIComponent(seg).replace(/[!'()*]/g, (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase()))
    .join("/");
}

function canonicalQuery(searchParams) {
  return [...searchParams.entries()]
    .map(([k, v]) => [encodeURIComponent(k).replace(/[!'()*]/g, (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase()), encodeURIComponent(v).replace(/[!'()*]/g, (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase())])
    .sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] < b[1] ? -1 : 1))
    .map(([k, v]) => `${k}=${v}`)
    .join("&");
}

/**
 * 簽一個 S3 請求，回傳要帶的標頭（含 Authorization、x-amz-date、x-amz-content-sha256）。
 * @param {{method: string, url: string | URL, region: string, accessKeyId: string, secretAccessKey: string,
 *          headers?: Record<string, string>, payloadHash?: string, now?: Date, service?: string}} o
 * url 的路徑要已經是編碼過的（encodeS3Path）；headers 裡的 host、x-amz-* 以外的標頭（例如 content-type）只有列進來才會被簽。
 */
export async function signRequest({ method, url, region, accessKeyId, secretAccessKey, headers = {}, payloadHash, now = new Date(), service = "s3" }) {
  const u = new URL(url);
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, ""); // 20130524T000000Z
  const date = amzDate.slice(0, 8);
  const hash = payloadHash ?? (await sha256Hex(""));
  const all = { ...Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), String(v).trim()])), host: u.host, "x-amz-content-sha256": hash, "x-amz-date": amzDate };
  const names = Object.keys(all).sort();
  const canonicalHeaders = names.map((n) => `${n}:${all[n]}\n`).join("");
  const signedHeaders = names.join(";");
  const canonical = [method.toUpperCase(), u.pathname, canonicalQuery(u.searchParams), canonicalHeaders, signedHeaders, hash].join("\n");
  const scope = `${date}/${region}/${service}/aws4_request`;
  const stringToSign = ["AWS4-HMAC-SHA256", amzDate, scope, await sha256Hex(canonical)].join("\n");
  const signature = hex(await hmac(await signingKey(secretAccessKey, date, region, service), stringToSign));
  const out = { ...all, authorization: `AWS4-HMAC-SHA256 Credential=${accessKeyId}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}` };
  delete out.host; // fetch 會自己帶 host
  return out;
}
