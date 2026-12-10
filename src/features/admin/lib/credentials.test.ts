// @vitest-environment node
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// server-only 在 vitest 底下不能 import：換成空模組
vi.mock("server-only", () => ({}));

// 全部用假資料（暫存資料夾），不碰 data/credentials/ 裡的真檔案
let dir: string;
const write = (rel: string, body: string | Buffer) => {
  fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
  fs.writeFileSync(path.join(dir, rel), body);
};
const entry = (over: Record<string, unknown> = {}) => ({
  id: "demo-cert", name: "範例證照", category: "檢定", issuer: "範例機構", date: "2024-01-02",
  certNo: "TEST-0001", level: null, publicOk: "yes", notes: "", source: { type: "drive", url: "https://example.com/x" },
  files: [{ path: "files/a.jpg", label: "正面", preview: "previews/a.webp" }], ...over,
});

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "cred-"));
  vi.stubEnv("CREDENTIALS_DIR", dir);
  write("files/a.jpg", "FAKEJPG");
  write("previews/a.webp", "FAKEWEBP");
  write("files/note.txt", "不是白名單副檔名");
  write("secret.json", "{}"); // files/ 外面的檔案
});
afterEach(() => {
  vi.unstubAllEnvs();
  fs.rmSync(dir, { recursive: true, force: true });
});

const load = async () => await import("./credentials");
const writeList = (entries: unknown[]) => write("credentials.json", JSON.stringify({ version: 1, entries }));

describe("readCredentials", () => {
  it("沒有清單檔或壞掉 → 空陣列，不丟例外", async () => {
    const { readCredentials } = await load();
    expect(readCredentials()).toEqual([]);
    write("credentials.json", "{壞掉");
    expect(readCredentials()).toEqual([]);
    write("credentials.json", JSON.stringify({ entries: "不是陣列" }));
    expect(readCredentials()).toEqual([]);
  });

  it("回傳的檔案只有 fileId，沒有路徑；清單登記了但檔案不在的不列", async () => {
    writeList([entry({ files: [{ path: "files/a.jpg", label: "正面", preview: "previews/a.webp" }, { path: "files/不存在.jpg", label: "壞的" }] })]);
    const { readCredentials } = await load();
    const [c] = readCredentials();
    expect(c.files).toEqual([{ id: "demo-cert~0", label: "正面", kind: "image", hasPreview: true, bytes: 7 }]);
    expect(JSON.stringify(c)).not.toContain("files/a.jpg");
    expect(JSON.stringify(c)).not.toContain(dir);
  });

  it("亂寫的 id、重複的 id 被丟掉；publicOk 不認得的當成 ask", async () => {
    writeList([entry({ id: "../x" }), entry(), entry({ name: "重複" }), entry({ id: "second", publicOk: "maybe", files: [] })]);
    const { readCredentials } = await load();
    expect(readCredentials().map((c) => [c.id, c.publicOk])).toEqual([["demo-cert", "yes"], ["second", "ask"]]);
  });
});

describe("resolveCredentialFile", () => {
  it("登記過的 id 拿得到原檔與預覽；多的參數、不存在的第幾個檔都是 null", async () => {
    writeList([entry()]);
    const { resolveCredentialFile } = await load();
    expect(resolveCredentialFile("demo-cert~0", false)).toMatchObject({ mime: "image/jpeg", name: "a.jpg" });
    expect(resolveCredentialFile("demo-cert~0", true)).toMatchObject({ mime: "image/webp", name: "a.webp" });
    expect(resolveCredentialFile("demo-cert~1", false)).toBeNull();
    expect(resolveCredentialFile("nope~0", false)).toBeNull();
    for (const bad of ["", "demo-cert", "demo-cert~", "demo-cert~0/../x", "../demo-cert~0", "demo-cert~0\0", "DEMO-CERT~0"]) {
      expect(resolveCredentialFile(bad, false), bad).toBeNull();
    }
  });

  it("清單裡寫路徑穿越、files/ 外的檔案、非白名單副檔名 → null", async () => {
    writeList([
      entry({ id: "t1", files: [{ path: "../secret.json" }] }),
      entry({ id: "t2", files: [{ path: "files/../secret.json" }] }),
      entry({ id: "t3", files: [{ path: "files/note.txt" }] }),
      entry({ id: "t4", files: [{ path: path.join(dir, "secret.json") }] }),
      entry({ id: "t5", files: [{ path: "files/a.jpg", preview: "../files/a.jpg" }] }),
    ]);
    const { resolveCredentialFile, readCredentials } = await load();
    for (const id of ["t1", "t2", "t3", "t4"]) expect(resolveCredentialFile(`${id}~0`, false), id).toBeNull();
    expect(resolveCredentialFile("t5~0", true)).toBeNull(); // preview 不能指到 previews/ 外面
    expect(readCredentials().filter((c) => c.files.length > 0).map((c) => c.id)).toEqual(["t5"]);
  });
});
