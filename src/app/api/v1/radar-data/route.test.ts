import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

vi.mock("next/server", async (orig) => ({ ...(await orig<typeof import("next/server")>()), connection: async () => {} }));

import { __closeDb } from "@/features/admin/lib/db";
import { createKey, revokeOwn } from "@/features/radar-data/lib/api-keys";
import { PER_KEY_PER_MIN } from "@/features/radar-data/lib/api-auth";
import { GET as list } from "@/app/api/v1/radar-data/route";
import { GET as file } from "@/app/api/v1/radar-data/[file]/route";
import { parseCsv } from "@/features/radar-data/lib/public-csv";
import { DAILY_COLUMNS, FLIGHT_COLUMNS, PUBLIC_COLUMNS, csvLine } from "@scripts/lib/radar-flights.js";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "radar-api-"));
const row: Record<string, unknown> = { first_seen: "2026-12-03T10:00:12+08:00", last_seen: "2026-12-03T10:05:40+08:00", icao24: "8990ab", callsign: "CAL123", aircraft_type: "A333", airline_icao: "CAL", airline_name: "China Airlines",
  origin_iata: "TPE", destination_iata: "KHH", min_alt_ft: 450, max_alt_ft: 12000, max_gs_kt: 250, reports: 99, squawk: "1234" };
fs.writeFileSync(path.join(dir, "2026-12-03-flights.csv"), "\uFEFF" + csvLine(FLIGHT_COLUMNS) + csvLine(FLIGHT_COLUMNS.map((c: string) => row[c] ?? "")));
fs.writeFileSync(path.join(dir, "secret.csv"), "SECRET");
fs.writeFileSync(path.join(dir, "2026-12-03-tracks.csv"), "\uFEFFtime,icao24,lat,lon\r\n2026-12-03T10:00:00+08:00,8990F2,22.57321,120.34567\r\n"); // 航跡點檔（有座標）：只有站長後台
const dailyRow: Record<string, unknown> = { date: "2026-11-21", unique_aircraft: 40, peak_concurrent: 3, uptime_pct: 99.5, polls: 409, airlines: "CAL:11 EVA:6", top_airline: "CAL", hour_peak_20: 0, hour_peak_21: 3 };
fs.writeFileSync(path.join(dir, "daily-history.csv"), "\uFEFF" + csvLine(DAILY_COLUMNS) + csvLine(DAILY_COLUMNS.map((c: string) => dailyRow[c] ?? "")));

let n = 0;
const ip = () => `203.0.113.${++n}`; // 每個測試換 IP（限流器在模組裡，不能重設）
const call = (h: (r: Request, c: { params: Promise<{ file: string }> }) => Promise<Response>, url: string, headers: Record<string, string> = {}, name = "") =>
  h(new Request(`https://kbs0830.com${url}`, { headers: { "cf-connecting-ip": ip(), ...headers } }), { params: Promise.resolve({ file: name }) });
const bearer = (k: string) => ({ authorization: `Bearer ${k}` });

beforeEach(() => { vi.stubEnv("ADMIN_DB_FILE", ":memory:"); vi.stubEnv("RADAR_CSV_DIR", dir); });
afterEach(() => { __closeDb(); vi.unstubAllEnvs(); });

