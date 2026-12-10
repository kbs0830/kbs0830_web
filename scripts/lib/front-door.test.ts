import fs from "node:fs";
import http from "node:http";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import { createProxy, forwardHeaders, staticFilePath, stripHopByHop } from "./front-door.js";
import { resolveSlot } from "./slots.js";

type Target = { port: number; agent: http.Agent; inflight: number };
const closers: (() => void)[] = [];
afterEach(() => {
  while (closers.length) closers.pop()!();
});

function listen(server: http.Server | net.Server): Promise<number> {
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => resolve((server.address() as AddressInfo).port));
    closers.push(() => {
      if ("closeAllConnections" in server) server.closeAllConnections();
      server.close();
    });
  });
}

async function upstream(handler: http.RequestListener): Promise<Target> {
  const s = http.createServer(handler);
  const port = await listen(s);
  const agent = new http.Agent({ keepAlive: true });
  closers.push(() => agent.destroy());
  return { port, agent, inflight: 0 };
}

async function frontDoor(getTarget: () => Target | null, staticFallbackDirs: () => string[] = () => []) {
  const proxy = createProxy({ getTarget, staticFallbackDirs });
  const s = http.createServer(proxy.handle);
  s.on("upgrade", proxy.upgrade);
  return listen(s);
}

function request(port: number, p: string, opts: http.RequestOptions & { body?: string } = {}) {
  return new Promise<{ status: number; headers: http.IncomingHttpHeaders; body: string; chunkTimes: number[] }>((resolve, reject) => {
    const req = http.request({ host: "127.0.0.1", port, path: p, agent: false, ...opts }, (res) => {
      const chunks: Buffer[] = [];
      const chunkTimes: number[] = [];
      res.on("data", (c: Buffer) => {
        chunks.push(c);
        chunkTimes.push(Date.now());
      });
      res.on("end", () => resolve({ status: res.statusCode ?? 0, headers: res.headers, body: Buffer.concat(chunks).toString(), chunkTimes }));
    });
    req.on("error", reject);
    req.end(opts.body);
  });
}

