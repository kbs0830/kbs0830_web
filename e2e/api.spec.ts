import { expect, test } from "@playwright/test";

// 公開 API（/api/v1）跟 MCP（/mcp）：真的打 server，確認狀態碼、CORS、JSON 格式（2026-11-21，TODO A9／A10）
test("API：入口、清單、單筆、不存在的 slug 404、CORS", async ({ request }) => {
  const index = await request.get("/api/v1");
  expect(index.status()).toBe(200);
  expect(index.headers()["access-control-allow-origin"]).toBe("*");
  const { endpoints } = await index.json();
  expect(endpoints.projects).toContain("/api/v1/projects");

  const list = await (await request.get("/api/v1/projects")).json();
  expect(list.projects.length).toBeGreaterThan(5);
  const one = await request.get(`/api/v1/projects/${list.projects[0].slug}`);
  expect(one.status()).toBe(200);
  expect((await one.json()).sections).toBeDefined();
  expect((await request.get("/api/v1/projects/does-not-exist")).status()).toBe(404);

  const posts = await (await request.get("/api/v1/posts")).json();
  const post = await (await request.get(`/api/v1/posts/${posts.posts[0].slug}`)).json();
  expect(post.content.length).toBeGreaterThan(100);

  const spec = await (await request.get("/api/v1/openapi.json")).json();
  expect(spec.openapi).toBe("3.1.0");
  for (const p of ["/profile", "/now", "/flights", "/radar"]) expect((await request.get(`/api/v1${p}`)).status()).toBe(200);
});

test("API：/api/v1/radar 是統計版——有數字、沒有位置，openapi 有登記", async ({ request }) => {
  const r = await request.get("/api/v1/radar");
  expect(r.status()).toBe(200);
  expect(r.headers()["access-control-allow-origin"]).toBe("*");
  expect(r.headers()["cache-control"]).toBe("public, max-age=60");
  const body = await r.json();
  expect(typeof body.configured).toBe("boolean");
  expect(JSON.stringify(body)).not.toMatch(/"(lat|lon|lng|latitude|longitude|dist\w*|icao24|flightsNow)"/i);
  expect((await (await request.get("/api/v1")).json()).endpoints.radar).toContain("/api/v1/radar");
  const spec = await (await request.get("/api/v1/openapi.json")).json();
  expect(spec.paths["/radar"].get.operationId).toBe("getRadar");
});

test("MCP：initialize → tools/list → tools/call", async ({ request }) => {
  const rpc = (body: object) => request.post("/mcp", { data: body, headers: { Accept: "application/json, text/event-stream" } });
  const init = await rpc({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "e2e", version: "1" } } });
  expect(init.status()).toBe(200);
  expect((await init.json()).result.protocolVersion).toBe("2025-06-18");
  expect((await rpc({ jsonrpc: "2.0", method: "notifications/initialized" })).status()).toBe(202);
  const tools = await (await rpc({ jsonrpc: "2.0", id: 2, method: "tools/list" })).json();
  expect(tools.result.tools.some((t: { name: string }) => t.name === "search")).toBe(true);
  const hit = await (await rpc({ jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "search", arguments: { query: "Cloudflare" } } })).json();
  expect(hit.result.structuredContent.posts.length + hit.result.structuredContent.projects.length).toBeGreaterThan(0);
  expect((await request.get("/mcp")).status()).toBe(405);
});

// 網站實用工具（2026-12-13）：真的打一輪。測試站不連 Open-Meteo（OPEN_METEO_OFFLINE），天氣快取可能是空的：
// 要回「暫時沒有資料」（available:false＋工具頁網址），不能是錯誤；有快照時要帶資料時間
test("MCP：實用工具（天氣在快取空時回暫時沒有資料、其他計算工具有答案）", async ({ request }) => {
  const rpc = (id: number, name: string, args: object = {}) =>
    request.post("/mcp", { data: { jsonrpc: "2.0", id, method: "tools/call", params: { name, arguments: args } }, headers: { Accept: "application/json, text/event-stream" } }).then((r) => r.json());
  const list = await request.post("/mcp", { data: { jsonrpc: "2.0", id: 1, method: "tools/list" } }).then((r) => r.json());
  const names = list.result.tools.map((t: { name: string }) => t.name);
  for (const n of ["get_japan_weather", "airport_distance", "jr_pass_compare", "get_jpy_rate", "check_power_bank", "get_holidays"]) expect(names).toContain(n);

  const weather = await rpc(2, "get_japan_weather", { city: "福岡" });
  expect(weather.error).toBeUndefined();
  expect(weather.result.isError).toBeUndefined();
  const w = weather.result.structuredContent;
  expect(w.url).toMatch(/\/tools\/fukuoka-weather$/);
  if (w.available) expect(typeof (w.nowDataTime ?? w.forecastDataTime)).toBe("string");
  else expect(w.message).toContain("暫時沒有資料");

  const jpy = (await rpc(3, "get_jpy_rate")).result;
  expect(jpy.isError).toBeUndefined();
  expect(jpy.structuredContent.url).toMatch(/\/tools\/jpy$/);

  const pb = (await rpc(4, "check_power_bank", { mah: 20000 })).result.structuredContent;
  expect(pb).toMatchObject({ wh: 74, class: "ok" });
  const dist = (await rpc(5, "airport_distance", { from: "TPE", to: "FUK" })).result.structuredContent;
  expect(dist.distanceKm).toBeGreaterThan(1000);
  const jr = (await rpc(6, "jr_pass_compare", { preset: "west" })).result.structuredContent;
  expect(jr.verdict.length).toBeGreaterThan(5);
  const hol = (await rpc(7, "get_holidays", { year: 2027 })).result.structuredContent;
  expect(hol.japanLongWeekends.length).toBeGreaterThan(0);
  expect((await rpc(8, "get_japan_weather", { city: "巴黎" })).result.isError).toBe(true);
});
