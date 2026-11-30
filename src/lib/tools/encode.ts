// Base64／URL／JWT 編解碼（2026-11-30）。全部在瀏覽器算，輸入不上傳。
// Base64 一律當 UTF-8 文字處理（中文不會亂碼）；JWT 只「解開看」，**不驗證簽章**。

const te = new TextEncoder();

// 瀏覽器原生的 Uint8Array.toBase64／fromBase64（2026-11-30，新技術第三輪）：Chrome 140+、Safari 18.2+、Firefox 133+。
// 實測 4.8 MB：編碼 253 → 2.7ms、解碼 325 → 4.6ms（Chromium 159），貼大檔不會卡住畫面。
// 訪客的 Safari 版本分布不知道（統計只記瀏覽器名稱），舊瀏覽器照舊走下面的 btoa／atob
const nativeBase64 = typeof Uint8Array.prototype.toBase64 === "function" && typeof Uint8Array.fromBase64 === "function";

/** 文字 → Base64（urlSafe：+ / 換成 - _ 並拿掉 =，JWT 用的是這種） */
export function base64Encode(text: string, urlSafe = false, native = nativeBase64): string {
  const bytes = te.encode(text);
  if (native) return bytes.toBase64(urlSafe ? { alphabet: "base64url", omitPadding: true } : undefined);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  const b64 = btoa(bin);
  return urlSafe ? b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "") : b64;
}

export type Decoded = { ok: true; text: string } | { ok: false; error: string };

/** Base64（標準或 URL-safe、有沒有補 = 都收）→ UTF-8 文字 */
export function base64Decode(input: string, native = nativeBase64): Decoded {
  const s = input.replace(/\s+/g, "");
  if (!s) return { ok: false, error: "請輸入 Base64 字串" };
  if (!/^[A-Za-z0-9+/_-]*={0,2}$/.test(s)) return { ok: false, error: "有不是 Base64 的字元（只能有英數字、+ / - _ 跟結尾的 =）" };
  const norm = s.replace(/-/g, "+").replace(/_/g, "/").replace(/=+$/, "");
  if (norm.length % 4 === 1) return { ok: false, error: "長度不對（少了字元）" };
  try {
    const bytes = native
      ? Uint8Array.fromBase64(norm) // 沒補 = 也收（預設 lastChunkHandling: "loose"）
      : Uint8Array.from(atob(norm + "=".repeat((4 - (norm.length % 4)) % 4)), (c) => c.charCodeAt(0));
    return { ok: true, text: new TextDecoder("utf-8", { fatal: true }).decode(bytes) };
  } catch {
    return { ok: false, error: "解開了，但不是有效的 UTF-8 文字（可能是圖片等二進位資料）" };
  }
}

export const urlEncode = (text: string) => encodeURIComponent(text);

export function urlDecode(input: string): Decoded {
  try {
    return { ok: true, text: decodeURIComponent(input.replace(/\+/g, " ")) };
  } catch {
    return { ok: false, error: "有不完整的 % 編碼（例如結尾是 %E4%B8 少了一段）" };
  }
}

export interface JwtClaimTime {
  claim: "exp" | "iat" | "nbf";
  label: string;
  ms: number;
  iso: string;
}
export interface JwtInfo {
  header: unknown;
  payload: unknown;
  hasSignature: boolean;
  times: JwtClaimTime[];
  /** exp 已過期 / 還沒生效 / 沒有 exp */
  status: "expired" | "not-yet" | "valid" | "no-exp";
}

const CLAIM_LABELS = { exp: "到期（exp）", iat: "簽發（iat）", nbf: "生效（nbf）" } as const;

/** 解開 JWT 的 header、payload，並把 exp／iat／nbf 轉成時間。不驗證簽章 */
export function decodeJwt(token: string, now: number): { ok: true; info: JwtInfo } | { ok: false; error: string } {
  const parts = token.trim().replace(/^Bearer\s+/i, "").split(".");
  if (parts.length !== 3 && parts.length !== 2) return { ok: false, error: "JWT 要是 header.payload.signature 三段（用 . 隔開）" };
  const json = (label: string, seg: string): { ok: true; v: unknown } | { ok: false; error: string } => {
    const d = base64Decode(seg);
    if (!d.ok) return { ok: false, error: `${label}不是有效的 Base64：${d.error}` };
    try {
      return { ok: true, v: JSON.parse(d.text) };
    } catch {
      return { ok: false, error: `${label}解開後不是 JSON` };
    }
  };
  const h = json("header", parts[0]);
  if (!h.ok) return h;
  const p = json("payload", parts[1]);
  if (!p.ok) return p;

  const times: JwtClaimTime[] = [];
  const obj = typeof p.v === "object" && p.v !== null ? (p.v as Record<string, unknown>) : {};
  for (const claim of ["iat", "nbf", "exp"] as const) {
    const v = obj[claim];
    if (typeof v === "number" && Number.isFinite(v)) {
      const ms = v * 1000;
      const d = new Date(ms);
      if (!Number.isNaN(d.getTime())) times.push({ claim, label: CLAIM_LABELS[claim], ms, iso: d.toISOString() });
    }
  }
  const exp = times.find((t) => t.claim === "exp");
  const nbf = times.find((t) => t.claim === "nbf");
  const status = nbf && nbf.ms > now ? "not-yet" : exp ? (exp.ms <= now ? "expired" : "valid") : "no-exp";
  return { ok: true, info: { header: h.v, payload: p.v, hasSignature: parts.length === 3 && parts[2] !== "", times, status } };
}
