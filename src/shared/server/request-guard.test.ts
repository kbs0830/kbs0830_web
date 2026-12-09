import { describe, expect, it } from "vitest";
import { RateLimiter, ipKey, readLimitedJson, readLimitedText } from "@/shared/server/request-guard";

const post = (body: string, headers: Record<string, string> = {}) => new Request("http://x/api", { method: "POST", body, headers });

describe("readLimitedText", () => {
  it("上限內照常讀", async () => {
    expect(await readLimitedText(post("hello"), 10)).toBe("hello");
  });
  it("超過上限回 null（不管有沒有帶 content-length）", async () => {
    expect(await readLimitedText(post("x".repeat(50)), 10)).toBeNull();
    expect(await readLimitedText(post("x", { "content-length": "999999" }), 10)).toBeNull();
  });
  it("中文按位元組算", async () => {
    expect(await readLimitedText(post("中文字"), 6)).toBeNull(); // 9 bytes
  });
});

describe("readLimitedJson", () => {
  it("壞 JSON、太大都回 undefined", async () => {
    expect(await readLimitedJson(post('{"a":1}'), 100)).toEqual({ a: 1 });
    expect(await readLimitedJson(post("{壞掉"), 100)).toBeUndefined();
    expect(await readLimitedJson(post('{"a":"' + "x".repeat(200) + '"}'), 100)).toBeUndefined();
  });
});

describe("RateLimiter", () => {
  it("每個 key 的上限、視窗過了就重置", () => {
    const rl = new RateLimiter(1000, 2);
    expect(rl.limited("a", 0)).toBe(false);
    expect(rl.limited("a", 10)).toBe(false);
    expect(rl.limited("a", 20)).toBe(true);
    expect(rl.limited("b", 20)).toBe(false);
    expect(rl.limited("a", 1500)).toBe(false);
  });
  it("全部加起來的上限", () => {
    const rl = new RateLimiter(1000, 10, 3);
    expect([rl.limited("a", 0), rl.limited("b", 0), rl.limited("c", 0), rl.limited("d", 0)]).toEqual([false, false, false, true]);
  });
});

describe("ipKey／RateLimiter 的資安檢查補強（2026-11-30）", () => {
  it("IPv6 只取前 64 位元；IPv4、local、IPv4-mapped 不動", () => {
    expect(ipKey("2001:db8:1:2:aaaa:bbbb:cccc:dddd")).toBe("2001:db8:1:2::/64");
    expect(ipKey("2001:DB8:1:2::1")).toBe("2001:db8:1:2::/64");
    expect(ipKey("2001:db8::1")).toBe("2001:db8:0:0::/64");
    expect(ipKey("203.0.113.5")).toBe("203.0.113.5");
    expect(ipKey("local")).toBe("local");
    expect(ipKey("::ffff:203.0.113.5")).toBe("::ffff:203.0.113.5");
  });
  it("同一個 /64 換位址不能繞過每 IP 上限", () => {
    const rl = new RateLimiter(1000, 2);
    expect(rl.limited("2001:db8:1:2::1", 0)).toBe(false);
    expect(rl.limited("2001:db8:1:2::2", 0)).toBe(false);
    expect(rl.limited("2001:db8:1:2:ffff::3", 0)).toBe(true);
    expect(rl.limited("2001:db8:1:3::1", 0)).toBe(false); // 別的 /64 不受影響
  });
  it("key 超過上限只丟最久沒出現的，不會把所有人的計數歸零", () => {
    const rl = new RateLimiter(1000, 1, Infinity, 3);
    for (const k of ["a", "b", "c"]) expect(rl.limited(k, 0)).toBe(false);
    expect(rl.limited("d", 1)).toBe(false); // 擠掉最舊的 a
    expect(rl.limited("c", 2)).toBe(true); // c 的計數還在
    expect(rl.limited("a", 3)).toBe(false); // a 被丟掉了，重新算
  });
});
