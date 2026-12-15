// MQTT over WebSocket broker（lib/mqtt-broker.js）、MQTT 編解碼（lib/mqtt-codec.js）、WebSocket frame（lib/ws-frame.js）。
// 客戶端的封包在這裡用位元組手寫（照規格），不用 mqtt-codec 自己編，免得編解碼兩邊錯得一樣還測不出來；
// WebSocket 客戶端用 Node 內建的 WebSocket（另一份實作），驗證握手、遮罩、子協定。
import http from "node:http";
import net from "node:net";
import type { AddressInfo } from "node:net";
import { setTimeout as sleep } from "node:timers/promises";
import { afterEach, describe, expect, it } from "vitest";
import { createMqttBroker, clientIp } from "./mqtt-broker.js";
import * as mq from "./mqtt-codec.js";
import * as wsf from "./ws-frame.js";

// ── 手寫的客戶端封包（MQTT 3.1.1／5.0 規格的位元組）
const str = (s: string) => {
  const b = Buffer.from(s, "utf8");
  return Buffer.concat([Buffer.from([b.length >> 8, b.length & 0xff]), b]);
};
const pkt = (first: number, body: Buffer) => {
  if (body.length > 127) throw new Error("test helper only does 1-byte remaining length");
  return Buffer.concat([Buffer.from([first, body.length]), body]);
};
/** CONNECT：level 4 或 5，flags 預設只有 clean session */
const connect = (o: { level?: number; flags?: number; keepAlive?: number; clientId?: string; extra?: Buffer } = {}) => {
  const level = o.level ?? 4;
  return pkt(0x10, Buffer.concat([
    str("MQTT"), Buffer.from([level, o.flags ?? 0x02, 0, o.keepAlive ?? 30]),
    level === 5 ? Buffer.from([0]) : Buffer.alloc(0), // 5.0：properties 長度 0
    str(o.clientId ?? "test-client"), o.extra ?? Buffer.alloc(0),
  ]));
};
const subscribe = (id: number, filters: string[], level = 4, opt = 0) =>
  pkt(0x82, Buffer.concat([Buffer.from([0, id]), level === 5 ? Buffer.from([0]) : Buffer.alloc(0), ...filters.map((f) => Buffer.concat([str(f), Buffer.from([opt])]))]));
const PINGREQ = Buffer.from([0xc0, 0x00]);

// ── 測試用的 server 與客戶端
const closers: (() => void)[] = [];
afterEach(() => {
  while (closers.length) closers.pop()!();
});

