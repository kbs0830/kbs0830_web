import { describe, expect, it } from "vitest";
import { plainText } from "@/features/blog/lib/plain-text";

describe("部落格搜尋用純文字", () => {
  it("拿掉 Markdown 標記，程式碼內容留著", () => {
    expect(plainText("## 標題\n\n**粗** 跟 `code` 跟 [連結](/x)\n\n```ps1\nStop-Service X\n```")).toBe("標題 粗 跟 code 跟 連結 Stop-Service X");
  });
});
