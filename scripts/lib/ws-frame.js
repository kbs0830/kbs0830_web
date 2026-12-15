// @ts-check
// WebSocket（RFC 6455）的最小實作：伺服器端握手＋收送 frame，給 MQTT over WebSocket（lib/mqtt-broker.js）用（2026-12-15）。
//
// 為什麼自己寫、不裝 ws／aedes：新套件要使用者在 worktree 產生 lockfile、部署時停站安裝，而且 worktree／test-server 用的是
// 正式站那份 node_modules，推上去之前測不到（kbs-testing「套件」那條；kbs-integrations parts/15.md Sentry 也是同樣理由自己寫）。
// 這裡只需要「二進位訊息、伺服器不分段送、收得到分段」，不做壓縮擴充（permessage-deflate）。
//
// 客戶端那半（createClientFrame）給 scripts/mqtt-bench.mjs 跟單元測試用：客戶端送出的 frame 一定要遮罩（mask）。
"use strict";

const crypto = require("node:crypto");

const GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";
const MAX_FRAGMENTS = 64; // 一則訊息最多幾段（MQTT 客戶端實際上不分段）

/** Sec-WebSocket-Accept＝base64(sha1(key + GUID)) @param {string} key */
function acceptKey(key) {
  return crypto.createHash("sha1").update(key + GUID).digest("base64");
}

/**
 * 檢查升級請求，回 { ok: true, accept, protocol } 或 { ok: false, status, reason }
 * @param {{ method?: string, headers: Record<string, string | string[] | undefined> }} req
 * @param {string[]} protocols 伺服器支援的子協定（照偏好排序）；客戶端沒送就不回 Sec-WebSocket-Protocol
 */
function checkUpgrade(req, protocols) {
  const h = req.headers;
  const one = (/** @type {string} */ k) => {
    const v = h[k];
    return Array.isArray(v) ? v.join(",") : String(v ?? "");
  };
  if (req.method !== "GET") return { ok: false, status: 405, reason: "method" };
  if (one("upgrade").toLowerCase() !== "websocket") return { ok: false, status: 400, reason: "upgrade header" };
  if (one("sec-websocket-version").trim() !== "13") return { ok: false, status: 426, reason: "version" };
  const key = one("sec-websocket-key").trim();
  if (!/^[A-Za-z0-9+/]{22}==$/.test(key)) return { ok: false, status: 400, reason: "key" };
  const offered = one("sec-websocket-protocol")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  let protocol = "";
  if (offered.length) {
    protocol = protocols.find((p) => offered.includes(p)) || "";
    if (!protocol) return { ok: false, status: 400, reason: "subprotocol" };
  }
  return { ok: true, accept: acceptKey(key), protocol };
}

/** 101 回應的原始文字 @param {string} accept @param {string} protocol */
function handshakeResponse(accept, protocol) {
  return (
    "HTTP/1.1 101 Switching Protocols\r\n" +
    "Upgrade: websocket\r\n" +
    "Connection: Upgrade\r\n" +
    `Sec-WebSocket-Accept: ${accept}\r\n` +
    (protocol ? `Sec-WebSocket-Protocol: ${protocol}\r\n` : "") +
    "\r\n"
  );
}

/** 拒絕升級的原始 HTTP 回應（之後斷線） @param {number} status @param {string} [text] */
function rejectResponse(status, text = "") {
  const reasons = /** @type {Record<number, string>} */ ({ 400: "Bad Request", 401: "Unauthorized", 403: "Forbidden", 404: "Not Found", 405: "Method Not Allowed", 426: "Upgrade Required", 429: "Too Many Requests", 503: "Service Unavailable" });
  const body = Buffer.from(text, "utf8");
  return (
    `HTTP/1.1 ${status} ${reasons[status] || "Error"}\r\n` +
    (status === 426 ? "Sec-WebSocket-Version: 13\r\n" : "") +
    (status === 429 || status === 503 ? "Retry-After: 30\r\n" : "") +
    `Content-Type: text/plain; charset=utf-8\r\nContent-Length: ${body.length}\r\nConnection: close\r\n\r\n${text}`
  );
}

/**
 * 組一個 frame。伺服器送的不遮罩；客戶端送的要遮罩（mask=true）
 * @param {number} opcode 1 text、2 binary、8 close、9 ping、10 pong
 * @param {Buffer} payload @param {boolean} [mask]
 */