describe("front-door：標頭", () => {
  it("只拿掉固定的 hop-by-hop，其他照帶", () => {
    const h = stripHopByHop({ connection: "keep-alive", "keep-alive": "timeout=5", "cf-connecting-ip": "1.2.3.4", "transfer-encoding": "chunked" });
    expect(h).toEqual({ "cf-connecting-ip": "1.2.3.4" });
  });

  it("Connection 標頭點名 cf-connecting-ip／cf-ipcountry 也拿不掉（不然外部請求會被後台當成本機）", async () => {
    let seen: http.IncomingHttpHeaders = {};
    const t = await upstream((req, res) => {
      seen = req.headers;
      res.end("ok");
    });
    const port = await frontDoor(() => t);
    await request(port, "/admin", { headers: { connection: "keep-alive, cf-connecting-ip, cf-ipcountry", "cf-connecting-ip": "203.0.113.9", "cf-ipcountry": "JP" } });
    expect(seen["cf-connecting-ip"]).toBe("203.0.113.9");
    expect(seen["cf-ipcountry"]).toBe("JP");
  });

  it("Connection: cf-connecting-ip, cookie → 兩個標頭都原樣轉過去（Connection 列的 token 一律不拿來刪標頭）", async () => {
    let seen: http.IncomingHttpHeaders = {};
    const t = await upstream((req, res) => {
      seen = req.headers;
      res.end("ok");
    });
    const port = await frontDoor(() => t);
    await request(port, "/", { headers: { connection: "cf-connecting-ip, cookie", "cf-connecting-ip": "198.51.100.4", cookie: "sid=abc" } });
    expect(seen["cf-connecting-ip"]).toBe("198.51.100.4");
    expect(seen.cookie).toBe("sid=abc");
    expect(String(seen.connection ?? "")).not.toContain("cf-connecting-ip"); // connection 本身是 hop-by-hop，不往下傳
  });

  it("x-forwarded-for 沒有才補 socket 位址（跟 Next 自己的 ??= 一樣）", () => {
    const sock = { remoteAddress: "192.168.1.7" };
    expect(forwardHeaders({ headers: {}, socket: sock } as never)["x-forwarded-for"]).toBe("192.168.1.7");
    expect(forwardHeaders({ headers: { "x-forwarded-for": "203.0.113.9" }, socket: sock } as never)["x-forwarded-for"]).toBe("203.0.113.9");
  });

  it("訪客統計／後台門禁靠的標頭原樣到 worker，回應的 set-cookie 多筆也照回", async () => {
    let seen: http.IncomingHttpHeaders = {};
    const t = await upstream((req, res) => {
      seen = req.headers;
      res.setHeader("set-cookie", ["a=1", "b=2"]);
      res.end("ok");
    });
    const port = await frontDoor(() => t);
    const r = await request(port, "/x?y=1", {
      headers: { "cf-connecting-ip": "203.0.113.9", "cf-ipcountry": "JP", "x-forwarded-for": "203.0.113.9", "x-forwarded-proto": "https", "user-agent": "UA", cookie: "s=1", host: "kbs0830.com" },
    });
    expect(r.status).toBe(200);
    expect(r.headers["set-cookie"]).toEqual(["a=1", "b=2"]);
    expect(seen["cf-connecting-ip"]).toBe("203.0.113.9");
    expect(seen["cf-ipcountry"]).toBe("JP");
    expect(seen["x-forwarded-for"]).toBe("203.0.113.9");
    expect(seen["x-forwarded-proto"]).toBe("https");
    expect(seen.host).toBe("kbs0830.com");
    expect(seen.cookie).toBe("s=1");
  });

  it("POST body 原樣轉過去", async () => {
    const t = await upstream((req, res) => {
      const c: Buffer[] = [];
      req.on("data", (x: Buffer) => c.push(x));
      req.on("end", () => res.end(`${req.method}:${Buffer.concat(c).toString()}`));
    });
    const port = await frontDoor(() => t);
    const r = await request(port, "/api/x", { method: "POST", body: '{"a":1}', headers: { "content-type": "application/json" } });
    expect(r.body).toBe('POST:{"a":1}');
  });
});

describe("front-door：上一頁快取（bfcache，2026-12-01）", () => {
  it("公開即時頁的 HTML：no-store 換成 private, no-cache；後台、RSC 請求照原樣", async () => {
    const t = await upstream((_req, res) => {
      res.setHeader("content-type", "text/html; charset=utf-8");
      res.setHeader("cache-control", "private, no-cache, no-store, max-age=0, must-revalidate");
      res.end("<p>live</p>");
    });
    const port = await frontDoor(() => t);
    const radar = await request(port, "/radar");
    expect(radar.headers["cache-control"]).toBe("private, no-cache, max-age=0, must-revalidate");
    expect(radar.body).toBe("<p>live</p>");
    expect((await request(port, "/admin")).headers["cache-control"]).toContain("no-store");
    expect((await request(port, "/radar", { headers: { rsc: "1" } })).headers["cache-control"]).toContain("no-store");
  });
});