describe("/api/v1/radar-data", () => {
  it("沒有金鑰、錯的金鑰 → 401（帶 WWW-Authenticate）；金鑰放網址 → 400，不當成有效", async () => {
    const { key } = createKey("a@nkust.edu.tw");
    for (const h of [{}, bearer("kbsr_wrong"), { authorization: key }, { authorization: `Basic ${key}` }]) {
      const r = await call(list, "/api/v1/radar-data", h);
      expect(r.status).toBe(401);
      expect(r.headers.get("www-authenticate")).toMatch(/Bearer/);
    }
    expect((await call(list, `/api/v1/radar-data?key=${key}`)).status).toBe(400);
    expect((await call(file, `/api/v1/radar-data/x?api_key=${key}`, {}, "2026-12-03-flights.csv")).status).toBe(400);
  });

  it("對的金鑰：清單回公開版大小；撤銷後 401", async () => {
    const { key } = createKey("a@nkust.edu.tw");
    const r = await call(list, "/api/v1/radar-data", bearer(key));
    expect(r.status).toBe(200);
    const body = await r.json();
    expect(body.files.map((f: { name: string }) => f.name)).toEqual(["daily-history.csv", "2026-12-03-flights.csv"]);
    expect(r.headers.get("cache-control")).toContain("no-store");
    revokeOwn("a@nkust.edu.tw");
    expect((await call(list, "/api/v1/radar-data", bearer(key))).status).toBe(401);
  });

  it("CSV 只有公開版欄位（沒有 icao24、起降地、squawk、最低高度、秒級時間）", async () => {
    const { key } = createKey("a@nkust.edu.tw");
    const r = await call(file, "/api/v1/radar-data/2026-12-03-flights.csv", bearer(key), "2026-12-03-flights.csv");
    expect(r.status).toBe(200);
    expect(r.headers.get("content-type")).toContain("text/csv");
    expect(r.headers.get("content-disposition")).toContain("attachment");
    const text = await r.text();
    expect(parseCsv(text)[0]).toEqual(PUBLIC_COLUMNS.flights);
    for (const v of ["8990ab", "TPE", "KHH", "1234", "icao24", "squawk", "min_alt_ft"]) expect(text).not.toContain(v);
    expect(text).not.toMatch(/T\d{2}:\d{2}:\d{2}/);
  });

  it("?format=json：同一份欄位，數字欄位是數字", async () => {
    const { key } = createKey("a@nkust.edu.tw");
    const r = await call(file, "/api/v1/radar-data/2026-12-03-flights.csv?format=json", bearer(key), "2026-12-03-flights.csv");
    const body = await r.json();
    expect(body.columns).toEqual(PUBLIC_COLUMNS.flights);
    expect(Object.keys(body.rows[0])).toEqual(PUBLIC_COLUMNS.flights);
    expect(body.rows[0].max_alt_ft).toBe(12000);
    expect(body.rows[0].callsign).toBe("CAL123");
    expect((await call(file, "/api/v1/radar-data/x?format=xml", bearer(key), "2026-12-03-flights.csv")).status).toBe(400);
  });

  it("每日歷史：CSV 與 ?format=json（數字欄位是數字、date 是字串、24 欄 hour_peak）", async () => {
    const { key } = createKey("a@nkust.edu.tw");
    const c = await call(file, "/api/v1/radar-data/daily-history.csv", bearer(key), "daily-history.csv");
    expect(c.status).toBe(200);
    expect(parseCsv(await c.text())[0]).toEqual(DAILY_COLUMNS);
    const j = await (await call(file, "/api/v1/radar-data/daily-history.csv?format=json", bearer(key), "daily-history.csv")).json();
    expect(j.columns).toEqual(DAILY_COLUMNS);
    expect(j.rows[0]).toMatchObject({ date: "2026-11-21", unique_aircraft: 40, peak_concurrent: 3, uptime_pct: 99.5, polls: 409, airlines: "CAL:11 EVA:6", top_airline: "CAL", hour_peak_20: 0, hour_peak_21: 3, hour_peak_00: "" });
  });

  it.each(["../secret.csv", "secret.csv", "2026-12-03-tracks.csv", "2026-12-03-tracks.csv?format=json", "2026-12-03-flights.csv/../secret.csv", "2026-12-03-other.csv", "2026-12-04-flights.csv", ""])("檔名 %j → 404", async (name) => {
    const { key } = createKey("a@nkust.edu.tw");
    const r = await call(file, "/api/v1/radar-data/x", bearer(key), name);
    expect(r.status).toBe(404);
    expect(await r.text()).not.toContain("SECRET");
  });

  it("有效的 nkust 金鑰：清單看不到航跡檔、直接要 -tracks.csv（CSV 與 JSON）也是 404，內容不外流", async () => {
    const { key } = createKey("a@nkust.edu.tw");
    const body = await (await call(list, "/api/v1/radar-data", bearer(key))).json();
    expect(JSON.stringify(body)).not.toContain("tracks");
    for (const q of ["", "?format=json", "?format=csv"]) {
      const r = await call(file, `/api/v1/radar-data/x${q}`, bearer(key), "2026-12-03-tracks.csv");
      expect(r.status).toBe(404);
      const t = await r.text();
      expect(t).not.toContain("22.57321");
      expect(t).not.toContain("8990F2");
    }
  });

  it(`頻率限制：每把金鑰每分鐘 ${PER_KEY_PER_MIN} 次，第 ${PER_KEY_PER_MIN + 1} 次 429；另一把不受影響`, async () => {
    const a = createKey("a@nkust.edu.tw").key;
    const b = createKey("b@nkust.edu.tw").key;
    for (let i = 0; i < PER_KEY_PER_MIN; i++) expect((await call(list, "/api/v1/radar-data", bearer(a))).status).toBe(200);
    const limited = await call(list, "/api/v1/radar-data", bearer(a));
    expect(limited.status).toBe(429);
    expect(limited.headers.get("retry-after")).toBe("60");
    expect((await call(list, "/api/v1/radar-data", bearer(b))).status).toBe(200);
  });

  it("同一個 IP 一直猜錯金鑰 → 多次後 429", async () => {
    const same = { "cf-connecting-ip": "198.51.100.7" };
    const codes: number[] = [];
    for (let i = 0; i < 25; i++) codes.push((await list(new Request("https://kbs0830.com/api/v1/radar-data", { headers: { ...same, authorization: "Bearer kbsr_nope" } }))).status);
    expect(codes.slice(0, 20).every((c) => c === 401)).toBe(true);
    expect(codes.at(-1)).toBe(429);
  });
});
