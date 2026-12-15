import { describe, expect, it } from "vitest";
import { TOOL_EN } from "@/shared/registry/tool-en";
import { describeCron, parseCron, CRON_PRESETS } from "@/features/timestamp/lib/cron";
import { analyzeCsp, EXAMPLE } from "@/features/csp/lib/csp";
import { checkTunnelConfig, parseTunnelConfig, SAMPLE_CONFIG } from "@/features/csp/lib/tunnel-config";
import { base64Decode, decodeJwt, urlDecode } from "@/features/timestamp/lib/encode";
import { allRouteSlugs, routeInfo } from "@/features/airport-distance/lib/popular-routes";
import { relative } from "@/features/timestamp/lib/timestamp";
import { AIRPORT_NAME_EN, data, ymLabelEn } from "@/features/air-travel-stats/lib/aviation-stats";
import { hasEnglish } from "@/shared/i18n/config";

// 小工具英文版（2026-12-02）：英文輸出不能有漢字（e2e/i18n.spec.ts 只掃得到畫面上有出現的狀態，這裡把函式的各種輸出都掃一遍）
const HAN = /\p{Script=Han}/u;
const noHan = (s: string) => expect(s, s).not.toMatch(HAN);

describe("工具英文版：沒有漢字", () => {
  it("工具名稱表：每個有英文版的工具都有條目、字串沒有漢字", () => {
    for (const [href, v] of Object.entries(TOOL_EN)) {
      noHan(v.name);
      noHan(v.desc);
      expect(hasEnglish(href), href).toBe(true);
    }
  });

  it("cron：預設範例與各種寫法的白話與錯誤訊息", () => {
    for (const p of CRON_PRESETS) {
      noHan(p.labelEn);
      noHan(describeCron(parseCron(p.expr, "en"), "en"));
    }
    for (const e of ["0 9 1,15 * 1-5", "*/10 8-18 * 3,6 *", "5/15 * * * *", "0 0 29 2 *", "30 4 * JAN MON"]) noHan(describeCron(parseCron(e, "en"), "en"));
    for (const bad of ["", "* * *", "@foo", "61 * * * *", "a-b * * * *", "*/0 * * * *", "1,,2 * * * *", "5-1 * * * *", "1/2/3 * * * *"]) {
      expect(() => parseCron(bad, "en"), bad).toThrow();
      try {
        parseCron(bad, "en");
      } catch (e) {
        noHan((e as Error).message);
      }
    }
    expect(describeCron(parseCron("*/5 * * * *", "en"), "en")).toBe("Every 5 minutes");
    expect(describeCron(parseCron("0 9 * * 1-5", "en"), "en")).toBe("At 09:00, on Monday through Friday");
  });

  it("CSP：範例與常見壞寫法的結果沒有漢字", () => {
    const samples = [EXAMPLE, "Content-Security-Policy-Report-Only: script-src * 'unsafe-eval' https: data:; foo-src x; script-src y; plugin-types a; referrer b", "default-src 'none'; script-src 'nonce-abc' 'strict-dynamic'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; report-to x; upgrade-insecure-requests", "script-src 'strict-dynamic' https://*.example.com https://cdn.jsdelivr.net; style-src 'unsafe-inline' http:", ""];
    for (const s of samples) {
      const r = analyzeCsp(s, "en");
      for (const f of r.findings) {
        noHan(f.text);
        if (f.fix) noHan(f.fix);
      }
      for (const d of r.directives) noHan(d.explain);
    }
  });

  it("Tunnel：範例與各種錯誤", () => {
    const cfgs = [SAMPLE_CONFIG, "ingress:\n  - hostname: a.example.com\n    service: localhost:80\n  - hostname: test.*.example.com\n    service: http_status:99", "warp-routing:\n  enabled: true\ningress:\n  - service: http_status:404\n  - hostname: a.com\n  - hostname: https://x.com/p\n    service: http://x", "tunnel: x\nfoo: bar"];
    for (const c of cfgs) for (const i of checkTunnelConfig(parseTunnelConfig(c), "en")) noHan(i.text);
  });

  it("Base64／URL／JWT：錯誤訊息", () => {
    for (const r of [base64Decode("", undefined, "en"), base64Decode("!!", undefined, "en"), base64Decode("A", undefined, "en"), base64Decode("//8=", undefined, "en"), urlDecode("%E4%B8", "en")]) if (!r.ok) noHan(r.error);
    for (const t of ["abc", "a.b.c", "eyJhIjoxfQ.@@@.x", "eyJhIjoxfQ.bm90anNvbg.x"]) {
      const r = decodeJwt(t, 0, "en");
      if (!r.ok) noHan(r.error);
    }
    noHan(relative(new Date(0), 100000, "en"));
    expect(relative(new Date(0), 3 * 3600 * 1000, "en")).toBe("3 hours ago");
  });

  it("熱門航線：100 頁的英文文案（含問答）都沒有漢字", () => {
    for (const slug of allRouteSlugs()) {
      const r = routeInfo(slug)!;
      for (const s of [r.en.title, r.en.description, r.en.answer, r.en.zone, r.en.time, r.from.labelEn, r.to.labelEn, r.from.nameEn, r.to.nameEn]) noHan(s);
      for (const f of r.en.flights) noHan(f.airline ?? "");
      noHan(r.en.h1);
      for (const q of r.en.faq) noHan(q.q + q.a);
      for (const a of [r.from, r.to]) noHan(`${a.snEn}${a.blurbEn ?? ""}`);
    }
  });

  it("台日航空統計：每個機場都有英文名、月份英文", () => {
    for (const list of Object.values(data.airports)) for (const a of list) expect(AIRPORT_NAME_EN[a.name], a.name).toBeTruthy();
    for (const v of Object.values(AIRPORT_NAME_EN)) noHan(v);
    expect(ymLabelEn("2026-10")).toBe("October 2026");
  });
});
