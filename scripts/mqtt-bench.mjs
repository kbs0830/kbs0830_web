// 期末實驗 D：「HTTP 每 2 秒輪詢」vs「MQTT 訂閱」的傳輸量與事件延遲（2026-12-15；broker 在 scripts/lib/mqtt-broker.js，說明 docs/mqtt.md）。
//
// 用法（PowerShell；預設跑一小時）：
//   node scripts/mqtt-bench.mjs                                   MQTT＝wss://kbs0830.com/mqtt，HTTP＝雷達的 aircraft.json（RADAR_HOST，從環境變數或 .env.local 讀）
//   node scripts/mqtt-bench.mjs --http https://kbs0830.com/mqtt/recent   HTTP 改輪詢同一批事件的 JSON（同樣內容，比的是「輪詢 vs 推播」本身）
//   選項：--mqtt <ws(s) 網址>  --interval 2（秒）  --duration 3600（秒）  --out <檔名開頭，預設 logs/mqtt-bench/<時間>>
//   Ctrl+C 提早結束也會寫完檔案、印摘要。
//
// 怎麼量：
//   位元組＝TCP 上實際收送的量（自己開 socket 數 bytesRead／bytesWritten），含 TLS 握手、HTTP 標頭、WebSocket／MQTT 標頭與 keep-alive ping。
//   事件延遲：
//     - MQTT：收到的時間 − payload 的 pub（伺服器發布的時間）。HTTP（/mqtt/recent）：第一次在回應裡看到同一個 id 的時間 − pub
//     - HTTP（aircraft.json）：沒有伺服器的發布時間，用呼號配對 MQTT 的 kbs/radar/aircraft/new，算「看到新呼號的時間 − 同一筆 MQTT 事件的 pub」
//       （aircraft.json 是伺服器輪詢的同一個來源，所以這個值在 ±輪詢間隔內，可能是負的；這是「直接輪詢原始資料」跟「伺服器推播」的差）
//     - 兩邊也各算一個「從事件發生（payload 的 t＝伺服器估的第一次收到時間）到客戶端知道」的延遲
//   ⚠️ pub、t 是伺服器的時鐘：bench 在正式站那台桌機上跑最準；在別台跑要先對時（延遲會多一個時鐘差）。
// 輸出：<out>-traffic.csv（每分鐘一列）、<out>-events.csv（每個事件一列），最後印一行摘要。
// 不印 RADAR_HOST（家裡的內網位址）：CSV 跟畫面只寫「aircraft.json」。
import fs from "node:fs";
import http from "node:http";
import https from "node:https";
import net from "node:net";
import path from "node:path";
import tls from "node:tls";
import crypto from "node:crypto";
import { createRequire } from "node:module";
import { setTimeout as sleep } from "node:timers/promises";
import { arg } from "./lib/cli.mjs";

const require = createRequire(import.meta.url);
const wsf = require("./lib/ws-frame.js");
const mq = require("./lib/mqtt-codec.js");
const { readEnvFile } = require("./lib/env-file.js");
const { twIso } = require("./lib/tw-time.js");

const repo = path.resolve(import.meta.dirname, "..");

function radarHost() {
  if (process.env.RADAR_HOST) return process.env.RADAR_HOST;
  const own = readEnvFile();
  if (own.RADAR_HOST) return own.RADAR_HOST;
  // worktree（.claude/worktrees/<名字>）沒有自己的 .env.local：讀正式站資料夾那份
  const m = repo.match(/^(.*)[\\/]\.claude[\\/]worktrees[\\/][^\\/]+$/);
  return m ? readEnvFile(path.join(m[1], ".env.local")).RADAR_HOST : undefined;
}

const mqttUrl = new URL(arg("mqtt", "wss://kbs0830.com/mqtt"));
const httpArg = arg("http", "");
const host = httpArg ? null : radarHost();
if (!httpArg && !host) {
  console.error("沒有 --http，也找不到 RADAR_HOST（環境變數或 .env.local）。例：--http https://kbs0830.com/mqtt/recent");
  process.exit(2);
}
const httpUrl = new URL(httpArg || `http://${host}/dump1090/data/aircraft.json`);
const httpLabel = httpArg ? httpUrl.href : "aircraft.json（RADAR_HOST）";
const intervalMs = Math.max(200, Number(arg("interval", "2")) * 1000);
const durationMs = Math.max(5, Number(arg("duration", "3600"))) * 1000;
const stamp = twIso(Date.now()).slice(0, 16).replace(/[-:]/g, "").replace("T", "-");
const outBase = path.resolve(arg("out", path.join(repo, "logs", "mqtt-bench", stamp)));
fs.mkdirSync(path.dirname(outBase), { recursive: true });

