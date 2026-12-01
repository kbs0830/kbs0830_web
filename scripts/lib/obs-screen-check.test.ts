import zlib from "node:zlib";
import { describe, expect, it } from "vitest";
import { analyzePng, createScreenTracker, decodePng } from "./obs-screen-check.js";

/** 測試用的最小 PNG 編碼器：RGB 8 位元，每列輪流用 None／Sub／Up 濾鏡，順便測解碼器的濾鏡還原 */
function crc32(buf: Buffer) {
  let c, crc = 0xffffffff;
  for (const byte of buf) {
    c = (crc ^ byte) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, "latin1"), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(w: number, h: number, px: (x: number, y: number) => [number, number, number]) {
  const rows: Buffer[] = [];
  let prev = Buffer.alloc(w * 3);
  for (let y = 0; y < h; y++) {
    const row = Buffer.alloc(w * 3);
    for (let x = 0; x < w; x++) row.set(px(x, y), x * 3);
    const f = y % 3; // 0 None, 1 Sub, 2 Up
    const out = Buffer.alloc(w * 3 + 1);
    out[0] = f;
    for (let i = 0; i < w * 3; i++) {
      const a = i >= 3 ? row[i - 3] : 0;
      out[i + 1] = (row[i] - (f === 1 ? a : f === 2 ? prev[i] : 0)) & 255;
    }
    rows.push(out); prev = row;
  }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", ihdr), chunk("IDAT", zlib.deflateSync(Buffer.concat(rows))), chunk("IEND", Buffer.alloc(0))]);
}

// 樣本的比例對照實際量的結果（見 obs-screen-check.js 註解）：雷達畫面約 1% 淺色字、錯誤頁幾乎全白
const radar = png(320, 180, (x, y) => (x % 40 < 3 && y > 20 && y < 24 ? [200, 220, 240] : [12 + (y >> 3), 22 + (x >> 5), 40]));
const cloudflare502 = png(320, 180, (x, y) => (y > 90 && y < 120 && x > 20 && x < 300 ? [244, 244, 244] : y < 30 && x < 100 ? [49, 49, 49] : [255, 255, 255]));
const chromeError = png(320, 180, () => [255, 255, 255]);

describe("obs-screen-check", () => {
  it("解碼：濾鏡還原後的像素跟原圖一致", () => {
    const d = decodePng(png(8, 6, (x, y) => [x * 30, y * 40, (x + y) * 10]));
    expect(d.width).toBe(8);
    expect([d.rgb[(3 * 8 + 5) * 3], d.rgb[(3 * 8 + 5) * 3 + 1], d.rgb[(3 * 8 + 5) * 3 + 2]]).toEqual([150, 120, 80]);
  });
  it("正常雷達畫面不是錯誤頁", () => {
    const r = analyzePng(radar);
    expect(r.isError).toBe(false);
    expect(r.meanLuma).toBeLessThan(60);
    expect(r.lightRatio).toBeLessThan(0.05);
  });
  it("Cloudflare 502 頁、Chrome 錯誤頁（白底）是錯誤頁", () => {
    expect(analyzePng(cloudflare502).isError).toBe(true);
    expect(analyzePng(chromeError).isError).toBe(true);
  });
  it("不是 PNG 會丟例外（呼叫端當這次看不出來）", () => {
    expect(() => analyzePng(Buffer.from("hello world"))).toThrow();
  });
});

describe("createScreenTracker", () => {
  it("錯誤頁連 3 次刷新，第 4 次才通知，之後不重複通知；恢復後歸零", () => {
    const t = createScreenTracker({ maxRefresh: 3 });
    expect(t.observe(false)).toBe("ok");
    expect([t.observe(true), t.observe(true), t.observe(true)]).toEqual(["refresh", "refresh", "refresh"]);
    expect(t.observe(true)).toBe("alert");
    expect(t.observe(true)).toBe("wait");
    expect(t.observe(false)).toBe("ok");
    expect(t.observe(true)).toBe("refresh"); // 重新計
  });
  it("刷新一次就好了：不通知", () => {
    const t = createScreenTracker();
    expect(t.observe(true)).toBe("refresh");
    expect(t.observe(false)).toBe("ok");
    expect(t.refreshes).toBe(0);
  });
});