describe("front-door：串流與切換", () => {
  it("串流回應一段一段出來，不會等整頁做完", async () => {
    const t = await upstream((_req, res) => {
      res.writeHead(200, { "content-type": "text/html" });
      res.write("<shell>");
      setTimeout(() => res.end("<suspense-done>"), 400);
    });
    const port = await frontDoor(() => t);
    const r = await request(port, "/radar");
    expect(r.body).toBe("<shell><suspense-done>");
    expect(r.chunkTimes.length).toBeGreaterThanOrEqual(2);
    expect(r.chunkTimes.at(-1)! - r.chunkTimes[0]).toBeGreaterThanOrEqual(300);
  });

  it("切到新的 target：串流到一半的請求留在舊的做完，新請求進新的；做完 inflight 歸零", async () => {
    const oldT = await upstream((_req, res) => {
      res.write("old-1;");
      setTimeout(() => res.end("old-2"), 300);
    });
    const newT = await upstream((_req, res) => res.end("new"));
    let cur = oldT;
    const port = await frontDoor(() => cur);
    const streaming = request(port, "/radar");
    await sleep(100);
    expect(oldT.inflight).toBe(1);
    cur = newT;
    const fresh = await request(port, "/");
    expect(fresh.body).toBe("new");
    expect((await streaming).body).toBe("old-1;old-2");
    expect(oldT.inflight).toBe(0);
    expect(newT.inflight).toBe(0);
  });

  it("舊的 worker 已經關了（ECONNREFUSED）：GET 改送現在的 target；沒有 target 回 503", async () => {
    const dead = net.createServer();
    const deadPort = await listen(dead);
    dead.close();
    const deadT = { port: deadPort, agent: new http.Agent(), inflight: 0 };
    const liveT = await upstream((_req, res) => res.end("live"));
    let calls = 0;
    // 第一次拿到死掉的，重送時拿到活的（模擬「剛好切槽」）
    const port = await frontDoor(() => (calls++ === 0 ? deadT : liveT));
    expect((await request(port, "/")).body).toBe("live");
    const port2 = await frontDoor(() => null);
    const r = await request(port2, "/");
    expect(r.status).toBe(503);
    expect(r.headers["retry-after"]).toBe("5");
  });

  it("訪客中途離開：worker 那邊的請求也跟著斷", async () => {
    let upstreamClosed = false;
    const t = await upstream((req, res) => {
      res.write("x");
      req.socket.on("close", () => (upstreamClosed = true));
    });
    const port = await frontDoor(() => t);
    await new Promise<void>((resolve) => {
      const req = http.get({ host: "127.0.0.1", port, path: "/", agent: false }, (res) => {
        res.once("data", () => {
          req.destroy();
          resolve();
        });
      });
    });
    for (let i = 0; i < 20 && !upstreamClosed; i++) await sleep(50);
    expect(upstreamClosed).toBe(true);
    expect(t.inflight).toBe(0);
  });
});

describe("front-door：WebSocket（upgrade）", () => {
  it("upgrade 請求連同 head 原封不動接過去、雙向通", async () => {
    const s = http.createServer();
    let xff = "";
    s.on("upgrade", (req, socket) => {
      xff = String(req.headers["x-forwarded-for"]);
      socket.write("HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n\r\n");
      socket.on("data", (d: Buffer) => socket.write(`echo:${d.toString()}`));
    });
    const up = await listen(s);
    const port = await frontDoor(() => ({ port: up, agent: new http.Agent(), inflight: 0 }));
    const got = await new Promise<string>((resolve, reject) => {
      const req = http.request({ host: "127.0.0.1", port, path: "/ws", headers: { connection: "Upgrade", upgrade: "websocket" } });
      req.on("upgrade", (_res, socket) => {
        socket.on("data", (d: Buffer) => {
          resolve(d.toString());
          socket.destroy();
        });
        socket.write("hi");
      });
      req.on("error", reject);
      req.end();
    });
    expect(got).toBe("echo:hi");
    expect(xff).toBe("127.0.0.1");
  });
});

describe("front-door：版本交接的舊 chunk", () => {
  it("新版 404 的 /_next/static/ 從上一版的槽讀檔；其他路徑的 404 照回", async () => {
    const dist = fs.mkdtempSync(path.join(os.tmpdir(), "fd-"));
    closers.push(() => fs.rmSync(dist, { recursive: true, force: true }));
    fs.mkdirSync(path.join(dist, "static", "chunks"), { recursive: true });
    fs.writeFileSync(path.join(dist, "static", "chunks", "old.js"), "console.log(1)");
    const t = await upstream((_req, res) => {
      res.statusCode = 404;
      res.end("nf");
    });
    const port = await frontDoor(() => t, () => [dist]);
    const hit = await request(port, "/_next/static/chunks/old.js");
    expect(hit.status).toBe(200);
    expect(hit.body).toBe("console.log(1)");
    expect(hit.headers["content-type"]).toContain("javascript");
    expect(hit.headers["cache-control"]).toContain("immutable");
    expect((await request(port, "/_next/static/chunks/missing.js")).status).toBe(404);
    expect((await request(port, "/nope")).status).toBe(404);
    expect(t.inflight).toBe(0);
  });

  it("不能跳出 static 資料夾", () => {
    const d = path.join(os.tmpdir(), "slot");
    expect(staticFilePath(d, "/_next/static/chunks/a.js")).toBe(path.join(d, "static", "chunks", "a.js"));
    expect(staticFilePath(d, "/_next/static/../../secret")).toBeNull();
    expect(staticFilePath(d, "/_next/static/%2e%2e/%2e%2e/secret")).toBeNull();
    expect(staticFilePath(d, "/_next/static/..%5c..%5csecret")).toBeNull();
    expect(staticFilePath(d, "/other")).toBeNull();
  });
});

