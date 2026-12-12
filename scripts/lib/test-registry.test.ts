import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import net from "node:net";
import { beingStopped, findOrphans, firstFreePort, markReserved, markStopping, ownerPid, parseListeners, readReservations, releasePort, removeIfOwned, reservePort } from "./test-registry.js";

// 2026-12-07：A 在 stop 3200、B 同時 start 挑到 3200，A 收尾時把 B 的資料夾刪了（B 的 tsc.log ENOENT）
let reg: string;
beforeEach(() => {
  reg = fs.mkdtempSync(path.join(os.tmpdir(), "test-registry-"));
});
afterEach(() => {
  fs.rmSync(reg, { recursive: true, force: true });
});

const A_SERVER = 11111; // A 那台 server（已經被殺掉）
const B_START = process.pid; // B 的 start 行程（活著）

/** 照 test-server.js start 的順序：清掉、建資料夾、寫 reserve.json */
function startB(port: number) {
  const base = path.join(reg, String(port));
  fs.rmSync(base, { recursive: true, force: true });
  fs.mkdirSync(path.join(base, "data"), { recursive: true });
  fs.mkdirSync(path.join(base, "logs"), { recursive: true });
  markReserved(base, B_START);
  fs.writeFileSync(path.join(base, "build.log"), "B 正在 build");
  return base;
}

function serverA(port: number) {
  const base = path.join(reg, String(port));
  fs.mkdirSync(path.join(base, "data"), { recursive: true });
  fs.writeFileSync(path.join(base, "state.json"), JSON.stringify({ port, pid: A_SERVER, base }));
  return base;
}

describe("A 在停、B 同時挑到同一個 port：B 的資料夾要還在", () => {
  it("B 在 A 的 server 死掉後、A 收尾前搶到 port：A 看到 reserve.json 是 B 的，不刪", () => {
    const base = serverA(3200);
    expect(markStopping(base, process.pid)).toBe(true);
    // A 殺掉 server、port 空出來；B（不管有沒有看到標記，例如舊版 test-server）清掉重建資料夾、開始 build
    startB(3200);
    const r = removeIfOwned(base, A_SERVER);
    expect(r).toEqual({ removed: false, owner: B_START });
    expect(fs.readFileSync(path.join(base, "build.log"), "utf8")).toBe("B 正在 build");
  });

  it("B 已經開好 server（state.json 換成 B 的 pid）：也不刪", () => {
    const base = serverA(3200);
    markStopping(base, process.pid);
    startB(3200);
    fs.writeFileSync(path.join(base, "state.json"), JSON.stringify({ port: 3200, pid: 22222 }));
    expect(removeIfOwned(base, A_SERVER)).toEqual({ removed: false, owner: 22222 });
    expect(fs.existsSync(path.join(base, "data"))).toBe(true);
  });

  it("讀不到（state.json、reserve.json 都沒有）：不刪", () => {
    const base = path.join(reg, "3200");
    fs.mkdirSync(path.join(base, "data"), { recursive: true });
    expect(removeIfOwned(base, A_SERVER)).toEqual({ removed: false, owner: null });
    expect(fs.existsSync(base)).toBe(true);
  });

  it("沒人接手：照常刪掉自己的資料夾", () => {
    const base = serverA(3200);
    markStopping(base, process.pid);
    expect(removeIfOwned(base, A_SERVER)).toEqual({ removed: true, owner: A_SERVER });
    expect(fs.existsSync(base)).toBe(false);
  });

  it("不刪的時候拿掉自己放的「正在停」標記（別人的不動）", () => {
    const base = serverA(3200);
    startB(3200);
    markStopping(base, process.pid);
    removeIfOwned(base, A_SERVER);
    expect(fs.existsSync(path.join(base, "stopping.json"))).toBe(false);
  });
});

describe("挑 port：有人正在停的跳過", () => {
  const reserveAll = async (p: number) => ({ p });
  it("A 正在停 3200（標記在、A 活著）：B 挑 3201", async () => {
    markStopping(serverA(3200), process.pid);
    const got = await firstFreePort({ min: 3200, max: 3205, registry: reg, reserve: reserveAll });
    expect(got).toMatchObject({ port: 3201, skipped: [3200] });
  });
  it("標記留下來但放標記的行程死了、或超過 2 分鐘：不算（不會永遠佔著）", async () => {
    const base = serverA(3200);
    markStopping(base, 999_999_999);
    expect(beingStopped(base)).toBe(false);
    markStopping(base, process.pid, Date.now() - 3 * 60_000);
    expect(beingStopped(base)).toBe(false);
    expect(await firstFreePort({ min: 3200, max: 3205, registry: reg, reserve: reserveAll })).toMatchObject({ port: 3200, skipped: [] });
  });
  it("佔不到的跳過；全滿回 null", async () => {
    const got = await firstFreePort({ min: 3200, max: 3202, registry: reg, reserve: async (p) => (p === 3202 ? { p } : null) });
    expect(got?.port).toBe(3202);
    expect(await firstFreePort({ min: 3200, max: 3201, registry: reg, reserve: async () => null })).toBeNull();
  });
  it("資料夾不在就不建標記", () => {
    expect(markStopping(path.join(reg, "3299"))).toBe(false);
    expect(fs.existsSync(path.join(reg, "3299"))).toBe(false);
  });
});

