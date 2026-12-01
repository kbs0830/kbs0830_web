import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { NextRequest } from "next/server";

// route 的 GET 會呼叫 connection()（Cache Components）；測試直接呼叫、不在 Next 的請求範圍內，換成不做事
vi.mock("next/server", async (importOriginal) => ({ ...(await importOriginal<typeof import("next/server")>()), connection: async () => {} }));

describe("csp-report API route", () => {
  let file: string;
  beforeEach(() => {
    file = path.join(os.tmpdir(), `csp-${Date.now()}-${Math.random()}.json`);
    process.env.CSP_REPORT_FILE = file;
    vi.resetModules();
  });
  afterEach(() => {
    fs.rmSync(file, { force: true });
    delete process.env.CSP_REPORT_FILE;
  });

  const post = (body: unknown, headers: Record<string, string> = { "cf-ipcountry": "TW" }) =>
    new NextRequest("http://localhost/api/csp-report", { method: "POST", body: JSON.stringify(body), headers });

  it("舊格式（report-uri）：只留網域跟路徑，不存 query string", async () => {
    const { POST, GET } = await import("./route");
    await POST(
      post({
        "csp-report": {
          "document-uri": "https://kbs0830.com/projects/foodlens-advisor?utm=x",
          "effective-directive": "img-src",
          "blocked-uri": "https://evil.example.com/a.png?token=secret",
        },
      }),
    );
    const body = await (await GET()).json();
    expect(body.reports).toEqual({ "img-src https://evil.example.com @ /projects/slug": 1 });
    expect(JSON.stringify(body)).not.toContain("secret");
  });

  it("新格式（Reporting API 陣列）也收；inline 原樣保留；同一筆累加", async () => {
    const { POST, GET } = await import("./route");
    const r = { type: "csp-violation", body: { documentURL: "https://kbs0830.com/", effectiveDirective: "script-src-elem", blockedURL: "inline" } };
    await POST(post([r, r]));
    expect((await (await GET()).json()).reports).toEqual({ "script-src-elem inline @ /": 2 });
  });

  it("Trusted Types（report-only）：記「sink ← 程式檔」，不存 script-sample 的內容；GET 另外加總", async () => {
    const { POST, GET } = await import("./route");
    const tt = (page: string, sample: string, file: string) => ({
      "csp-report": {
        "document-uri": `https://kbs0830.com${page}`,
        "violated-directive": "require-trusted-types-for",
        "effective-directive": "require-trusted-types-for",
        disposition: "report",
        "blocked-uri": "trusted-types-sink",
        "script-sample": sample,
        "source-file": file,
      },
    });
    await POST(post(tt("/blog/mermaid-post?x=1", "Element innerHTML|<svg id=\"secret-diagram", "https://kbs0830.com/_next/static/chunks/0abc.js")));
    await POST(post(tt("/", "Element innerHTML|<p>hi", "https://kbs0830.com/_next/static/chunks/0abc.js")));
    // Reporting API 的欄位名稱
    await POST(
      post([
        { type: "csp-violation", body: { documentURL: "https://kbs0830.com/en/blog/x", effectiveDirective: "require-trusted-types-for", sample: "HTMLScriptElement src|https://x", sourceFile: "https://static.cloudflareinsights.com/beacon.min.js" } },
      ]),
    );
    const body = await (await GET()).json();
    expect(body.reports).toEqual({
      "require-trusted-types-for Element innerHTML ← chunks/0abc.js @ /blog/slug": 1,
      "require-trusted-types-for Element innerHTML ← chunks/0abc.js @ /": 1,
      "require-trusted-types-for HTMLScriptElement src ← https://static.cloudflareinsights.com @ /en/blog/slug": 1,
    });
    expect(body.trustedTypes).toEqual({
      total: 3,
      sources: { "Element innerHTML ← chunks/0abc.js": 2, "HTMLScriptElement src ← https://static.cloudflareinsights.com": 1 },
      pages: { "Element innerHTML ← chunks/0abc.js": ["/", "/blog/slug"], "HTMLScriptElement src ← https://static.cloudflareinsights.com": ["/en/blog/slug"] },
    });
    expect(JSON.stringify(body)).not.toContain("secret");
  });

  it("沒經過 Cloudflare（CI、本機）不記", async () => {
    const { POST, GET } = await import("./route");
    const res = await POST(post({ "csp-report": { "blocked-uri": "https://x.com" } }, {}));
    expect(res.status).toBe(204);
    expect((await (await GET()).json()).total).toBe(0);
  });
});
