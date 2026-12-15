// 雷達 → MQTT 事件（lib/radar-mqtt.js）：什麼時候發、發什麼、不能帶座標。
import { describe, expect, it } from "vitest";
import { createRadarEvents, roundAlt } from "./radar-mqtt.js";
import { applySample } from "./radar.js";
import { emptyState, recordFlights } from "./radar-flights.js";

type Plane = { hex: string; flight?: string; seen?: number; alt?: number | string; speed?: number; squawk?: string; track?: number; vert_rate?: number; lat?: number; lon?: number };
const ok = (aircraft: Plane[]) => ({ reachable: true, rxConnected: true, shutdown: false, aircraft });
const down = { reachable: false, rxConnected: false, shutdown: false, aircraft: [] as Plane[] };
const T0 = Date.parse("2026-12-15T10:00:00+08:00");

/** 照 radar.js 的順序跑：applySample → recordFlights → onTick；收集發出去的訊息 */
function rig() {
  const sent: { topic: string; payload: Record<string, unknown>; retain?: boolean }[] = [];
  const ev = createRadarEvents({ publish: (topic, payload, o) => void sent.push({ topic, payload, retain: o?.retain }) });
  let state: unknown = null;
  const flights = emptyState() as { open: Record<string, unknown> };
  const tick = (sample: typeof down, now: number, extra: { types?: Record<string, unknown>; routes?: Record<string, unknown> } = {}) => {
    state = applySample(state, sample, now, extra.types);
    recordFlights(flights, sample, now);
    ev.onTick(sample, now, { state, open: flights.open, types: extra.types ?? {}, routes: extra.routes ?? {} });
  };
  const of = (topic: string) => sent.filter((s) => s.topic === topic);
  return { sent, tick, of };
}

describe("status", () => {
  it("第一輪就發（retain）；讀不到要連續 30 秒才算離線；回來再發一次", () => {
    const r = rig();
    r.tick(ok([]), T0);
    expect(r.of("kbs/radar/status")).toEqual([{ topic: "kbs/radar/status", retain: true, payload: expect.objectContaining({ v: 1, online: true, reason: null }) }]);
    r.tick(down, T0 + 2000);
    r.tick(down, T0 + 28_000);
    expect(r.of("kbs/radar/status")).toHaveLength(1);
    r.tick(down, T0 + 31_000);
    expect(r.of("kbs/radar/status")[1].payload).toMatchObject({ online: false, reason: "unreachable" });
    r.tick(ok([]), T0 + 40_000);
    expect(r.of("kbs/radar/status")[2].payload).toMatchObject({ online: true });
  });
});

describe("stats", () => {
  it("每分鐘一次、retain：現在幾架、今天幾架", () => {
    const r = rig();
    r.tick(ok([{ hex: "a1", flight: "CAL100", seen: 1, alt: 30000 }, { hex: "a2", flight: "EVA200", seen: 1, alt: 12000 }]), T0);
    r.tick(ok([{ hex: "a1", flight: "CAL100", seen: 1, alt: 30000 }]), T0 + 30_000);
    r.tick(ok([{ hex: "a3", flight: "SJX3", seen: 1, alt: 5000 }]), T0 + 61_000);
    const s = r.of("kbs/radar/stats");
    expect(s).toHaveLength(2);
    expect(s[0].retain).toBe(true);
    expect(s[0].payload).toMatchObject({ online: true, aircraftNow: 2, today: { date: "2026-12-15", unique: 2, flights: 2, peak: 2 } });
    expect(s[1].payload).toMatchObject({ aircraftNow: 1, today: { unique: 3, peak: 2 } });
  });
});