describe("ownerPid／readReservations", () => {
  it("state.json 優先，沒有才看 reserve.json", () => {
    const base = startB(3201);
    expect(ownerPid(base)).toBe(B_START);
    fs.writeFileSync(path.join(base, "state.json"), JSON.stringify({ pid: 33333 }));
    expect(ownerPid(base)).toBe(33333);
  });
  it("只列行程還活著的佔位", () => {
    startB(3201);
    fs.mkdirSync(path.join(reg, "3202"));
    markReserved(path.join(reg, "3202"), 999_999_999);
    expect(readReservations(reg).map((r) => r.port)).toEqual([3201]);
  });
});

describe("孤兒：在聽 3200～3299 但沒有登記", () => {
  const netstat = [
    "  Proto  Local Address          Foreign Address        State           PID",
    "  TCP    0.0.0.0:3000           0.0.0.0:0              LISTENING       100",
    "  TCP    0.0.0.0:3200           0.0.0.0:0              LISTENING       200",
    "  TCP    [::]:3200              [::]:0                 LISTENING       200",
    "  TCP    [::]:3203              [::]:0                 LISTENING       49988",
    "  TCP    127.0.0.1:3204         127.0.0.1:55555        ESTABLISHED     300",
    "  TCP    [::]:3205              [::]:0                 LISTENING       400",
    "  TCP    0.0.0.0:3300           0.0.0.0:0              LISTENING       500",
  ].join("\r\n");
  it("parseListeners：只要 LISTENING、範圍內、IPv4／IPv6 算一次", () => {
    expect([...parseListeners(netstat, 3200, 3299)]).toEqual([
      [3200, 200],
      [3203, 49988],
      [3205, 400],
    ]);
  });
  it("登記過的（state、佔位、號碼牌）不算；沒登記、登記的 pid 不一樣的列出來", () => {
    const orphans = findOrphans(parseListeners(netstat, 3200, 3299), [
      { port: 3200, pid: 200 },
      { port: 3205, pid: 401 },
    ]);
    expect(orphans).toEqual([
      { port: 3203, pid: 49988, registeredPid: null },
      { port: 3205, pid: 400, registeredPid: 401 },
    ]);
  });
});

// 2026-12-12：build 完卡在 holder.close（有人連著佔位 listener 不放）、或崩在 ECONNRESET（連線被 reset），start 都不開 server
describe("reservePort／releasePort：外面有人連到佔位的 port", () => {
  const free = () =>
    new Promise<number>((resolve) => {
      const s = net.createServer().listen(0, () => {
        const p = (s.address() as net.AddressInfo).port;
        s.close(() => resolve(p));
      });
    });

  it("連著不放的連線也不會讓 releasePort 卡住，放掉後 port 馬上能再佔", async () => {
    const port = await free();
    const holder = await reservePort(port);
    expect(holder).not.toBeNull();
    const client = net.connect({ host: "127.0.0.1", port });
    client.on("error", () => {});
    await new Promise((r) => client.once("connect", r));
    const t = Date.now();
    await releasePort(holder!);
    expect(Date.now() - t).toBeLessThan(2000);
    client.destroy();
    const again = await reservePort(port);
    expect(again).not.toBeNull();
    await releasePort(again!);
  });

  it("對方 reset 連線不會丟出沒人接的 error 事件", async () => {
    const port = await free();
    const holder = await reservePort(port);
    const errors: unknown[] = [];
    const onUncaught = (e: unknown) => errors.push(e);
    process.on("uncaughtException", onUncaught);
    const client = net.connect({ host: "127.0.0.1", port });
    client.on("error", () => {});
    await new Promise((r) => client.once("connect", r));
    client.resetAndDestroy();
    await new Promise((r) => setTimeout(r, 200));
    process.off("uncaughtException", onUncaught);
    expect(errors).toEqual([]);
    await releasePort(holder!);
  });

  it("port 已經有人用就回 null", async () => {
    const port = await free();
    const first = await reservePort(port);
    expect(await reservePort(port)).toBeNull();
    await releasePort(first!);
  });
});
