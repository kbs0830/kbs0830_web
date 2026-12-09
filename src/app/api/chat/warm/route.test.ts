import { beforeEach, describe, expect, it, vi } from "vitest";

// 暖機會打本機 Ollama：測試換成計數的假函式
const warmChatModel = vi.fn(async () => true);
const warmRetrieval = vi.fn(async () => true);
vi.mock("@/features/ai/lib/ollama", () => ({ warmChatModel }));
vi.mock("@/features/ai/lib/retrieve", () => ({ warmRetrieval }));

const post = (ua: string) => new Request("http://localhost/api/chat/warm", { method: "POST", headers: { "user-agent": ua } });

describe("/api/chat/warm", () => {
  beforeEach(() => {
    vi.resetModules(); // lastWarm 是模組層級的，每個測試重新載入
    warmChatModel.mockClear();
    warmRetrieval.mockClear();
  });

  it("訪客打開 /ask：真的暖機，3 分鐘內第二次直接回 skipped", async () => {
    const { POST } = await import("./route");
    const first = await (await POST(post("Mozilla/5.0 Chrome/140"))).json();
    expect(first).toEqual({ ok: true, retrieval: true });
    const second = await (await POST(post("Mozilla/5.0 Chrome/140"))).json();
    expect(second).toEqual({ ok: true, skipped: true });
    expect(warmChatModel).toHaveBeenCalledTimes(1);
  });

  it("自己人的工具（部署後的 320px 檢查，UA 有 kbs0830-）：不暖機，也不佔掉 3 分鐘的額度", async () => {
    const { POST } = await import("./route");
    const res = await (await POST(post("Mozilla/5.0 HeadlessChrome/140 kbs0830-e2e"))).json();
    expect(res).toEqual({ ok: true, skipped: true });
    expect(warmChatModel).not.toHaveBeenCalled();
    await POST(post("Mozilla/5.0 Chrome/140"));
    expect(warmChatModel).toHaveBeenCalledTimes(1);
  });

  it("AI 沒開（暖機失敗）：回 200＋ok:false，下一個訪客可以再試", async () => {
    const { POST } = await import("./route");
    warmChatModel.mockResolvedValueOnce(false);
    const res = await POST(post("Mozilla/5.0 Chrome/140"));
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ ok: false });
    await POST(post("Mozilla/5.0 Chrome/140"));
    expect(warmChatModel).toHaveBeenCalledTimes(2);
  });
});