describe("slots：槽的寫法", () => {
  it("跟 data/next-dist-dir.txt 同一套", () => {
    const p = path.join(os.tmpdir(), "proj");
    expect(resolveSlot(p, ".live/.next-a")).toEqual({ spec: ".live/.next-a", appDir: path.join(p, ".live"), distDir: ".next-a", distAbs: path.join(p, ".live", ".next-a") });
    expect(resolveSlot(p, ".next-test-3201")).toMatchObject({ appDir: p, distDir: ".next-test-3201" });
    expect(resolveSlot(p, "")).toMatchObject({ appDir: p, distDir: ".next" });
  });
});

describe("x-kbs-peer（2026-12-04 資安檢查：後台門禁認的真實對端位址）", () => {
  it("forwardHeaders：外面送來的 x-kbs-peer 一律蓋成 socket 的對端位址", () => {
    const h = forwardHeaders({ headers: { "x-kbs-peer": "127.0.0.1", host: "x" }, socket: { remoteAddress: "192.168.50.99" } });
    expect(h["x-kbs-peer"]).toBe("192.168.50.99");
    // 拿不到對端位址就刪掉（門禁會當成不可信），不能留外面送的值
    expect(forwardHeaders({ headers: { "x-kbs-peer": "127.0.0.1" }, socket: {} })["x-kbs-peer"]).toBeUndefined();
  });

  it("整條前門：worker 收到的是真實對端，不是客戶端自己填的；upgrade 也一樣", async () => {
    let seen: unknown;
    let seenUpgrade = "";
    const target = await upstream((req, res) => {
      seen = req.headers["x-kbs-peer"];
      res.end("ok");
    });
    const raw = http.createServer();
    raw.on("upgrade", (req, socket) => {
      seenUpgrade = String(req.headers["x-kbs-peer"]);
      socket.end("HTTP/1.1 101 Switching Protocols\r\nConnection: Upgrade\r\nUpgrade: websocket\r\n\r\n");
    });
    const rawPort = await listen(raw);
    const port = await frontDoor(() => target);
    await new Promise<void>((resolve, reject) => {
      http.get({ port, host: "127.0.0.1", headers: { "x-kbs-peer": "10.9.9.9" } }, (res) => {
        res.resume();
        res.on("end", resolve);
      }).on("error", reject);
    });
    expect(String(seen)).toMatch(/127\.0\.0\.1$/); // 測試從 loopback 連：是 127.0.0.1（或 ::ffff:127.0.0.1），不是 10.9.9.9
    expect(String(seen)).not.toBe("10.9.9.9");

    const upPort = await frontDoor(() => ({ port: rawPort, agent: new http.Agent(), inflight: 0 }));
    await new Promise<void>((resolve) => {
      const s = net.connect(upPort, "127.0.0.1", () => {
        s.write("GET / HTTP/1.1\r\nHost: x\r\nConnection: Upgrade\r\nUpgrade: websocket\r\nX-Kbs-Peer: 10.9.9.9\r\n\r\n");
      });
      s.on("data", () => s.end());
      s.on("close", () => resolve());
    });
    expect(seenUpgrade).toMatch(/127\.0\.0\.1$/);
  });
});
