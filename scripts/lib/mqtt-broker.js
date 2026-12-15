// @ts-check
// 只能訂閱的 MQTT over WebSocket broker（2026-12-15，期末專題：自家雷達事件推播給 Android App；待辦「MQTT over WebSocket 推播」）。
//
// 掛在哪：scripts/server.js（前門）的 HTTP upgrade，路徑 /mqtt。前門部署換 Next 槽時不重啟，App 的連線不會因為部署斷掉
// （前門自己的程式改了才會重啟一次，見 kbs-ops parts/03.md「前門自己的程式不會跟著換」）。外面經 Cloudflare Tunnel → wss://kbs0830.com/mqtt，
// 不開新 port、不加 Windows 服務。環境變數 MQTT_ENABLED=1 才會載入這支；沒開時 /mqtt 跟以前一樣（一般請求 404、WebSocket 426）。
//
// 發布者只有前門自己（lib/radar-mqtt.js 從雷達輪詢發事件）：外面的連線
//   - 只能訂閱 kbs/radar 底下（kbs/radar/# 之類），其他 filter 的 SUBACK 回失敗；
//   - 送 PUBLISH（含 CONNECT 帶 Will）一律拒絕／斷線；
//   - 總連線數、每個 IP 同時連線數、每個 IP 每分鐘新連線數、封包大小、訂閱數、送不出去的緩衝都有上限。
// 只做 QoS 0（推播即時事件，掉了就等下一筆；retain 的 status／stats 重連時會再拿到最新一份）。協定 3.1.1 跟 5.0 都收。
// 帳密（選用）：.env.local 設 MQTT_USERNAME＋MQTT_PASSWORD 才要求；沒設＝匿名可訂（資料本來就是公開的）。
//
// 另外給「HTTP 輪詢」對照組一個同樣內容的 GET /mqtt/recent（期末實驗 D：同一批事件，輪詢 vs 推播；scripts/mqtt-bench.mjs）。
"use strict";

const crypto = require("node:crypto");
const ws = require("./ws-frame");
const mq = require("./mqtt-codec");

const PROTOCOLS = ["mqtt", "mqttv3.1"];

/** 經過 cloudflared 的連線（本機 loopback 進來、帶 cf-connecting-ip）用 Cloudflare 給的訪客 IP；其他用 socket 的對端位址 @param {import("node:http").IncomingMessage} req */
function clientIp(req) {
  const peer = (req.socket && req.socket.remoteAddress) || "";
  const loop = peer === "127.0.0.1" || peer === "::1" || peer === "::ffff:127.0.0.1";
  const cf = req.headers["cf-connecting-ip"];
  return loop && typeof cf === "string" && cf.length <= 64 ? cf : peer || "?";
}

/** 字串等長比較（帳密） @param {string | Buffer | undefined} a @param {string} b */
function sameSecret(a, b) {
  if (a === undefined) return false;
  const h = (/** @type {string | Buffer} */ v) => crypto.createHash("sha256").update(v).digest();
  return crypto.timingSafeEqual(h(a), h(b));
}

/**
 * @typedef {{ filter: string, rh: number, rap: boolean }} Sub
 * @typedef {{ id: number, ip: string, socket: import("node:stream").Duplex, level: number, connected: boolean, closed: boolean,
 *   subs: Map<string, Sub>, lastIn: number, idleMs: number, since: number, out: number }} Client
 */

/**
 * @param {{
 *   log?: (line: string) => void,
 *   path?: string, prefix?: string,
 *   maxConn?: number, maxPerIp?: number, ratePerIp?: number, maxPacket?: number, maxSubs?: number,
 *   connectTimeoutMs?: number, maxBuffered?: number, recentMax?: number,
 *   username?: string, password?: string, now?: () => number,
 * }} [opts]
 */