describe("aircraft/new", () => {
  it("開機第一輪當下天上的不發；之後新出現的等到呼號才發（60 秒還沒有就發 null）", () => {
    const r = rig();
    r.tick(ok([{ hex: "old", flight: "CAL1", seen: 1, alt: 33000 }]), T0);
    expect(r.of("kbs/radar/aircraft/new")).toHaveLength(0);
    r.tick(ok([{ hex: "old", flight: "CAL1", seen: 1 }, { hex: "b1", seen: 0 }]), T0 + 2000);
    expect(r.of("kbs/radar/aircraft/new")).toHaveLength(0); // 還沒有呼號
    r.tick(ok([{ hex: "b1", flight: "EVA27  ", seen: 0, alt: 12345 }]), T0 + 6000);
    const n = r.of("kbs/radar/aircraft/new");
    expect(n).toHaveLength(1);
    expect(n[0].payload).toMatchObject({ callsign: "EVA27", airline: "EVA", airlineName: "長榮航空", alt: 12000, t: T0 + 2000 });
    r.tick(ok([{ hex: "b1", flight: "EVA27", seen: 0 }]), T0 + 8000);
    expect(r.of("kbs/radar/aircraft/new")).toHaveLength(1); // 同一架不重發
    r.tick(ok([{ hex: "c1", seen: 0, alt: 1500 }]), T0 + 10_000);
    r.tick(ok([{ hex: "c1", seen: 0, alt: 1500 }]), T0 + 71_000);
    expect(r.of("kbs/radar/aircraft/new")[1].payload).toMatchObject({ callsign: null, alt: 2000 });
  });

  it("機型從快取來；5 分鐘沒收到再出現算新的一次", () => {
    const r = rig();
    r.tick(ok([]), T0);
    const types = { d1: { t: "A321" } };
    r.tick(ok([{ hex: "d1", flight: "TTW101", seen: 0, alt: 3000 }]), T0 + 2000, { types });
    expect(r.of("kbs/radar/aircraft/new")[0].payload).toMatchObject({ type: "A321", typeName: expect.any(String) });
    r.tick(ok([]), T0 + 4000, { types });
    r.tick(ok([{ hex: "d1", flight: "TTW101", seen: 0 }]), T0 + 6 * 60_000, { types });
    expect(r.of("kbs/radar/aircraft/new")).toHaveLength(2);
  });
});

describe("emergency", () => {
  it("7700 連續兩輪才發、30 分鐘內同一架不重發；一輪的雜訊不發", () => {
    const r = rig();
    r.tick(ok([]), T0);
    r.tick(ok([{ hex: "e1", flight: "CAL9", seen: 0, squawk: "7600" }]), T0 + 2000);
    r.tick(ok([{ hex: "e1", flight: "CAL9", seen: 0, squawk: "2000" }]), T0 + 4000);
    expect(r.of("kbs/radar/emergency")).toHaveLength(0);
    r.tick(ok([{ hex: "e2", flight: "EVA5", seen: 0, squawk: "7700", alt: 8200 }]), T0 + 6000);
    r.tick(ok([{ hex: "e2", flight: "EVA5", seen: 0, squawk: "7700", alt: 8200 }]), T0 + 8000);
    r.tick(ok([{ hex: "e2", flight: "EVA5", seen: 0, squawk: "7700" }]), T0 + 10_000);
    const e = r.of("kbs/radar/emergency");
    expect(e).toHaveLength(1);
    expect(e[0].payload).toMatchObject({ squawk: "7700", meaning: "一般緊急", callsign: "EVA5", alt: 8000 });
  });
});

