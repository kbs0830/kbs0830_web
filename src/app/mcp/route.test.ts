import { beforeEach, describe, expect, it, vi } from "vitest";

// route 可能呼叫 next/server 的 connection／after；測試直接呼叫、不在 Next 的請求範圍內，換成不做事
vi.mock("next/server", async (importOriginal) => ({ ...(await importOriginal<typeof import("next/server")>()), connection: async () => {}, after: () => {} }));

const rpc = (body: unknown, headers: Record<string, string> = {}) =>
  new Request("http://localhost/mcp", { method: "POST", headers: { "content-type": "application/json", ...headers }, body: typeof body === "string" ? body : JSON.stringify(body) });
const ping = { jsonrpc: "2.0", id: 1, method: "ping" };

describe("POST /mcp：讀 body 前先擋大小與頻率（健檢 §5.4-D）", () => {
  beforeEach(() => vi.resetModules());

  it("正常請求照過", async () => {
    const { POST } = await import("./route");
    const res = await POST(rpc(ping));
    expect(res.status).toBe(200);
    expect((await res.json()).id).toBe(1);
  });

  it("Content-Length 宣告超過上限 → 不讀 body 直接 413", async () => {
    const { POST } = await import("./route");
    const req = rpc(ping, { "content-length": String(10 * 1024 * 1024) });
    const text = vi.spyOn(req, "text");
    expect((await POST(req)).status).toBe(413);
    expect(text).not.toHaveBeenCalled();
  });

  it("沒宣告長度的大 body（chunked）邊讀邊算，超過上限就停止讀取並 413", async () => {
    const { POST } = await import("./route");
    let pulled = 0;
    const stream = new ReadableStream<Uint8Array>({
      pull(c) {
        pulled += 1;
        c.enqueue(new Uint8Array(16 * 1024));
        if (pulled > 1000) c.close();
      },
    });
    const req = new Request("http://localhost/mcp", { method: "POST", body: stream, duplex: "half" } as RequestInit);
    expect((await POST(req)).status).toBe(413);
    expect(pulled).toBeLessThan(20); // 64KB 上限，不會把整串讀完
  });

  it("剛好在上限內的 body 照過；壞 JSON 回 400", async () => {
    const { POST } = await import("./route");
    expect((await POST(rpc("{bad"))).status).toBe(400);
  });

  it("同一個 IP 太快 → 429（連壞請求、不合法請求也算），別的 IP 不受影響", async () => {
    const { POST } = await import("./route");
    const from = (ip: string) => rpc("{bad", { "cf-connecting-ip": ip });
    for (let i = 0; i < 300; i++) expect((await POST(from("203.0.113.5"))).status).toBe(400);
    const limited = await POST(from("203.0.113.5"));
    expect(limited.status).toBe(429);
    expect(limited.headers.get("retry-after")).toBe("60");
    expect((await POST(rpc(ping, { "cf-connecting-ip": "203.0.113.6" }))).status).toBe(200);
  });
});
