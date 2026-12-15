// @ts-check
// MQTT 封包編解碼（3.1.1＝協定等級 4、5.0＝等級 5），只做「只能訂閱、QoS 0」的 broker 用得到的部分（2026-12-15，lib/mqtt-broker.js）。
//
// 收（客戶端 → 伺服器）：CONNECT、SUBSCRIBE、UNSUBSCRIBE、PINGREQ、DISCONNECT 會解析；其他（PUBLISH、PUBACK…）只認類型，由 broker 決定斷線。
// 送（伺服器 → 客戶端）：CONNACK、SUBACK、UNSUBACK、PUBLISH（QoS 0）、PINGRESP、DISCONNECT（只有 5.0 有）。
// 5.0 的 properties：收到的一律略過（不需要），送出去的只有 CONNACK 告訴客戶端「這台只有 QoS 0、沒有共享訂閱…」。
// 規格：https://docs.oasis-open.org/mqtt/mqtt/v3.1.1/ 、 https://docs.oasis-open.org/mqtt/mqtt/v5.0/
"use strict";

const TYPE = /** @type {const} */ ({
  CONNECT: 1, CONNACK: 2, PUBLISH: 3, PUBACK: 4, PUBREC: 5, PUBREL: 6, PUBCOMP: 7,
  SUBSCRIBE: 8, SUBACK: 9, UNSUBSCRIBE: 10, UNSUBACK: 11, PINGREQ: 12, PINGRESP: 13, DISCONNECT: 14, AUTH: 15,
});

