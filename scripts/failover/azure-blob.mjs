// 最小的 Azure Blob Storage 用戶端（List／GET／PUT／DELETE），認證只用 SAS token（container 層級）。
// 只用 fetch 與純字串處理，沒有 Node 專用 API，Cloudflare Worker 也能 import。專案不手動裝套件（deploy.ps1 管），所以不用 @azure/storage-blob。
// 帳號、容器、SAS 全部由呼叫端傳入（腳本從 .env.local 讀、Worker 從 secret 讀）；這個檔案不碰環境變數、不寫檔、不印東西。
//
// 為什麼是 SAS、不是 Shared Key（帳號金鑰）：
//   - 帳號金鑰＝整個儲存體帳戶的全部權限（含刪帳戶內所有容器、讀所有資料），外洩就是整個帳戶；SAS 只限一個容器、只給列出的權限、有到期日。
//   - 使用者在入口網站點幾下就能產生 SAS（容器 → Shared access tokens），不必自己算簽名；Shared Key 要自己實作簽名（容易錯）。
//   - Worker 上只放「唯讀 SAS」，萬一外洩也改不了備份；能寫的 SAS 只放桌機 .env.local。
// endpoint：測試用，指到本機假 Azure（path-style，跟 Azurite 一樣：http://127.0.0.1:port/<account>/<container>/<blob>）；
//           不給就是真的 https://<account>.blob.core.windows.net/<container>/<blob>
import { pathToKey } from "./core.mjs";

/** x-ms-version：SAS 授權的請求可以不帶，帶了比較明確；這個版本長期支援 */
export const API_VERSION = "2023-11-03";

/** SAS 字串正規化：拿掉開頭的 `?`；使用者如果貼的是整條「Blob SAS URL」，只留 `?` 後面的 token */
export function normalizeSas(sas) {
  let s = String(sas ?? "").trim();
  const q = s.indexOf("?");
  if (s.startsWith("http") && q >= 0) s = s.slice(q + 1);
  return s.replace(/^\?+/, "");
}

/** 讀 SAS 的欄位（不驗簽名，簽名只有 Azure 驗得了）。se＝到期時間（Date 或 null）、sp＝權限字母、sr＝範圍（c＝容器、b＝單一 blob） */
export function parseSas(sas) {
  const p = new URLSearchParams(normalizeSas(sas));
  const se = p.get("se");
  const exp = se ? new Date(se) : null;
  return { expires: exp && !Number.isNaN(exp.getTime()) ? exp : null, permissions: p.get("sp") ?? "", resource: p.get("sr") ?? "", hasSignature: p.has("sig") };
}