// ── 數位元組：自己開 TCP socket（https 在上面再包 TLS），記下每一條
const sockets = { http: new Set(), mqtt: new Set() };
const closedBytes = { http: { rx: 0, tx: 0 }, mqtt: { rx: 0, tx: 0 } };
/** @param {"http" | "mqtt"} kind @param {URL} u */
function rawConnect(kind, u) {
  const port = Number(u.port) || (u.protocol === "https:" || u.protocol === "wss:" ? 443 : 80);
  const raw = net.connect(port, u.hostname);
  sockets[kind].add(raw);
  raw.on("close", () => {
    sockets[kind].delete(raw);
    closedBytes[kind].rx += raw.bytesRead;
    closedBytes[kind].tx += raw.bytesWritten;
  });
  if (u.protocol === "https:" || u.protocol === "wss:") return tls.connect({ socket: raw, servername: u.hostname, ALPNProtocols: ["http/1.1"] });
  return raw;
}
/** @param {"http" | "mqtt"} kind */
function bytes(kind) {
  let rx = closedBytes[kind].rx;
  let tx = closedBytes[kind].tx;
  for (const s of sockets[kind]) {
    rx += s.bytesRead;
    tx += s.bytesWritten;
  }
  return { rx, tx };
}

// ── 事件紀錄：key＝MQTT／HTTP 對得起來的那個（id 或呼號）
/** @type {Map<string, { id?: number, topic: string, callsign?: string | null, t?: number, pub?: number, mqtt?: number, http?: number }>} */
const events = new Map();
const counts = { httpReq: 0, httpErr: 0, mqttMsg: 0, mqttReconnect: 0 };
const mode = { recent: httpUrl.pathname.endsWith("/mqtt/recent") };
let recentBaseline = true; // /mqtt/recent 第一次回應裡的舊事件不算

/** @param {string} key */
const ev = (key) => {
  let e = events.get(key);
  if (!e) events.set(key, (e = { topic: "" }));
  return e;
};

// ── MQTT 客戶端（3.1.1、只訂閱）
const KEEPALIVE = 30;
function connectPacket() {
  const id = `bench-${crypto.randomBytes(3).toString("hex")}`;
  return mq.packet(1, 0, Buffer.concat([mq.encStr("MQTT"), Buffer.from([4, 0x02, 0, KEEPALIVE]), mq.encStr(id)]));
}
const subscribePacket = () => mq.packet(8, 2, Buffer.concat([Buffer.from([0, 1]), mq.encStr("kbs/radar/#"), Buffer.from([0])]));

let stopping = false;
async function runMqtt() {
  while (!stopping) {
    await new Promise((resolve) => {
      const lib = mqttUrl.protocol === "wss:" ? https : http;
      const req = lib.request({
        host: mqttUrl.hostname, port: mqttUrl.port || undefined, path: mqttUrl.pathname,
        createConnection: () => rawConnect("mqtt", mqttUrl),
        headers: { Connection: "Upgrade", Upgrade: "websocket", "Sec-WebSocket-Version": "13", "Sec-WebSocket-Key": crypto.randomBytes(16).toString("base64"), "Sec-WebSocket-Protocol": "mqtt", "User-Agent": "kbs0830-mqtt-bench" },
      });
      req.on("error", (e) => {
        console.error(`MQTT 連線失敗：${e.message}`);
        resolve(undefined);
      });
      req.on("response", (res) => {
        console.error(`MQTT 升級被拒：HTTP ${res.statusCode}`);
        res.resume();
        resolve(undefined);
      });
      req.on("upgrade", (_res, socket, head) => {
        const send = (/** @type {Buffer} */ p) => socket.write(wsf.encodeFrame(2, p, true));
        const parser = mq.createPacketParser({
          maxPacket: 1 << 20,
          onPacket: (type, flags, body) => {
            if (type === 2 && body[1] !== 0) console.error(`CONNACK 失敗碼 ${body[1]}`);
            if (type !== 3) return;
            const n = body.readUInt16BE(0);
            const topic = body.subarray(2, 2 + n).toString("utf8");
            const now = Date.now();
            counts.mqttMsg++;
            if (flags & 1) return; // retain（剛訂閱時拿到的舊資料）不算事件
            let p;
            try {
              p = JSON.parse(body.subarray(2 + n).toString("utf8"));
            } catch {
              return;
            }
            const key = mode.recent ? `id:${p.id}` : topic === "kbs/radar/aircraft/new" && p.callsign ? `cs:${p.callsign}` : `id:${p.id}`;
            const e = ev(key);
            Object.assign(e, { id: p.id, topic, callsign: p.callsign ?? null, t: p.t, pub: p.pub });
            e.mqtt ??= now;
          },
          onError: (e) => console.error(`MQTT 解析錯誤：${e.message}`),
        });
        const frames = wsf.createFrameParser({
          requireMask: false,
          maxMessage: 1 << 20,
          onMessage: (op, payload) => {
            if (op === 2) parser.push(payload);
            else if (op === 9) socket.write(wsf.encodeFrame(10, payload, true));
            else if (op === 8) socket.end();
          },
          onError: () => socket.destroy(),
        });
        socket.on("data", (d) => frames.push(d));
        if (head.length) frames.push(head);
        send(connectPacket());
        send(subscribePacket());
        const ping = setInterval(() => send(Buffer.from([0xc0, 0])), KEEPALIVE * 1000);
        socket.on("close", () => {
          clearInterval(ping);
          resolve(undefined);
        });
        socket.on("error", () => {});
      });
      req.end();
    });
    if (!stopping) {
      counts.mqttReconnect++;
      await sleep(3000);
    }
  }
}