/** 解析失敗：code 是 5.0 的原因碼（0x81 封包格式錯、0x82 協定錯誤…），broker 拿來決定回什麼 */
class MqttError extends Error {
  /** @param {number} code @param {string} message */
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

const utf8 = new TextDecoder("utf-8", { fatal: true });

/** 剩餘長度（variable byte integer）：最多 4 個 byte。回 { value, len }；資料不夠回 null @param {Buffer} buf @param {number} off */
function readVarInt(buf, off) {
  let value = 0;
  let mul = 1;
  for (let i = 0; i < 4; i++) {
    if (off + i >= buf.length) return null;
    const b = buf[off + i];
    value += (b & 0x7f) * mul;
    if (!(b & 0x80)) return { value, len: i + 1 };
    mul *= 128;
  }
  throw new MqttError(0x81, "remaining length over 4 bytes");
}

/** @param {number} n */
function encodeVarInt(n) {
  const out = [];
  do {
    let b = n % 128;
    n = Math.floor(n / 128);
    if (n > 0) b |= 0x80;
    out.push(b);
  } while (n > 0);
  return Buffer.from(out);
}

/** 讀封包內容的游標（越界一律丟 MqttError 0x81） */
class Reader {
  /** @param {Buffer} buf */
  constructor(buf) {
    this.buf = buf;
    this.off = 0;
  }
  /** @param {number} n */
  need(n) {
    if (this.off + n > this.buf.length) throw new MqttError(0x81, "packet too short");
  }
  u8() {
    this.need(1);
    return this.buf[this.off++];
  }
  u16() {
    this.need(2);
    const v = this.buf.readUInt16BE(this.off);
    this.off += 2;
    return v;
  }
  bin() {
    const n = this.u16();
    this.need(n);
    const v = this.buf.subarray(this.off, this.off + n);
    this.off += n;
    return v;
  }
  /** MQTT 字串：合法 UTF-8、不能有 U+0000 */
  str() {
    let s;
    try {
      s = utf8.decode(this.bin());
    } catch {
      throw new MqttError(0x81, "invalid utf-8");
    }
    if (s.includes("\u0000")) throw new MqttError(0x81, "NUL in string");
    return s;
  }
  /** 5.0 properties：整段略過 */
  skipProps() {
    const v = readVarInt(this.buf, this.off);
    if (!v) throw new MqttError(0x81, "properties length");
    this.off += v.len;
    this.need(v.value);
    this.off += v.value;
  }
  left() {
    return this.buf.length - this.off;
  }
}

/**
 * CONNECT。協定等級不支援（不是 4／5）時丟 MqttError(0x84)，broker 用 3.1.1 格式回 CONNACK 1
 * @param {Buffer} body
 */
function decodeConnect(body) {
  const r = new Reader(body);
  const name = r.str();
  const level = r.u8();
  if (!((name === "MQTT" && (level === 4 || level === 5)) || (name === "MQIsdp" && level === 3))) throw new MqttError(0x84, `protocol ${name} ${level}`);
  if (level === 3) throw new MqttError(0x84, "MQTT 3.1 not supported");
  const flags = r.u8();
  if (flags & 0x01) throw new MqttError(0x81, "reserved connect flag");
  const cleanStart = (flags & 0x02) !== 0;
  const will = (flags & 0x04) !== 0;
  const willQos = (flags >> 3) & 0x03;
  const hasPass = (flags & 0x40) !== 0;
  const hasUser = (flags & 0x80) !== 0;
  if (!will && (willQos || flags & 0x20)) throw new MqttError(0x81, "will flags without will");
  if (willQos === 3) throw new MqttError(0x81, "will qos 3");
  if (level === 4 && hasPass && !hasUser) throw new MqttError(0x81, "password without username");
  const keepAlive = r.u16();
  if (level === 5) r.skipProps();
  const clientId = r.str();
  if (will) {
    if (level === 5) r.skipProps();
    r.str(); // will topic
    r.bin(); // will payload
  }
  const username = hasUser ? r.str() : undefined;
  const password = hasPass ? r.bin() : undefined;
  if (r.left()) throw new MqttError(0x81, "trailing bytes in CONNECT");
  return { level, cleanStart, will, keepAlive, clientId, username, password };
}

/** SUBSCRIBE：{ id, subs: [{ filter, qos, rh, rap }] }（rh＝5.0 retain handling、rap＝retain as published） @param {Buffer} body @param {number} level */
function decodeSubscribe(body, level) {
  const r = new Reader(body);
  const id = r.u16();
  if (!id) throw new MqttError(0x81, "packet id 0");
  if (level === 5) r.skipProps();
  const subs = [];
  while (r.left()) {
    const filter = r.str();
    const o = r.u8();
    if (level === 4 ? o & 0xfc : o & 0xc0) throw new MqttError(0x81, "reserved subscription option bits");
    const qos = o & 0x03;
    const rh = (o >> 4) & 0x03;
    if (qos === 3 || rh === 3) throw new MqttError(0x81, "bad subscription options");
    subs.push({ filter, qos, rh: level === 5 ? rh : 0, rap: level === 5 && (o & 0x08) !== 0 });
  }
  if (!subs.length) throw new MqttError(0x82, "SUBSCRIBE without filters");
  return { id, subs };
}

/** UNSUBSCRIBE：{ id, filters } @param {Buffer} body @param {number} level */
function decodeUnsubscribe(body, level) {
  const r = new Reader(body);
  const id = r.u16();
  if (!id) throw new MqttError(0x81, "packet id 0");
  if (level === 5) r.skipProps();
  const filters = [];
  while (r.left()) filters.push(r.str());
  if (!filters.length) throw new MqttError(0x82, "UNSUBSCRIBE without filters");
  return { id, filters };
}

/** 固定標頭＋剩餘長度＋內容 @param {number} type @param {number} flags @param {Buffer} body */
function packet(type, flags, body) {
  return Buffer.concat([Buffer.from([(type << 4) | flags]), encodeVarInt(body.length), body]);
}

/** @param {string} s */
function encStr(s) {
  const b = Buffer.from(s, "utf8");
  const len = Buffer.alloc(2);
  len.writeUInt16BE(b.length);
  return Buffer.concat([len, b]);
}

/** 5.0 properties：[[id, 值]]，值是 byte（number）、四 byte 整數（{ u32 }）、兩 byte（{ u16 }）或字串 @param {Array<[number, number | string | { u16: number } | { u32: number }]>} props */
function encProps(props) {
  const parts = [];
  for (const [id, v] of props) {
    parts.push(Buffer.from([id]));
    if (typeof v === "number") parts.push(Buffer.from([v]));
    else if (typeof v === "string") parts.push(encStr(v));
    else if ("u16" in v) {
      const b = Buffer.alloc(2);
      b.writeUInt16BE(v.u16);
      parts.push(b);
    } else {
      const b = Buffer.alloc(4);
      b.writeUInt32BE(v.u32);
      parts.push(b);
    }
  }
  const body = Buffer.concat(parts);
  return Buffer.concat([encodeVarInt(body.length), body]);
}

/**
 * CONNACK。3.1.1：code 是回傳碼（0 成功、1 協定版本、2 client id、4 帳密、5 沒權限）；5.0：原因碼（0、0x84、0x85、0x86、0x87…）
 * @param {number} level @param {number} code @param {{ assignedId?: string, serverKeepAlive?: number, maxPacket?: number }} [o]
 */
function connack(level, code, o = {}) {
  if (level !== 5) return packet(TYPE.CONNACK, 0, Buffer.from([0, code]));
  /** @type {Array<[number, number | string | { u16: number } | { u32: number }]>} */
  const props = [];
  if (code === 0) {
    props.push([0x24, 0]); // Maximum QoS 0
    props.push([0x25, 1]); // Retain Available
    props.push([0x28, 1]); // Wildcard Subscription Available
    props.push([0x29, 0]); // Subscription Identifiers Available：沒有
    props.push([0x2a, 0]); // Shared Subscription Available：沒有
    props.push([0x22, { u16: 0 }]); // Topic Alias Maximum 0
    if (o.maxPacket) props.push([0x27, { u32: o.maxPacket }]); // 伺服器願意收的最大封包
    if (o.serverKeepAlive !== undefined) props.push([0x13, { u16: o.serverKeepAlive }]);
    if (o.assignedId) props.push([0x12, o.assignedId]);
  }
  return packet(TYPE.CONNACK, 0, Buffer.concat([Buffer.from([0, code]), encProps(props)]));
}

/** SUBACK：codes 每個訂閱一個（0＝給 QoS 0；失敗 3.1.1 是 0x80、5.0 是原因碼） @param {number} level @param {number} id @param {number[]} codes */
function suback(level, id, codes) {
  const head = Buffer.alloc(2);
  head.writeUInt16BE(id);
  return packet(TYPE.SUBACK, 0, Buffer.concat([head, level === 5 ? encProps([]) : Buffer.alloc(0), Buffer.from(codes)]));
}

/** UNSUBACK：3.1.1 只有封包 id；5.0 每個 filter 一個原因碼（0 成功、0x11 本來就沒訂） @param {number} level @param {number} id @param {number[]} codes */
function unsuback(level, id, codes) {
  const head = Buffer.alloc(2);
  head.writeUInt16BE(id);
  if (level !== 5) return packet(TYPE.UNSUBACK, 0, head);
  return packet(TYPE.UNSUBACK, 0, Buffer.concat([head, encProps([]), Buffer.from(codes)]));
}

/** PUBLISH（QoS 0，沒有封包 id） @param {number} level @param {string} topic @param {Buffer} payload @param {boolean} retain */
function publish(level, topic, payload, retain) {
  return packet(TYPE.PUBLISH, retain ? 1 : 0, Buffer.concat([encStr(topic), level === 5 ? encProps([]) : Buffer.alloc(0), payload]));
}

const PINGRESP = Buffer.from([0xd0, 0x00]);

/** 5.0 的伺服器端 DISCONNECT（3.1.1 沒有，直接斷線） @param {number} reason */
function disconnect(reason) {
  return packet(TYPE.DISCONNECT, 0, Buffer.from([reason, 0]));
}

/**
 * 封包串流解析：資料可能一次來半個封包，也可能好幾個。剩餘長度超過 maxPacket 立刻 onError（不等資料收完）
 * @param {{ maxPacket: number, onPacket: (type: number, flags: number, body: Buffer) => void, onError: (e: MqttError) => void }} p
 */
function createPacketParser({ maxPacket, onPacket, onError }) {
  /** @type {Buffer} */
  let buf = Buffer.alloc(0);
  let dead = false;
  /** @param {Buffer} chunk */
  function push(chunk) {
    if (dead) return;
    buf = buf.length ? Buffer.concat([buf, chunk]) : chunk;
    try {
      while (!dead && buf.length >= 2) {
        const v = readVarInt(buf, 1);
        if (!v) return;
        if (v.value + 1 + v.len > maxPacket) throw new MqttError(0x95, "packet too large");
        const total = 1 + v.len + v.value;
        if (buf.length < total) return;
        const type = buf[0] >> 4;
        const flags = buf[0] & 0x0f;
        const body = buf.subarray(1 + v.len, total);
        buf = buf.subarray(total);
        onPacket(type, flags, body);
      }
    } catch (e) {
      dead = true;
      buf = Buffer.alloc(0);
      onError(e instanceof MqttError ? e : new MqttError(0x83, String(e && /** @type {any} */ (e).message)));
    }
  }
  return { push };
}

// ── 主題（topic）規則 ──────────────────────────────────────────

/** 訂閱用的 filter 合不合法（+ 佔整層、# 只能在最後一層且獨佔一層） @param {string} f */
function validFilter(f) {
  if (!f || f.length > 256) return false;
  const lv = f.split("/");
  return lv.every((l, i) => (l.includes("+") ? l === "+" : true) && (l.includes("#") ? l === "#" && i === lv.length - 1 : true));
}

/** 發布用的 topic：不能有萬用字元 @param {string} t */
function validTopic(t) {
  return Boolean(t) && t.length <= 256 && !t.includes("+") && !t.includes("#");
}

/** filter 有沒有比對到 topic @param {string} filter @param {string} topic */
function topicMatches(filter, topic) {
  const f = filter.split("/");
  const t = topic.split("/");
  if (t[0].startsWith("$") && (f[0] === "+" || f[0] === "#")) return false; // $ 開頭的系統主題不吃萬用字元（規格 4.7.2）
  for (let i = 0; i < f.length; i++) {
    if (f[i] === "#") return true;
    if (i >= t.length) return false;
    if (f[i] !== "+" && f[i] !== t[i]) return false;
  }
  return f.length === t.length;
}

/** 5.0 的 Client ID 沒給時要伺服器指定一個 */
function randomClientId() {
  return `kbs-${require("node:crypto").randomBytes(6).toString("hex")}`;
}

module.exports = {
  TYPE, MqttError, readVarInt, encodeVarInt, decodeConnect, decodeSubscribe, decodeUnsubscribe,
  connack, suback, unsuback, publish, PINGRESP, disconnect, createPacketParser, validFilter, validTopic, topicMatches, randomClientId, encStr, packet,
};