async function start(opts: Parameters<typeof createMqttBroker>[0] = {}) {
  const broker = createMqttBroker(opts);
  const server = http.createServer((req, res) => {
    if (broker.handleHttp(req, res)) return;
    res.writeHead(404);
    res.end("nope");
  });
  server.on("upgrade", (req, socket, head) => {
    if (broker.matches(req)) return broker.handleUpgrade(req, socket, head);
    socket.destroy();
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const port = (server.address() as AddressInfo).port;
  closers.push(() => {
    broker.close();
    server.closeAllConnections();
    server.close();
  });
  return { broker, port, url: `ws://127.0.0.1:${port}/mqtt` };
}

type Rx = { type: number; flags: number; body: Buffer };
/** Node 內建 WebSocket 當客戶端；收到的位元組丟進 mqtt-codec 的串流解析（只用來切封包） */
function client(url: string, protocols: string | string[] = "mqtt") {
  const sock = new WebSocket(url, protocols);
  sock.binaryType = "arraybuffer";
  const got: Rx[] = [];
  const waiters: (() => void)[] = [];
  let closed = false;
  let closeCode = 0;
  const parser = mq.createPacketParser({ maxPacket: 1 << 20, onPacket: (type, flags, body) => got.push({ type, flags, body: Buffer.from(body) }), onError: () => {} });
  sock.addEventListener("message", (e) => {
    parser.push(Buffer.from(e.data as ArrayBuffer));
    waiters.splice(0).forEach((w) => w());
  });
  sock.addEventListener("close", (e) => {
    closed = true;
    closeCode = e.code;
    waiters.splice(0).forEach((w) => w());
  });
  closers.push(() => sock.close());
  const opened = new Promise<void>((resolve, reject) => {
    sock.addEventListener("open", () => resolve());
    sock.addEventListener("error", () => reject(new Error("ws error")));
  });
  const until = async (cond: () => boolean, ms = 5000) => {
    const end = Date.now() + ms;
    while (!cond()) {
      if (Date.now() > end) throw new Error("timeout");
      await new Promise<void>((r) => {
        waiters.push(r);
        setTimeout(r, 50);
      });
    }
  };
  return {
    sock, got, opened, until,
    send: (b: Buffer) => sock.send(new Uint8Array(b)),
    next: async (type: number) => {
      await until(() => got.some((g) => g.type === type));
      const i = got.findIndex((g) => g.type === type);
      return got.splice(i, 1)[0];
    },
    get closed() {
      return closed;
    },
    get closeCode() {
      return closeCode;
    },
  };
}

async function connected(url: string, level = 4) {
  const c = client(url);
  await c.opened;
  c.send(connect({ level }));
  const ack = await c.next(mq.TYPE.CONNACK);
  return { c, ack };
}

/** PUBLISH 內容：{ topic, payload JSON }（3.1.1 沒有 properties；5.0 有一個 0 長度） */
function readPublish(p: Rx, level = 4) {
  const n = p.body.readUInt16BE(0);
  const topic = p.body.subarray(2, 2 + n).toString("utf8");
  const rest = p.body.subarray(2 + n + (level === 5 ? 1 : 0));
  return { topic, retain: (p.flags & 1) === 1, payload: JSON.parse(rest.toString("utf8")) };
}

describe("mqtt-codec", () => {
  it("剩餘長度：規格表的邊界值", () => {
    const cases: [number, number[]][] = [[0, [0x00]], [127, [0x7f]], [128, [0x80, 0x01]], [16383, [0xff, 0x7f]], [16384, [0x80, 0x80, 0x01]], [2097151, [0xff, 0xff, 0x7f]], [2097152, [0x80, 0x80, 0x80, 0x01]], [268435455, [0xff, 0xff, 0xff, 0x7f]]];
    for (const [n, bytes] of cases) {
      expect([...mq.encodeVarInt(n)]).toEqual(bytes);
      expect(mq.readVarInt(Buffer.from(bytes), 0)).toEqual({ value: n, len: bytes.length });
    }
    expect(() => mq.readVarInt(Buffer.from([0x80, 0x80, 0x80, 0x80, 0x01]), 0)).toThrow();
    expect(mq.readVarInt(Buffer.from([0x80]), 0)).toBeNull(); // 還沒收完
  });

  it("CONNECT 3.1.1：帳密、keep-alive、client id", () => {
    const flags = 0x80 | 0x40 | 0x02;
    const p = connect({ flags, keepAlive: 60, clientId: "app1", extra: Buffer.concat([str("u"), str("pw")]) });
    const d = mq.decodeConnect(p.subarray(2));
    expect(d).toMatchObject({ level: 4, cleanStart: true, will: false, keepAlive: 60, clientId: "app1", username: "u" });
    expect(d.password?.toString()).toBe("pw");
  });

  it("CONNECT：3.1（MQIsdp）、保留位元、3.1.1 只有密碼沒有帳號 → 錯", () => {
    const v31 = pkt(0x10, Buffer.concat([str("MQIsdp"), Buffer.from([3, 2, 0, 30]), str("x")]));
    expect(() => mq.decodeConnect(v31.subarray(2))).toThrow(expect.objectContaining({ code: 0x84 }));
    expect(() => mq.decodeConnect(connect({ flags: 0x03 }).subarray(2))).toThrow(expect.objectContaining({ code: 0x81 }));
    expect(() => mq.decodeConnect(connect({ flags: 0x42, extra: str("pw") }).subarray(2))).toThrow();
  });

  it("PUBLISH 3.1.1 的位元組跟規格一樣", () => {
    expect([...mq.publish(4, "a/b", Buffer.from("hi"), false)]).toEqual([0x30, 7, 0, 3, 0x61, 0x2f, 0x62, 0x68, 0x69]);
    expect([...mq.publish(4, "a/b", Buffer.from("hi"), true)][0]).toBe(0x31);
    expect([...mq.publish(5, "a/b", Buffer.from("hi"), false)]).toEqual([0x30, 8, 0, 3, 0x61, 0x2f, 0x62, 0, 0x68, 0x69]);
  });

  it("主題比對與 filter 檢查", () => {
    expect(mq.topicMatches("kbs/radar/#", "kbs/radar/stats")).toBe(true);
    expect(mq.topicMatches("kbs/radar/#", "kbs/radar")).toBe(true); // # 包含上一層本身
    expect(mq.topicMatches("kbs/radar/+", "kbs/radar/aircraft/new")).toBe(false);
    expect(mq.topicMatches("kbs/radar/+/new", "kbs/radar/aircraft/new")).toBe(true);
    expect(mq.topicMatches("#", "$SYS/x")).toBe(false);
    expect(mq.validFilter("kbs/radar/#")).toBe(true);
    expect(mq.validFilter("kbs/#/x")).toBe(false);
    expect(mq.validFilter("kbs/ra+")).toBe(false);
  });
});

describe("ws-frame", () => {
  it("Sec-WebSocket-Accept：RFC 6455 的範例", () => {
    expect(wsf.acceptKey("dGhlIHNhbXBsZSBub25jZQ==")).toBe("s3pPLMBiTxaQ9kYGzzhZRbK+xOo=");
  });

  it("解析：RFC 6455 §5.7 遮罩的 Hello、分段、一次來半個", () => {
    const got: [number, string][] = [];
    const p = wsf.createFrameParser({ requireMask: true, maxMessage: 100, onMessage: (op, b) => got.push([op, b.toString()]), onError: () => got.push([-1, ""]) });
    const hello = Buffer.from([0x81, 0x85, 0x37, 0xfa, 0x21, 0x3d, 0x7f, 0x9f, 0x4d, 0x51, 0x58]);
    p.push(hello.subarray(0, 4));
    p.push(hello.subarray(4));
    // 分段：第一段 opcode 2 不 FIN、接著 continuation FIN（客戶端一定要遮罩）
    const a = wsf.encodeFrame(2, Buffer.from("ab"), true);
    a[0] &= 0x7f;
    const b = wsf.encodeFrame(0, Buffer.from("cd"), true);
    p.push(Buffer.concat([a, b]));
    expect(got).toEqual([[1, "Hello"], [2, "abcd"]]);
  });

  it("分段太多（一堆 0 byte 的分段）→ 1009", () => {
    const codes: number[] = [];
    const p = wsf.createFrameParser({ requireMask: true, maxMessage: 1000, onMessage: () => {}, onError: (c) => codes.push(c) });
    const first = wsf.encodeFrame(2, Buffer.alloc(0), true);
    first[0] &= 0x7f;
    const cont = wsf.encodeFrame(0, Buffer.alloc(0), true);
    cont[0] &= 0x7f;
    p.push(Buffer.concat([first, ...Array.from({ length: 100 }, () => cont)]));
    expect(codes).toEqual([1009]);
  });

  it("客戶端沒遮罩、超過上限 → 錯誤碼", () => {
    const codes: number[] = [];
    const mk = () => wsf.createFrameParser({ requireMask: true, maxMessage: 10, onMessage: () => {}, onError: (c) => codes.push(c) });
    mk().push(wsf.encodeFrame(2, Buffer.from("x"), false));
    mk().push(wsf.encodeFrame(2, Buffer.alloc(11), true));
    expect(codes).toEqual([1002, 1009]);
  });
});

describe("broker：連線與訂閱", () => {
  it("3.1.1：CONNACK、訂 kbs/radar/# 先拿到 retain 的 status，之後收得到即時發布", async () => {
    const { broker, url } = await start();
    broker.publish("kbs/radar/status", { online: true }, { retain: true });
    const { c, ack } = await connected(url);
    expect([...ack.body]).toEqual([0, 0]);
    c.send(subscribe(7, ["kbs/radar/#"]));
    const sa = await c.next(mq.TYPE.SUBACK);
    expect([...sa.body]).toEqual([0, 7, 0]);
    const r = readPublish(await c.next(mq.TYPE.PUBLISH));
    expect(r).toMatchObject({ topic: "kbs/radar/status", retain: true, payload: { online: true } });
    expect(typeof r.payload.id).toBe("number");
    broker.publish("kbs/radar/stats", { aircraftNow: 3 }, { retain: true });
    const live = readPublish(await c.next(mq.TYPE.PUBLISH));
    expect(live).toMatchObject({ topic: "kbs/radar/stats", retain: false, payload: { aircraftNow: 3 } }); // 3.1.1 即時轉送的 retain 旗標是 0
    c.send(PINGREQ);
    expect((await c.next(mq.TYPE.PINGRESP)).body.length).toBe(0);
    expect(broker.stats()).toMatchObject({ clients: 1, accepted: 1 });
  });

  it("5.0：CONNACK 帶 properties、空 client id 會被指定、SUBACK 有 properties 長度", async () => {
    const { broker, url } = await start();
    const c = client(url);
    await c.opened;
    c.send(connect({ level: 5, clientId: "", keepAlive: 0 }));
    const ack = await c.next(mq.TYPE.CONNACK);
    expect(ack.body[0]).toBe(0);
    expect(ack.body[1]).toBe(0);
    expect(ack.body.includes(Buffer.from("kbs-"))).toBe(true); // Assigned Client Identifier
    expect(ack.body.includes(Buffer.from([0x13, 0, 60]))).toBe(true); // Server Keep Alive 60（客戶端說 0）
    c.send(subscribe(1, ["kbs/radar/stats", "other/x"], 5));
    const sa = await c.next(mq.TYPE.SUBACK);
    expect([...sa.body]).toEqual([0, 1, 0, 0, 0x87]);
    broker.publish("kbs/radar/stats", { n: 1 });
    expect(readPublish(await c.next(mq.TYPE.PUBLISH), 5).payload.n).toBe(1);
  });

  it("只能訂 kbs/radar 底下：#、kbs/#、+/radar/#、$share 都回失敗；沒訂到的不會收到", async () => {
    const { broker, url } = await start();
    const { c } = await connected(url);
    c.send(subscribe(2, ["#", "kbs/#", "+/radar/#", "$share/g/kbs/radar/#", "kbs/radar/khh"]));
    expect([...(await c.next(mq.TYPE.SUBACK)).body]).toEqual([0, 2, 0x80, 0x80, 0x80, 0x80, 0]);
    broker.publish("kbs/other", { x: 1 });
    broker.publish("kbs/radar/stats", { x: 2 });
    broker.publish("kbs/radar/khh", { x: 3 });
    const p = readPublish(await c.next(mq.TYPE.PUBLISH));
    expect(p).toMatchObject({ topic: "kbs/radar/khh", payload: { x: 3 } });
    await sleep(100);
    expect(c.got.filter((g) => g.type === mq.TYPE.PUBLISH)).toHaveLength(0);
  });

  it("客戶端 PUBLISH 會被斷線，其他訂閱的人收不到", async () => {
    const { broker, url } = await start();
    const watcher = (await connected(url)).c;
    watcher.send(subscribe(1, ["kbs/radar/#"]));
    await watcher.next(mq.TYPE.SUBACK);
    const { c } = await connected(url);
    c.send(pkt(0x30, Buffer.concat([str("kbs/radar/emergency"), Buffer.from('{"fake":1}')])));
    await c.until(() => c.closed);
    await sleep(100);
    expect(watcher.got.filter((g) => g.type === mq.TYPE.PUBLISH)).toHaveLength(0);
    expect(broker.stats().rejected["客戶端想發布"]).toBe(1);
  });

  it("CONNECT 帶 Will（等於發布）→ CONNACK 5 後斷線", async () => {
    const { url } = await start();
    const c = client(url);
    await c.opened;
    c.send(connect({ flags: 0x06, extra: Buffer.concat([str("kbs/radar/status"), str("x")]) }));
    expect([...(await c.next(mq.TYPE.CONNACK)).body]).toEqual([0, 5]);
    await c.until(() => c.closed);
  });

  it("要帳密時：錯的 CONNACK 4、對的 0", async () => {
    const { url } = await start({ username: "app", password: "s3cret" });
    const bad = client(url);
    await bad.opened;
    bad.send(connect({ flags: 0xc2, extra: Buffer.concat([str("app"), str("nope")]) }));
    expect([...(await bad.next(mq.TYPE.CONNACK)).body]).toEqual([0, 4]);
    const good = client(url);
    await good.opened;
    good.send(connect({ flags: 0xc2, extra: Buffer.concat([str("app"), str("s3cret")]) }));
    expect([...(await good.next(mq.TYPE.CONNACK)).body]).toEqual([0, 0]);
  });

  it("第一個封包不是 CONNECT、封包太大 → 斷線", async () => {
    const { url } = await start({ maxPacket: 64 });
    const a = client(url);
    await a.opened;
    a.send(subscribe(1, ["kbs/radar/#"]));
    await a.until(() => a.closed);
    const b = (await connected(url)).c;
    b.send(Buffer.concat([Buffer.from([0x82, 0x80, 0x01]), Buffer.alloc(128)])); // 剩餘長度 128 > 64
    await b.until(() => b.closed);
  });
});

describe("broker：上限", () => {
  /** 原始 TCP 送升級請求，回第一行狀態 */
  async function rawUpgrade(port: number, extra = "", path = "/mqtt") {
    return new Promise<string>((resolve) => {
      const s = net.connect(port, "127.0.0.1", () =>
        s.write(`GET ${path} HTTP/1.1\r\nHost: x\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\nSec-WebSocket-Protocol: mqtt\r\n${extra}\r\n`),
      );
      let data = "";
      s.on("data", (d) => {
        data += d.toString("latin1");
        if (data.includes("\r\n")) {
          resolve(data.split("\r\n")[0]); // socket 留到測試結束才關（關早了連線數會掉回去，測不到上限）
        }
      });
      s.on("error", () => resolve("error"));
      closers.push(() => s.destroy());
    });
  }

  it("每個 IP 同時連線數、總連線數", async () => {
    const { port, url } = await start({ maxPerIp: 2, maxConn: 3 });
    await connected(url);
    await connected(url);
    expect(await rawUpgrade(port)).toBe("HTTP/1.1 429 Too Many Requests");
    // 經過 cloudflared（本機進來、帶 cf-connecting-ip）的算 Cloudflare 給的 IP
    expect(await rawUpgrade(port, "CF-Connecting-IP: 203.0.113.9\r\n")).toBe("HTTP/1.1 101 Switching Protocols");
    expect(await rawUpgrade(port, "CF-Connecting-IP: 203.0.113.10\r\n")).toBe("HTTP/1.1 503 Service Unavailable");
  });

  it("每個 IP 一分鐘內的新連線次數", async () => {
    const { port } = await start({ ratePerIp: 3 });
    const r = [];
    for (let i = 0; i < 4; i++) r.push(await rawUpgrade(port, "CF-Connecting-IP: 198.51.100.1\r\n"));
    expect(r.slice(0, 3).every((x) => x.includes("101"))).toBe(true);
    expect(r[3]).toBe("HTTP/1.1 429 Too Many Requests");
  });

  it("握手不合格（沒有 Sec-WebSocket-Key、子協定不是 mqtt）→ 400", async () => {
    const { port } = await start();
    const res = await new Promise<string>((resolve) => {
      const req = http.request({ port, host: "127.0.0.1", path: "/mqtt", headers: { Connection: "Upgrade", Upgrade: "websocket", "Sec-WebSocket-Version": "13" } });
      req.on("response", (r) => resolve(String(r.statusCode)));
      req.on("upgrade", () => resolve("101"));
      req.on("error", () => resolve("error"));
      req.end();
    });
    expect(res).toBe("400");
    const c = new WebSocket(`ws://127.0.0.1:${port}/mqtt`, "chat");
    const err = await new Promise((r) => c.addEventListener("error", () => r("error")));
    expect(err).toBe("error");
  });

  it("連上後一直不送 CONNECT → 時間到斷線", async () => {
    const { url } = await start({ connectTimeoutMs: 150 });
    const c = client(url);
    await c.opened;
    await c.until(() => c.closed, 3000);
  });

  it("clientIp：只有本機進來的才信 cf-connecting-ip", () => {
    const req = (addr: string, cf?: string) => ({ socket: { remoteAddress: addr }, headers: cf ? { "cf-connecting-ip": cf } : {} }) as unknown as http.IncomingMessage;
    expect(clientIp(req("127.0.0.1", "203.0.113.1"))).toBe("203.0.113.1");
    expect(clientIp(req("192.168.50.20", "203.0.113.1"))).toBe("192.168.50.20");
    expect(clientIp(req("::1"))).toBe("::1");
  });
});

describe("broker：HTTP", () => {
  it("GET /mqtt/recent：retain 的最新一份＋事件（since 之後的）；GET /mqtt 回 426；其他路徑不處理", async () => {
    const { broker, port } = await start();
    broker.publish("kbs/radar/status", { online: true }, { retain: true });
    const a = broker.publish("kbs/radar/aircraft/new", { callsign: "CAL123" });
    broker.publish("kbs/radar/aircraft/new", { callsign: "EVA8" });
    const j = await (await fetch(`http://127.0.0.1:${port}/mqtt/recent?since=${a.id}`)).json();
    expect(j.retained["kbs/radar/status"]).toMatchObject({ online: true });
    expect(j.events.map((e: { payload: { callsign: string } }) => e.payload.callsign)).toEqual(["EVA8"]);
    const r = await fetch(`http://127.0.0.1:${port}/mqtt`);
    expect(r.status).toBe(426);
    expect((await fetch(`http://127.0.0.1:${port}/mqtt/x`)).status).toBe(404);
    expect((await fetch(`http://127.0.0.1:${port}/mqtt/recent`, { method: "POST" })).status).toBe(405);
  });

  it("設了帳密：/mqtt/recent 也要同一組（HTTP Basic）", async () => {
    const { port } = await start({ username: "app", password: "s3cret" });
    const url = `http://127.0.0.1:${port}/mqtt/recent`;
    const basic = (s: string) => ({ Authorization: `Basic ${Buffer.from(s).toString("base64")}` });
    expect((await fetch(url)).status).toBe(401);
    expect((await fetch(url, { headers: basic("app:nope") })).status).toBe(401);
    expect((await fetch(url, { headers: basic("app:s3cret") })).status).toBe(200);
  });

  it("HTTP 帳密錯太多次（每個 IP 一分鐘 ratePerIp 次）→ 429，連對的也先擋", async () => {
    const { port } = await start({ username: "app", password: "s3cret", ratePerIp: 3 });
    const url = `http://127.0.0.1:${port}/mqtt/recent`;
    const basic = (s: string) => ({ Authorization: `Basic ${Buffer.from(s).toString("base64")}` });
    for (let i = 0; i < 3; i++) expect((await fetch(url, { headers: basic(`app:guess${i}`) })).status).toBe(401);
    expect((await fetch(url, { headers: basic("app:guess9") })).status).toBe(429);
    expect((await fetch(url, { headers: basic("app:s3cret") })).status).toBe(429);
    // 別的 IP（經 cloudflared）不受影響
    expect((await fetch(url, { headers: { ...basic("app:s3cret"), "CF-Connecting-IP": "203.0.113.7" } })).status).toBe(200);
  });
});