// ── HTTP 輪詢（keep-alive，一次一個請求）
const agentOpts = { keepAlive: true, maxSockets: 1 };
const agent = httpUrl.protocol === "https:" ? new https.Agent(agentOpts) : new http.Agent(agentOpts);
agent.createConnection = () => rawConnect("http", httpUrl);
/** @type {Map<string, number>} 呼號 → 最後一次在 aircraft.json 看到的時間 */
const seenCallsigns = new Map();
let firstPoll = true;
let lastId = 0;

function pollOnce() {
  return new Promise((resolve) => {
    const lib = httpUrl.protocol === "https:" ? https : http;
    const u = new URL(httpUrl);
    if (mode.recent && lastId) u.searchParams.set("since", String(lastId));
    const req = lib.get(u, { agent, headers: { "User-Agent": "kbs0830-mqtt-bench", Accept: "application/json" }, timeout: 10_000 }, (res) => {
      const chunks = [];
      res.on("data", (c) => chunks.push(c));
      res.on("end", () => {
        counts.httpReq++;
        const now = Date.now();
        if (res.statusCode !== 200) {
          counts.httpErr++;
          return resolve(undefined);
        }
        let j;
        try {
          j = JSON.parse(Buffer.concat(chunks).toString("utf8"));
        } catch {
          counts.httpErr++;
          return resolve(undefined);
        }
        if (Array.isArray(j.events)) {
          // /mqtt/recent：同一批事件，用 id 對
          for (const e of j.events) {
            if (e.id > lastId && !recentBaseline) {
              const x = ev(`id:${e.id}`);
              Object.assign(x, { id: e.id, topic: e.topic, callsign: e.payload?.callsign ?? null, t: e.payload?.t, pub: e.payload?.pub });
              x.http ??= now;
            }
          }
          lastId = Math.max(lastId, Number(j.lastId) || 0);
          recentBaseline = false;
        } else if (Array.isArray(j.aircraft)) {
          // aircraft.json：新出現的呼號（5 分鐘內沒看過）
          for (const a of j.aircraft) {
            const cs = String(a.flight ?? "").trim().toUpperCase();
            if (!/^[A-Z0-9]{2,8}$/.test(cs) || (a.seen ?? 0) > 60) continue;
            const last = seenCallsigns.get(cs);
            seenCallsigns.set(cs, now);
            if (firstPoll || (last && now - last < 5 * 60_000)) continue;
            const x = ev(`cs:${cs}`);
            x.callsign = cs;
            x.topic ||= "kbs/radar/aircraft/new";
            x.http ??= now;
          }
          firstPoll = false;
        } else counts.httpErr++;
        resolve(undefined);
      });
      res.on("error", () => {
        counts.httpErr++;
        resolve(undefined);
      });
    });
    req.on("timeout", () => req.destroy(new Error("timeout")));
    req.on("error", () => {
      counts.httpErr++;
      resolve(undefined);
    });
  });
}

async function runHttp() {
  let next = Date.now();
  while (!stopping) {
    await pollOnce();
    next += intervalMs;
    const wait = next - Date.now();
    if (wait > 0) await sleep(wait);
    else next = Date.now();
  }
}