describe("khh（小港起降）", () => {
  it("低空起飛往 09 爬升 → departure 一次；開機時已經在起降的不發", () => {
    const r = rig();
    // 開機第一輪：f0 已經是降落中的架次（之前累積的狀態）→ 不發
    r.tick(ok([]), T0);
    const climb = (alt: number, i: number) => ({ hex: "f1", flight: "UIA123", seen: 0, alt, speed: 160, track: 88, vert_rate: 2500 + i });
    for (let i = 0; i < 6; i++) r.tick(ok([climb(200 + i * 400, i)]), T0 + 2000 + i * 2000);
    const k = r.of("kbs/radar/khh");
    expect(k).toHaveLength(1);
    expect(k[0].payload).toMatchObject({ op: "departure", opZh: "起飛", callsign: "UIA123", runway: "09", phase: "takeoff" });
  });

  it("起飛時還沒有呼號：等呼號到了才發；60 秒都沒有就發 null", () => {
    const r = rig();
    r.tick(ok([]), T0);
    const climb = (alt: number, flight?: string) => ({ hex: "h1", flight, seen: 0, alt, speed: 160, track: 268, vert_rate: 2500 });
    [300, 900, 1500, 2100].forEach((alt, i) => r.tick(ok([climb(alt)]), T0 + 2000 + i * 2000));
    expect(r.of("kbs/radar/khh")).toHaveLength(0);
    r.tick(ok([climb(2700, "TTW201")]), T0 + 10_000);
    expect(r.of("kbs/radar/khh")).toEqual([expect.objectContaining({ payload: expect.objectContaining({ op: "departure", callsign: "TTW201", runway: "27" }) })]);
    // 另一架一直沒有呼號
    const r2 = rig();
    r2.tick(ok([]), T0);
    for (let i = 0; i < 35; i++) r2.tick(ok([{ hex: "h2", seen: 0, alt: 300 + i * 200, speed: 150, track: 90, vert_rate: 2000 }]), T0 + 2000 + i * 2000);
    expect(r2.of("kbs/radar/khh")).toEqual([expect.objectContaining({ payload: expect.objectContaining({ op: "departure", callsign: null }) })]);
  });

  it("航線目的地是 RCKH、降到 1500 ft 以下 → arrival，帶 IATA 起訖", () => {
    const r = rig();
    r.tick(ok([]), T0);
    const routes = { JAL81: { o: { i: "NRT", c: "RJAA" }, d: { i: "KHH", c: "RCKH" }, at: T0 } };
    const alts = [3200, 2600, 2000, 1400, 900];
    alts.forEach((alt, i) => r.tick(ok([{ hex: "g1", flight: "JAL81", seen: 0, alt, speed: 150, track: 272, vert_rate: -800 }]), T0 + 2000 + i * 2000, { routes }));
    const k = r.of("kbs/radar/khh");
    expect(k).toHaveLength(1);
    expect(k[0].payload).toMatchObject({ op: "arrival", from: "NRT", to: "KHH", callsign: "JAL81" });
  });
});

describe("隱私", () => {
  it("任何 payload 都沒有座標、ICAO 識別碼、距離", () => {
    const r = rig();
    r.tick(ok([]), T0);
    const p = { hex: "abc123", flight: "CAL7", seen: 0, alt: 900, lat: 22.6, lon: 120.3, speed: 150, track: 270, vert_rate: -900, squawk: "7700" };
    for (let i = 0; i < 5; i++) r.tick(ok([{ ...p, alt: 2500 - i * 500 }]), T0 + 2000 + i * 2000, { routes: { CAL7: { o: { c: "RCTP" }, d: { c: "RCKH" } } } });
    expect(new Set(r.sent.map((s) => s.topic))).toEqual(new Set(["kbs/radar/status", "kbs/radar/stats", "kbs/radar/aircraft/new", "kbs/radar/emergency", "kbs/radar/khh"]));
    const json = JSON.stringify(r.sent.map((s) => s.payload));
    for (const bad of ["lat", "lon", "hex", "abc123", "22.6", "120.3", "dist", "bearing", "icao24"]) expect(json).not.toContain(bad);
  });

  it("高度四捨五入到 1,000 ft", () => {
    expect(roundAlt(12499)).toBe(12000);
    expect(roundAlt(12500)).toBe(13000);
    expect(roundAlt("ground")).toBe(0);
    expect(roundAlt(-200)).toBe(0);
    expect(roundAlt(undefined)).toBeNull();
  });
});