function createMqttBroker(opts = {}) {
  const log = opts.log || (() => {});
  const wsPath = opts.path || "/mqtt";
  const prefix = (opts.prefix || "kbs/radar").split("/");
  const maxConn = opts.maxConn ?? 200;
  const maxPerIp = opts.maxPerIp ?? 10;
  const ratePerIp = opts.ratePerIp ?? 30; // 每個 IP 每分鐘最多幾次新連線（含被拒的）
  const maxPacket = opts.maxPacket ?? 4096; // 客戶端只會送 CONNECT／SUBSCRIBE／PING，4 KB 很夠
  const maxSubs = opts.maxSubs ?? 16;
  const connectTimeoutMs = opts.connectTimeoutMs ?? 10_000;
  const maxBuffered = opts.maxBuffered ?? 256 * 1024; // 送不出去積這麼多就斷（慢的客戶端不能吃光記憶體）
  const recentMax = opts.recentMax ?? 100;
  const now = opts.now || Date.now;
  const auth = opts.username && opts.password ? { username: opts.username, password: opts.password } : null;

  /** @type {Set<Client>} */
  const clients = new Set();
  /** @type {Map<string, number>} */
  const perIp = new Map();
  /** @type {Map<string, number[]>} */
  const attempts = new Map();
  /** @type {Map<string, number[]>} HTTP Basic 帳密錯誤（/mqtt/recent），每個 IP 一分鐘內的時間 */
  const authFails = new Map();
  /** @type {Map<string, Buffer>} */
  const retained = new Map();
  /** @type {{ id: number, topic: string, pub: number, payload: any }[]} */
  const recent = [];
  let seq = 0;
  let nextClientId = 0;
  const counters = { accepted: 0, rejected: /** @type {Record<string, number>} */ ({}), published: 0, delivered: 0, bytesOut: 0, bytesIn: 0 };

  // 拒絕的原因一分鐘只記一行（被人狂連時 server.log 不會爆）
  /** @type {Map<string, { n: number, at: number }>} */
  const quiet = new Map();
  /** @param {string} reason */
  function noteReject(reason) {
    counters.rejected[reason] = (counters.rejected[reason] || 0) + 1;
    const q = quiet.get(reason);
    const t = now();
    if (!q || t - q.at >= 60_000) {
      log(`MQTT 拒絕：${reason}${q && q.n ? `（前一分鐘另有 ${q.n} 次）` : ""}`);
      quiet.set(reason, { n: 0, at: t });
    } else q.n++;
  }

  // 每 30 秒：踢掉沒在 keep-alive 時間內講話的、清掉過期的連線頻率紀錄
  const sweep = setInterval(() => {
    const t = now();
    for (const c of clients) if (c.idleMs && t - c.lastIn > c.idleMs) drop(c, "keep-alive 逾時", c.level === 5 ? 0x8d : 0);
    for (const map of [attempts, authFails])
      for (const [ip, list] of map) {
        const keep = list.filter((x) => t - x < 60_000);
        if (keep.length) map.set(ip, keep);
        else map.delete(ip);
      }
  }, 30_000);
  sweep.unref();

  /** @param {Client} c @param {Buffer} pkt */
  function send(c, pkt) {
    if (c.closed) return;
    const s = c.socket;
    if (s.writableLength > maxBuffered) return drop(c, "送不出去（客戶端太慢）", 0);
    const frame = ws.encodeFrame(2, pkt);
    counters.bytesOut += frame.length;
    c.out += frame.length;
    s.write(frame);
  }

  /** 斷線：5.0 可以先送 DISCONNECT 原因碼 @param {Client} c @param {string} why @param {number} reason5 */
  function drop(c, why, reason5) {
    if (c.closed) return;
    if (c.connected && c.level === 5 && reason5) send(c, mq.disconnect(reason5));
    try {
      c.socket.write(ws.closeFrame(why.startsWith("協定") ? 1002 : 1000));
    } catch {
      /* 已經斷了 */
    }
    c.closed = true;
    c.socket.end();
    setTimeout(() => c.socket.destroy(), 2000).unref();
    finish(c, why);
  }

  /** @param {Client} c @param {string} why */
  function finish(c, why) {
    if (!clients.delete(c)) return;
    c.closed = true;
    const n = (perIp.get(c.ip) || 1) - 1;
    if (n > 0) perIp.set(c.ip, n);
    else perIp.delete(c.ip);
    log(`MQTT - #${c.id} ${why}，連了 ${Math.round((now() - c.since) / 1000)} 秒、送出 ${c.out} bytes（現在 ${clients.size} 個連線）`);
  }

  /** filter 在不在允許的前綴底下（kbs/radar、kbs/radar/#、kbs/radar/+、kbs/radar/stats…） @param {string} f */
  function allowed(f) {
    if (!mq.validFilter(f) || f.startsWith("$")) return false;
    const lv = f.split("/");
    return prefix.every((p, i) => lv[i] === p);
  }

  /** @param {Client} c @param {Sub} sub @param {boolean} isNew */
  function sendRetained(c, sub, isNew) {
    if (sub.rh === 2 || (sub.rh === 1 && !isNew)) return;
    for (const [topic, payload] of retained) if (mq.topicMatches(sub.filter, topic)) send(c, mq.publish(c.level, topic, payload, true));
  }

  /** @param {Client} c @param {number} type @param {number} flags @param {Buffer} body */
  function onPacket(c, type, flags, body) {
    if (c.closed) return;
    c.lastIn = now();
    if (!c.connected) {
      if (type !== mq.TYPE.CONNECT || flags) return drop(c, "協定錯誤：第一個封包不是 CONNECT", 0);
      /** @type {ReturnType<typeof mq.decodeConnect>} */
      let p;
      try {
        p = mq.decodeConnect(body);
      } catch (e) {
        const err = /** @type {any} */ (e);
        if (err && err.code === 0x84) {
          c.socket.write(ws.encodeFrame(2, mq.connack(4, 1)));
          noteReject("不支援的協定版本");
        } else noteReject(`CONNECT 格式錯誤`);
        return drop(c, "協定錯誤：CONNECT", 0);
      }
      c.level = p.level;
      const fail = (/** @type {number} */ v4, /** @type {number} */ v5, /** @type {string} */ why) => {
        c.socket.write(ws.encodeFrame(2, mq.connack(p.level, p.level === 5 ? v5 : v4)));
        noteReject(why);
        drop(c, why, 0);
      };
      if (p.will) return fail(5, 0x87, "CONNECT 帶 Will（不能發布）");
      if (auth && !(p.username === auth.username && sameSecret(p.password, auth.password))) return fail(4, 0x86, "帳密錯誤");
      if (p.clientId.length > 128) return fail(2, 0x85, "Client ID 太長");
      if (!p.clientId && p.level === 4 && !p.cleanStart) return fail(2, 0x85, "空的 Client ID 卻要保留 session");
      // keep-alive：客戶端說幾秒就照 1.5 倍判斷；0（不送 ping）或太長，5.0 改由伺服器指定 60 秒，3.1.1 只能等 15 分鐘沒動靜再斷
      /** @type {number | undefined} */
      let serverKeepAlive;
      let ka = p.keepAlive;
      if (p.level === 5 && (ka === 0 || ka > 120)) ka = serverKeepAlive = 60;
      c.idleMs = ka ? Math.min(ka * 1500, 15 * 60_000) : 15 * 60_000;
      c.connected = true;
      counters.accepted++;
      send(c, mq.connack(p.level, 0, { assignedId: p.level === 5 && !p.clientId ? mq.randomClientId() : undefined, serverKeepAlive, maxPacket }));
      log(`MQTT + #${c.id} MQTT ${p.level === 5 ? "5.0" : "3.1.1"} keepalive ${ka}s（現在 ${clients.size} 個連線）`);
      return;
    }
    switch (type) {
      case mq.TYPE.SUBSCRIBE: {
        if (flags !== 2) return drop(c, "協定錯誤：SUBSCRIBE flags", 0x81);
        let s;
        try {
          s = mq.decodeSubscribe(body, c.level);
        } catch {
          return drop(c, "協定錯誤：SUBSCRIBE", 0x81);
        }
        const codes = [];
        /** @type {[Sub, boolean][]} */
        const added = [];
        for (const x of s.subs) {
          const ok = allowed(x.filter) && (c.subs.has(x.filter) || c.subs.size < maxSubs);
          if (!ok) {
            noteReject(mq.validFilter(x.filter) ? "訂閱 kbs/radar 以外的主題" : "訂閱格式錯誤的主題");
            codes.push(c.level === 5 ? (mq.validFilter(x.filter) ? 0x87 : 0x8f) : 0x80);
            continue;
          }
          const isNew = !c.subs.has(x.filter);
          const sub = { filter: x.filter, rh: x.rh, rap: x.rap };
          c.subs.set(x.filter, sub);
          added.push([sub, isNew]);
          codes.push(0); // 只給 QoS 0
        }
        send(c, mq.suback(c.level, s.id, codes));
        for (const [sub, isNew] of added) sendRetained(c, sub, isNew);
        return;
      }
      case mq.TYPE.UNSUBSCRIBE: {
        if (flags !== 2) return drop(c, "協定錯誤：UNSUBSCRIBE flags", 0x81);
        let u;
        try {
          u = mq.decodeUnsubscribe(body, c.level);
        } catch {
          return drop(c, "協定錯誤：UNSUBSCRIBE", 0x81);
        }
        send(c, mq.unsuback(c.level, u.id, u.filters.map((f) => (c.subs.delete(f) ? 0 : 0x11))));
        return;
      }
      case mq.TYPE.PINGREQ:
        if (flags || body.length) return drop(c, "協定錯誤：PINGREQ", 0x81);
        send(c, mq.PINGRESP);
        return;
      case mq.TYPE.DISCONNECT:
        return drop(c, "客戶端 DISCONNECT", 0);
      case mq.TYPE.PUBLISH:
        noteReject("客戶端想發布");
        return drop(c, "拒絕發布（外部連線只能訂閱）", 0x87);
      default:
        return drop(c, `協定錯誤：不該收到的封包類型 ${type}`, 0x82);
    }
  }

  /** 前門的 upgrade 事件只把 /mqtt 交過來 @param {import("node:http").IncomingMessage} req */
  function matches(req) {
    const p = String(req.url || "").split("?")[0];
    return p === wsPath;
  }

  /**
   * @param {import("node:http").IncomingMessage} req
   * @param {import("node:stream").Duplex} socket
   * @param {Buffer} head
   */
  function handleUpgrade(req, socket, head) {
    socket.on("error", () => {});
    const ip = clientIp(req);
    const t = now();
    const reject = (/** @type {number} */ status, /** @type {string} */ why) => {
      noteReject(why);
      socket.end(ws.rejectResponse(status, why));
      setTimeout(() => socket.destroy(), 2000).unref();
    };
    const list = attempts.get(ip) || [];
    list.push(t);
    attempts.set(ip, list.length > ratePerIp * 2 ? list.slice(-ratePerIp * 2) : list);
    if (list.filter((x) => t - x < 60_000).length > ratePerIp) return reject(429, "同一個 IP 一分鐘內連太多次");
    if (clients.size >= maxConn) return reject(503, "連線數已滿");
    if ((perIp.get(ip) || 0) >= maxPerIp) return reject(429, "同一個 IP 同時連線太多");
    const chk = ws.checkUpgrade(req, PROTOCOLS);
    if (!chk.ok) return reject(chk.status || 400, `WebSocket 握手不合格（${chk.reason}）`);

    /** @type {Client} */
    const c = { id: ++nextClientId, ip, socket, level: 0, connected: false, closed: false, subs: new Map(), lastIn: t, idleMs: 0, since: t, out: 0 };
    clients.add(c);
    perIp.set(ip, (perIp.get(ip) || 0) + 1);
    if ("setNoDelay" in socket && typeof socket.setNoDelay === "function") socket.setNoDelay(true);
    socket.write(ws.handshakeResponse(chk.accept || "", chk.protocol || ""));

    const mqttParser = mq.createPacketParser({
      maxPacket,
      onPacket: (type, flags, body) => onPacket(c, type, flags, body),
      onError: (e) => {
        noteReject(e.code === 0x95 ? "封包太大" : "封包格式錯誤");
        drop(c, `協定錯誤：${e.message}`, e.code === 0x95 ? 0x95 : 0x81);
      },
    });
    const frameParser = ws.createFrameParser({
      requireMask: true,
      maxMessage: maxPacket * 2,
      onMessage: (op, payload) => {
        if (c.closed) return;
        if (op === 2) return mqttParser.push(payload);
        if (op === 9) {
          // ping → pong 也要過緩衝上限（不讀 pong 的客戶端一直送 ping，不能讓回應積在記憶體裡；2026-12-15 安全審查）
          if (socket.writableLength > maxBuffered) return drop(c, "送不出去（客戶端太慢）", 0);
          return void socket.write(ws.encodeFrame(10, payload));
        }
        if (op === 10) return;
        if (op === 8) return drop(c, "客戶端關閉 WebSocket", 0);
        drop(c, "協定錯誤：MQTT 要用二進位 frame", 0);
      },
      onError: (code, reason) => {
        noteReject(code === 1009 ? "WebSocket 訊息太大" : "WebSocket 格式錯誤");
        try {
          socket.write(ws.closeFrame(code, reason));
        } catch {
          /* 已經斷了 */
        }
        drop(c, `協定錯誤：WebSocket ${reason}`, 0);
      },
    });
    socket.on("data", (/** @type {Buffer} */ d) => {
      counters.bytesIn += d.length;
      frameParser.push(d);
    });
    socket.on("end", () => drop(c, "客戶端關閉連線", 0)); // 對方半關（FIN）：不等 keep-alive 逾時
    socket.on("close", () => finish(c, c.connected ? "斷線" : "沒有 CONNECT 就斷線"));
    const timer = setTimeout(() => {
      if (!c.connected && !c.closed) {
        noteReject("連上後沒送 CONNECT");
        drop(c, "連上後 10 秒沒送 CONNECT", 0);
      }
    }, connectTimeoutMs);
    timer.unref();
    if (head && head.length) socket.emit("data", head);
  }

  /**
   * 發布（只有前門自己呼叫）。payload 是物件：補上流水號 id、發布時間 pub（毫秒）後轉 JSON。retain＝新訂閱的人會先拿到最新一份
   * @param {string} topic @param {Record<string, any>} payload @param {{ retain?: boolean }} [o]
   */
  function publish(topic, payload, o = {}) {
    if (!mq.validTopic(topic)) throw new Error(`bad topic ${topic}`);
    const msg = { ...payload, id: ++seq, pub: now() };
    const buf = Buffer.from(JSON.stringify(msg), "utf8");
    if (o.retain) retained.set(topic, buf);
    recent.push({ id: msg.id, topic, pub: msg.pub, payload: msg });
    if (recent.length > recentMax) recent.splice(0, recent.length - recentMax);
    counters.published++;
    /** @type {Map<string, Buffer>} */
    const cache = new Map();
    for (const c of clients) {
      if (!c.connected || c.closed) continue;
      let hit = null;
      for (const s of c.subs.values()) if (mq.topicMatches(s.filter, topic)) {
        hit = s;
        if (s.rap) break;
      }
      if (!hit) continue;
      const keep = Boolean(o.retain && hit.rap); // 3.1.1：即時轉送的 retain 旗標一律 0；5.0 訂閱時要求 Retain As Published 才保留
      const k = `${c.level}${keep ? 1 : 0}`;
      let pkt = cache.get(k);
      if (!pkt) cache.set(k, (pkt = mq.publish(c.level, topic, buf, keep)));
      send(c, pkt);
      counters.delivered++;
    }
    return msg;
  }

  /**
   * 一般 HTTP 請求（前門在轉給 Next 之前先問這裡）：GET /mqtt/recent（HTTP 輪詢對照組）、GET /mqtt（不是 WebSocket → 426 說明）。
   * 處理了回 true；其他路徑回 false（照常轉給 Next）
   * @param {import("node:http").IncomingMessage} req @param {import("node:http").ServerResponse} res
   */
  function handleHttp(req, res) {
    const [p, q = ""] = String(req.url || "").split("?");
    if (p !== wsPath && p !== `${wsPath}/recent`) return false;
    if (req.method !== "GET" && req.method !== "HEAD") {
      res.writeHead(405, { Allow: "GET, HEAD", "Content-Type": "text/plain; charset=utf-8" });
      res.end("Method Not Allowed");
      return true;
    }
    if (p === wsPath) {
      res.writeHead(426, { "Content-Type": "text/plain; charset=utf-8", "Sec-WebSocket-Version": "13", Upgrade: "websocket", "Cache-Control": "no-store" });
      res.end(req.method === "HEAD" ? undefined : "MQTT over WebSocket：用 MQTT 客戶端連 wss://kbs0830.com/mqtt（子協定 mqtt），訂閱 kbs/radar/#。說明：https://github.com/kbs0830/kbs0830_web/blob/main/docs/mqtt.md\n");
      return true;
    }
    // 設了帳密：/mqtt/recent 是同一批資料，也要同一組帳密（HTTP Basic），不然等於繞過 MQTT 的帳密（2026-12-15 安全審查）
    if (auth) {
      // 猜密碼的上限跟 WebSocket 一樣：同一個 IP 一分鐘內錯超過 ratePerIp 次就先回 429，不再比對（2026-12-15 安全審查）
      const ip = clientIp(req);
      const t = now();
      const fails = (authFails.get(ip) || []).filter((x) => t - x < 60_000);
      if (fails.length >= ratePerIp) {
        noteReject("HTTP 帳密錯太多次");
        res.writeHead(429, { "Retry-After": "60", "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" });
        res.end("Too Many Requests");
        return true;
      }
      const m = /^Basic\s+([A-Za-z0-9+/=]+)$/i.exec(String(req.headers.authorization || ""));
      const pair = m ? Buffer.from(m[1], "base64").toString("utf8") : "";
      const i = pair.indexOf(":");
      // 帳號、密碼都用等時比較，兩個都比完才判斷（不因為帳號錯就提早回）
      const userOk = i >= 0 && sameSecret(pair.slice(0, i), auth.username);
      const passOk = i >= 0 && sameSecret(pair.slice(i + 1), auth.password);
      if (!userOk || !passOk) {
        fails.push(t);
        authFails.set(ip, fails);
        noteReject("帳密錯誤（HTTP）");
        res.writeHead(401, { "WWW-Authenticate": 'Basic realm="kbs-radar", charset="UTF-8"', "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" });
        res.end("Unauthorized");
        return true;
      }
    }
    const since = Number(new URLSearchParams(q).get("since"));
    const events = recent.filter((e) => !(since > 0) || e.id > since).map((e) => ({ id: e.id, topic: e.topic, payload: e.payload }));
    /** @type {Record<string, any>} */
    const ret = {};
    for (const [topic, b] of retained) ret[topic] = JSON.parse(b.toString("utf8"));
    const body = JSON.stringify({ now: now(), lastId: seq, retained: ret, events });
    res.writeHead(200, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" });
    res.end(req.method === "HEAD" ? undefined : body);
    return true;
  }

  function stats() {
    return { clients: clients.size, ips: perIp.size, retained: retained.size, ...counters };
  }

  function close() {
    clearInterval(sweep);
    for (const c of [...clients]) drop(c, "伺服器關閉", 0x8b);
  }

  return { matches, handleUpgrade, handleHttp, publish, stats, close };
}

/** 從環境變數組設定（server.js 用；數字沒設或不合理就用預設） @param {NodeJS.ProcessEnv} env */
function optionsFromEnv(env) {
  const n = (/** @type {string} */ k) => {
    const v = Number(env[k]);
    return Number.isFinite(v) && v > 0 ? Math.floor(v) : undefined;
  };
  return {
    maxConn: n("MQTT_MAX_CONN"),
    maxPerIp: n("MQTT_MAX_PER_IP"),
    ratePerIp: n("MQTT_RATE_PER_IP"),
    username: env.MQTT_USERNAME || undefined,
    password: env.MQTT_PASSWORD || undefined,
  };
}

module.exports = { createMqttBroker, optionsFromEnv, clientIp };