/** 錯誤訊息裡萬一出現簽名（sig=…）就遮掉 */
export function redact(text) {
  return String(text).replace(/sig=[^&\s"'<>]+/gi, "sig=…");
}

const decodeXml = (s) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");

/** blob 路徑編碼：每一段單獨 encodeURIComponent，保留 `/`（中文、空白、`#`、`?` 都要編） */
export function encodeBlobPath(key) {
  return key
    .split("/")
    .map((seg) => encodeURIComponent(seg).replace(/[!'()*]/g, (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase()))
    .join("/");
}

/** @typedef {{ account: string, container: string, endpoint?: string, sas?: string, fetchImpl?: typeof fetch }} AzureCfg */

/** @param {{ account: string, container: string, endpoint?: string }} cfg */
export function blobUrl({ account, container, endpoint }, key = "") {
  const base = endpoint ? `${endpoint.replace(/\/+$/, "")}/${account}` : `https://${account}.blob.core.windows.net`;
  return `${base}/${container}${key ? "/" + encodeBlobPath(key) : ""}`;
}

/**
 * 送出請求。成功與否由呼叫端看 res.status（這裡不丟例外，Worker 要自己分辨 403／404）
 * @param {AzureCfg} cfg
 * @param {{ method: string, key?: string, query?: Record<string, string>, headers?: Record<string, string>, body?: Uint8Array, cf?: object }} req
 */
export async function azFetch(cfg, { method, key = "", query = {}, headers = {}, body, cf }) {
  const q = new URLSearchParams(query).toString();
  const sas = normalizeSas(cfg.sas);
  const url = `${blobUrl(cfg, key)}?${q ? q + "&" : ""}${sas}`;
  // cf：只有 Cloudflare Worker 認得（Node 的 fetch 會忽略），讓邊緣快取幫忙擋掉重複的 Azure GET
  return (cfg.fetchImpl ?? fetch)(url, { method, headers: { "x-ms-version": API_VERSION, ...headers }, body, ...(cf ? { cf } : {}) });
}

async function failure(what, res) {
  const code = res.headers.get("x-ms-error-code") ?? "";
  const text = redact((await res.text().catch(() => "")).slice(0, 200));
  return new Error(`Azure ${what} 失敗 ${res.status}${code ? ` ${code}` : ""}：${text}`);
}

/** 列出容器（可限 prefix）：回傳 Map<name, {md5, size}>。md5 是 Azure 在 Put Blob 時算好的 Content-MD5（base64） */
/** @param {AzureCfg} cfg */
export async function azList(cfg, prefix = "") {
  const out = new Map();
  let marker = "";
  for (;;) {
    /** @type {Record<string, string>} */
    const query = { restype: "container", comp: "list", maxresults: "5000" };
    if (prefix) query.prefix = prefix;
    if (marker) query.marker = marker;
    const res = await azFetch(cfg, { method: "GET", query });
    if (!res.ok) throw await failure("list", res);
    const xml = await res.text();
    for (const m of xml.matchAll(/<Blob>([\s\S]*?)<\/Blob>/g)) {
      const nameTag = /<Name( Encoded="true")?>([\s\S]*?)<\/Name>/.exec(m[1]);
      if (!nameTag) continue;
      // Encoded="true"：名稱裡有 XML 不允許的字元時，Azure 會用百分比編碼
      const name = nameTag[1] ? decodeURIComponent(nameTag[2]) : decodeXml(nameTag[2]);
      const md5 = decodeXml(/<Content-MD5>([\s\S]*?)<\/Content-MD5>/.exec(m[1])?.[1] ?? "");
      out.set(name, { md5, size: Number(/<Content-Length>(\d+)<\/Content-Length>/.exec(m[1])?.[1] ?? 0) });
    }
    marker = decodeXml(/<NextMarker>([\s\S]*?)<\/NextMarker>/.exec(xml)?.[1] ?? "");
    if (!marker) return out;
  }
}

/** 上傳一個 block blob（body 是 Uint8Array／Buffer；Azure 單次 Put Blob 上限遠大於我們的檔案）。meta：contentType、contentEncoding、cacheControl、md5（base64，Azure 會驗收到的內容） */
/**
 * @param {AzureCfg} cfg
 * @param {string} key
 * @param {Uint8Array} body
 * @param {{ contentType?: string, contentEncoding?: string, cacheControl?: string, md5?: string }} [meta]
 */
export async function azPut(cfg, key, body, meta = {}) {
  const headers = { "x-ms-blob-type": "BlockBlob" }; // content-length 由 fetch 依 body 自己帶
  if (meta.contentType) headers["x-ms-blob-content-type"] = meta.contentType;
  if (meta.contentEncoding) headers["x-ms-blob-content-encoding"] = meta.contentEncoding;
  if (meta.cacheControl) headers["x-ms-blob-cache-control"] = meta.cacheControl;
  if (meta.md5) headers["content-md5"] = meta.md5;
  const res = await azFetch(cfg, { method: "PUT", key, headers, body });
  if (!res.ok) throw await failure(`PUT ${key}`, res);
  await res.body?.cancel();
}

/** @param {AzureCfg} cfg */
export async function azDelete(cfg, key) {
  const res = await azFetch(cfg, { method: "DELETE", key });
  if (!res.ok && res.status !== 404) throw await failure(`DELETE ${key}`, res);
  await res.body?.cancel();
}

/**
 * 給 Worker 用的備份讀取器：path（已整理過的請求路徑）→ Response。
 * Azure 的 404（BlobNotFound）→ 404（備份裡沒有這頁）。
 * 403／401（SAS 過期、貼錯、權限不夠）→ **丟例外**（core 會回 502「backup unavailable」），不能當成「沒有這頁」：
 * 不然 SAS 過期時整個備援會默默變成「每頁都說備份沒有」，沒人發現。（S3 版因為沒有 List 權限會把 403 當 404，Azure 不需要 List 權限也會正確回 404。）
 * 其他錯誤（5xx、網路）→ 丟例外。
 */
/** @param {AzureCfg} cfg */
export function createAzureBackup(cfg) {
  return async (path) => {
    const key = pathToKey(path);
    if (key === null) return new Response(null, { status: 404 });
    // _next/static 檔名帶 hash、內容不會變：讓 Cloudflare 邊緣快取一天（斷線期間同一支 JS 不會每個訪客各打一次 Azure）；HTML 不快取（發佈後要立刻換新）
    const cf = key.startsWith("_next/static/") ? { cacheEverything: true, cacheTtl: 86400 } : undefined;
    const res = await azFetch(cfg, { method: "GET", key, cf });
    if (res.status === 404) {
      await res.body?.cancel();
      return new Response(null, { status: 404 });
    }
    if (!res.ok) {
      const code = res.headers.get("x-ms-error-code") ?? "";
      await res.body?.cancel();
      throw new Error(`Azure GET ${res.status}${code ? ` ${code}` : ""}`);
    }
    // 只留需要的標頭（x-ms-* 之類的內部標頭不往訪客送）
    const h = new Headers();
    for (const name of ["content-type", "content-encoding"]) {
      const v = res.headers.get(name);
      if (v) h.set(name, v);
    }
    return new Response(res.body, { status: 200, headers: h });
  };
}