function encodeFrame(opcode, payload, mask = false) {
  const len = payload.length;
  const ext = len < 126 ? 0 : len < 65536 ? 2 : 8;
  const head = Buffer.alloc(2 + ext + (mask ? 4 : 0));
  head[0] = 0x80 | opcode; // FIN＋opcode
  head[1] = (mask ? 0x80 : 0) | (ext === 0 ? len : ext === 2 ? 126 : 127);
  if (ext === 2) head.writeUInt16BE(len, 2);
  else if (ext === 8) head.writeBigUInt64BE(BigInt(len), 2);
  if (!mask) return Buffer.concat([head, payload]);
  const key = crypto.randomBytes(4);
  key.copy(head, 2 + ext);
  const body = Buffer.allocUnsafe(len);
  for (let i = 0; i < len; i++) body[i] = payload[i] ^ key[i & 3];
  return Buffer.concat([head, body]);
}

/** close frame（狀態碼＋原因） @param {number} code @param {string} [reason] @param {boolean} [mask] */
function closeFrame(code, reason = "", mask = false) {
  const r = Buffer.from(reason, "utf8").subarray(0, 120);
  const p = Buffer.alloc(2 + r.length);
  p.writeUInt16BE(code, 0);
  r.copy(p, 2);
  return encodeFrame(8, p, mask);
}

/**
 * 收 frame 的解析器（串流：資料可能一次來半個 frame，也可能一次好幾個）。
 * onMessage(opcode, payload)：完整訊息（分段的已經接好；控制 frame 照到達順序）。
 * onError(code, reason)：協定錯誤，呼叫端應該送 close(code) 後斷線。
 * @param {{ requireMask: boolean, maxMessage: number, onMessage: (opcode: number, payload: Buffer) => void, onError: (code: number, reason: string) => void }} p
 */
function createFrameParser({ requireMask, maxMessage, onMessage, onError }) {
  /** @type {Buffer} */
  let buf = Buffer.alloc(0);
  /** @type {Buffer[]} */
  let parts = [];
  let partsLen = 0;
  let partsOp = 0;
  let dead = false;

  /** @param {number} code @param {string} reason */
  const fail = (code, reason) => {
    dead = true;
    buf = Buffer.alloc(0);
    parts = [];
    onError(code, reason);
  };

  /** @param {Buffer} chunk */
  function push(chunk) {
    if (dead) return;
    buf = buf.length ? Buffer.concat([buf, chunk]) : chunk;
    // 未完成的 frame 不能無限累積（長度欄位說很大但資料慢慢來）：下面一讀到長度就先擋
    while (!dead && buf.length >= 2) {
      const b0 = buf[0];
      const b1 = buf[1];
      if (b0 & 0x70) return fail(1002, "rsv bits");
      const fin = (b0 & 0x80) !== 0;
      const opcode = b0 & 0x0f;
      const masked = (b1 & 0x80) !== 0;
      if (requireMask && !masked) return fail(1002, "unmasked client frame");
      let len = b1 & 0x7f;
      let off = 2;
      if (len === 126) {
        if (buf.length < 4) return;
        len = buf.readUInt16BE(2);
        off = 4;
      } else if (len === 127) {
        if (buf.length < 10) return;
        const big = buf.readBigUInt64BE(2);
        if (big > BigInt(maxMessage)) return fail(1009, "too big");
        len = Number(big);
        off = 10;
      }
      const control = opcode >= 8;
      if (control && (len > 125 || !fin)) return fail(1002, "bad control frame");
      if (!control && partsLen + len > maxMessage) return fail(1009, "too big");
      if (![0, 1, 2, 8, 9, 10].includes(opcode)) return fail(1002, "opcode");
      const need = off + (masked ? 4 : 0) + len;
      if (buf.length < need) return;
      let payload = buf.subarray(off + (masked ? 4 : 0), need);
      if (masked) {
        const key = buf.subarray(off, off + 4);
        const out = Buffer.allocUnsafe(len);
        for (let i = 0; i < len; i++) out[i] = payload[i] ^ key[i & 3];
        payload = out;
      } else {
        payload = Buffer.from(payload);
      }
      buf = buf.subarray(need);
      if (control) {
        onMessage(opcode, payload);
        continue;
      }
      if (opcode === 0) {
        if (!partsOp) return fail(1002, "continuation without start");
      } else {
        if (partsOp) return fail(1002, "new message inside fragmented one");
        partsOp = opcode;
      }
      // 分段數也要有上限：一堆 0 byte 的分段不會讓 partsLen 變大，但 parts 陣列會一直長（2026-12-15 安全審查）
      if (parts.length >= MAX_FRAGMENTS) return fail(1009, "too many fragments");
      parts.push(payload);
      partsLen += payload.length;
      if (fin) {
        const op = partsOp;
        const msg = parts.length === 1 ? parts[0] : Buffer.concat(parts, partsLen);
        parts = [];
        partsLen = 0;
        partsOp = 0;
        onMessage(op, msg);
      }
    }
  }
  return { push };
}

module.exports = { GUID, acceptKey, checkUpgrade, handshakeResponse, rejectResponse, encodeFrame, closeFrame, createFrameParser };
