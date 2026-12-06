import { describe, expect, it } from "vitest";
import { modelLabel, plan } from "./dispatch-autoreg.js";

const started = 'Started session "E2E 提速" (session_id: local_53034278-489c-4ff5-87b7-99a681150403, name: e2e-speed). It runs on its own';

describe("dispatch-autoreg", () => {
  it("開 session 成功 → 登記工作中，帶任務、模型、session", () => {
    const p = plan(
      { tool_name: "mcp__ccd_session__start_session", tool_input: { title: "E2E 提速", model: "claude-sonnet-5-5", effort: "medium" }, tool_response: [{ type: "text", text: started }] },
      [],
    );
    expect(p).toEqual({
      name: "e2e-speed",
      fields: { state: "working", session: "local_53034278-489c-4ff5-87b7-99a681150403", task: "E2E 提速", model: "Sonnet 5.5 / medium" },
    });
  });

  it("只是提議卡（沒開始）→ 不登記", () => {
    const p = plan({ tool_name: "mcp__ccd_session__start_session", tool_input: { title: "x" }, tool_response: "Proposed task task_ab12 (proposal card shown)" }, []);
    expect(p).toBeNull();
  });

  it("封存：已合併只補備註；還沒標合併的改成做完等合併並警告", () => {
    const ws = [
      { name: "a", task: "", state: "merged", model: "", note: "已上線", session: "local_a", branch: "", updatedAt: 0 },
      { name: "b", task: "", state: "working", model: "", note: "", session: "local_b", branch: "", updatedAt: 0 },
    ];
    const res = (id: string) => ({ tool_name: "mcp__ccd_session_mgmt__archive_session", tool_input: { session_id: id }, tool_response: `Archived session ${id} ("x").` });
    expect(plan(res("local_a"), ws, 0)?.fields).toEqual({ note: "已上線；1970-01-01 08:00 session 已封存" });
    const b = plan(res("local_b"), ws, 0)!;
    expect(b.fields.state).toBe("review");
    expect((b.fields as { note?: string }).note).toMatch(/漏合/);
    expect(plan(res("local_zzz"), ws)).toBeNull();
    expect(plan({ ...res("local_b"), tool_response: "was not archived: it still has live work" }, ws)).toBeNull();
  });

  it("模型標籤", () => {
    expect(modelLabel("claude-haiku-5-5", "low")).toBe("Haiku 5.5 / low");
    expect(modelLabel(undefined, undefined)).toBe("");
    expect(modelLabel(undefined, "high")).toBe("（同總機）/ high");
  });
});
