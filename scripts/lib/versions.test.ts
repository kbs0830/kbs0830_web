import { describe, expect, it } from "vitest";
import { diffLevel, parseWinget, realName } from "./versions.js";

describe("versions", () => {
  it("差幾級", () => {
    expect(diffLevel("16.5.0", "16.5.1")).toBe("patch");
    expect(diffLevel("1.96.0", "1.97.0")).toBe("minor");
    expect(diffLevel("6.0.2", "7.0.2")).toBe("major");
    expect(diffLevel("v26.14.0", "26.14.0")).toBe("same");
    expect(diffLevel("2.0.0", "1.9.9")).toBe("ahead");
    expect(diffLevel("", "1.0.0")).toBe("?");
  });

  it("npm 別名查真正的套件名", () => {
    expect(realName("@typescript/native", "npm:typescript@^7.0.2")).toBe("typescript");
    expect(realName("typescript", "npm:@typescript/typescript6@^6.0.2")).toBe("@typescript/typescript6");
    expect(realName("next", "16.5.0")).toBe("next");
  });

  it("解析 winget upgrade（中文表頭、名稱有空白、Unknown 版本、轉圈圈的 \\r）", () => {
    const text = [
      "\r   - \r   \\ \r名稱                   識別碼                      版本                可用                 來源",
      "--------------------------------------------------------------------------------------------------",
      "cloudflared            Cloudflare.cloudflared      2026.11.2           2026.12.0            winget",
      "Epson Scan 2           EPSON.EpsonScan2            Unknown             6.7.89.1             winget",
      "Ollama version 0.40.19 Ollama.Ollama               0.40.19             0.40.21              winget",
      "13 個升級可供使用。",
    ].join("\n");
    expect(parseWinget(text)).toEqual([
      { name: "cloudflared", id: "Cloudflare.cloudflared", version: "2026.11.2", available: "2026.12.0" },
      { name: "Epson Scan 2", id: "EPSON.EpsonScan2", version: "Unknown", available: "6.7.89.1" },
      { name: "Ollama version 0.40.19", id: "Ollama.Ollama", version: "0.40.19", available: "0.40.21" },
    ]);
  });
});