// ── 每分鐘一列流量
const trafficFile = `${outBase}-traffic.csv`;
const eventsFile = `${outBase}-events.csv`;
fs.writeFileSync(trafficFile, "minute,http_requests,http_errors,http_rx_bytes,http_tx_bytes,mqtt_messages,mqtt_rx_bytes,mqtt_tx_bytes,mqtt_reconnects\r\n");
let prev = { h: bytes("http"), m: bytes("mqtt"), req: 0, err: 0, msg: 0, rc: 0 };
function writeMinute() {
  const h = bytes("http");
  const m = bytes("mqtt");
  fs.appendFileSync(trafficFile, [twIso(Date.now()), counts.httpReq - prev.req, counts.httpErr - prev.err, h.rx - prev.h.rx, h.tx - prev.h.tx, counts.mqttMsg - prev.msg, m.rx - prev.m.rx, m.tx - prev.m.tx, counts.mqttReconnect - prev.rc].join(",") + "\r\n");
  prev = { h, m, req: counts.httpReq, err: counts.httpErr, msg: counts.mqttMsg, rc: counts.mqttReconnect };
}

const pct = (/** @type {number[]} */ xs, /** @type {number} */ p) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))];
};
const kb = (/** @type {number} */ n) => `${(n / 1024).toFixed(1)} KB`;

function finish(startedAt) {
  writeMinute();
  const rows = ["id,topic,callsign,event_time,pub_time,mqtt_recv,http_recv,mqtt_ms,http_ms,mqtt_from_event_ms,http_from_event_ms"];
  const mqttMs = [];
  const httpMs = [];
  let matched = 0;
  for (const e of events.values()) {
    const iso = (/** @type {number | undefined} */ v) => (v ? twIso(v) : "");
    const d = (/** @type {number | undefined} */ a, /** @type {number | undefined} */ b) => (a && b ? a - b : "");
    const mm = d(e.mqtt, e.pub);
    const hm = d(e.http, e.pub);
    if (e.mqtt && e.http && e.pub) {
      matched++;
      mqttMs.push(Number(mm));
      httpMs.push(Number(hm));
    }
    rows.push([e.id ?? "", e.topic, e.callsign ?? "", iso(e.t), iso(e.pub), iso(e.mqtt), iso(e.http), mm, hm, d(e.mqtt, e.t), d(e.http, e.t)].join(","));
  }
  fs.writeFileSync(eventsFile, rows.join("\r\n") + "\r\n");
  const h = bytes("http");
  const m = bytes("mqtt");
  const mins = (Date.now() - startedAt) / 60_000;
  const ratio = m.rx + m.tx ? ((h.rx + h.tx) / (m.rx + m.tx)).toFixed(1) : "∞";
  const lat = (/** @type {number[]} */ xs) => (xs.length ? `p50 ${pct(xs, 50)}／p95 ${pct(xs, 95)}／平均 ${Math.round(xs.reduce((a, b) => a + b, 0) / xs.length)} ms` : "沒有配對到的事件");
  console.log(`CSV：${trafficFile}、${eventsFile}`);
  console.log(
    `摘要：${mins.toFixed(1)} 分鐘｜HTTP（${httpLabel}，每 ${intervalMs / 1000} 秒）${counts.httpReq} 次請求 收 ${kb(h.rx)} 送 ${kb(h.tx)}，錯誤 ${counts.httpErr}｜` +
      `MQTT（${mqttUrl.href}）${counts.mqttMsg} 則訊息 收 ${kb(m.rx)} 送 ${kb(m.tx)}，重連 ${counts.mqttReconnect}｜流量 HTTP／MQTT＝${ratio} 倍｜` +
      `兩邊都收到的事件 ${matched} 筆，延遲（收到 − 伺服器發布）MQTT ${lat(mqttMs)}、HTTP ${lat(httpMs)}`,
  );
}

const startedAt = Date.now();
console.log(`開始：${durationMs / 60_000} 分鐘｜MQTT ${mqttUrl.href}｜HTTP ${httpLabel} 每 ${intervalMs / 1000} 秒｜輸出 ${outBase}-*.csv（Ctrl+C 提早結束）`);
const minuteTimer = setInterval(writeMinute, 60_000);
const stop = () => {
  if (stopping) return;
  stopping = true;
  clearInterval(minuteTimer);
  finish(startedAt);
  for (const k of /** @type {const} */ (["http", "mqtt"])) for (const s of sockets[k]) s.destroy();
  agent.destroy();
  setTimeout(() => process.exit(0), 200).unref();
};
process.on("SIGINT", stop);
setTimeout(stop, durationMs);
void runMqtt();
await sleep(1000); // 先讓 MQTT 訂好，HTTP 才開始（第一輪當基準，不算新事件）
void runHttp();
await new Promise(() => {}); // 等 stop()
