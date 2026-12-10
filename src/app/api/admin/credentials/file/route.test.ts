// @vitest-environment node
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// connection() 沒有 request scope → 換掉；server-only 換成空模組（跟其他即時 GET 的測試同一招）
vi.mock("next/server", async (orig) => ({ ...(await orig<typeof import("next/server")>()), connection: async () => {} }));
vi.mock("server-only", () => ({}));

// 假資料：暫存資料夾，不碰 data/credentials/
let dir: string;
beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "cred-api-"));
  vi.stubEnv("CREDENTIALS_DIR", dir);
  vi.stubEnv("ADMIN_ALLOW_IPS", "");
  vi.stubEnv("CF_ACCESS_TEAM", "");
  vi.stubEnv("CF_ACCESS_AUD", "");
  vi.stubEnv("ADMIN_EMAIL", "");
  fs.mkdirSync(path.join(dir, "files"));
  fs.mkdirSync(path.join(dir, "previews"));
  fs.writeFileSync(path.join(dir, "files", "a.pdf"), "%PDF-FAKE");
  fs.writeFileSync(path.join(dir, "previews", "a.webp"), "FAKEWEBP");
  fs.writeFileSync(path.join(dir, "credentials.json"), JSON.stringify({ entries: [{ id: "demo", name: "範例", files: [{ path: "files/a.pdf", label: "PDF", preview: "previews/a.webp" }] }] }));
});
afterEach(() => {
  vi.unstubAllEnvs();
  fs.rmSync(dir, { recursive: true, force: true });
});

const get = (qs: string, headers: Record<string, string> = {}) => new NextRequest(`http://localhost/api/admin/credentials/file?${qs}`, { headers });
const call = async (req: NextRequest) => (await import("./route")).GET(req);

describe("GET /api/admin/credentials/file", () => {
  it("門禁沒過 → 404（經過 Cloudflare 但沒有 Access 登入、不在白名單 IP），連存在的檔案也一樣，而且不透露內容", async () => {
    const outsiders: Record<string, string>[] = [{ "cf-connecting-ip": "203.0.113.9" }, { "cf-ipcountry": "JP" }, { "cf-connecting-ip": "203.0.113.9", "cf-access-jwt-assertion": "a.b.c" }];
    for (const h of outsiders) {
      const res = await call(get("id=demo~0", h));
      expect(res.status, JSON.stringify(h)).toBe(404);
      expect(await res.text()).toBe("");
      expect((await call(get("id=demo~0&preview=1", h))).status).toBe(404);
    }
  });

  it("本機（站長）：原檔 200、型別正確、不快取、不收錄；download=1 變附件", async () => {
    const res = await call(get("id=demo~0"));
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("application/pdf");
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(res.headers.get("x-robots-tag")).toContain("noindex");
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    expect(res.headers.get("content-disposition")).toMatch(/^inline; filename\*=UTF-8''a\.pdf$/);
    expect(await res.text()).toBe("%PDF-FAKE");
    expect((await call(get("id=demo~0&download=1"))).headers.get("content-disposition")).toMatch(/^attachment;/);
  });

  it("預覽縮圖走 preview=1", async () => {
    const res = await call(get("id=demo~0&preview=1"));
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("image/webp");
  });

  it("本機：沒登記的 id、路徑穿越、亂格式 → 404（沒有內容）", async () => {
    for (const q of ["", "id=", "id=demo", "id=demo~9", "id=other~0", "id=../files/a.pdf", "id=demo~0/../../credentials.json", "id=..%2Fcredentials.json", "file=files/a.pdf"]) {
      const res = await call(get(q));
      expect(res.status, q).toBe(404);
      expect(await res.text(), q).toBe("");
    }
  });
});
