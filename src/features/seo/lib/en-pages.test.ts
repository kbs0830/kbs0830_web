import { describe, expect, it, vi } from "vitest";
import type { SiteFacts } from "@/features/ops/lib/colophon";
import { TOOLS } from "@/features/developers/lib/mcp";
import { API_ENDPOINTS } from "@/features/developers/lib/public-api";
import { nowItems, nowItemsEn, usesGroups } from "@/features/seo/lib/page-content";
import { markdownPaths, renderMarkdown } from "@/features/seo/lib/markdown";
import { englishPath } from "@/shared/i18n/config";
import { durationTextEn } from "@/shared/format";
import { colophonEdgeLabelEn, colophonNodesEn } from "@/features/ops/lib/colophon-en";
import { apiEndpointDescEn, mcpToolDescEn } from "@/features/developers/lib/developers-en";

vi.mock("server-only", () => ({}));

// 英文版 /en/now、/en/uses、/en/developers、/en/colophon（2026-12-01 雙語版第三階段）。
// 中英是「同一份清單的兩種文字」：少翻一條、多一條、留了漢字，這裡都擋下來（畫面上的漏翻另外有 e2e/i18n.spec.ts）。
const HAN = /\p{Script=Han}/u;
const noHan = (text: string, where: string) => expect(HAN.exec(text)?.[0], `${where}：${text.slice(0, 40)}`).toBeUndefined();

describe("/en/now、/en/uses 的資料", () => {
  it("近況：英文跟中文一樣多條、沒有漢字", () => {
    expect(nowItemsEn).toHaveLength(nowItems.length);
    nowItemsEn.forEach((t, i) => noHan(t, `nowItemsEn[${i}]`));
  });

  it("工具清單：每一組、每一項都有英文，名稱是中文的要有 nameEn", () => {
    for (const g of usesGroups) {
      noHan(g.titleEn, g.title);
      for (const i of g.items) {
        noHan(i.nameEn ?? i.name, `${g.title} 的 ${i.name}（要加 nameEn）`);
        expect(i.detailEn.length, i.name).toBeGreaterThan(5);
        noHan(i.detailEn, i.name);
      }
    }
  });
});

describe("/en/developers 的說明", () => {
  it("API 端點：每個端點都有英文說明，沒有多的", () => {
    expect(Object.keys(apiEndpointDescEn).toSorted()).toEqual(API_ENDPOINTS.map(([p]) => p).toSorted());
    for (const [p, d] of Object.entries(apiEndpointDescEn)) noHan(d, p);
  });

  it("MCP 工具：每個工具都有英文說明，沒有多的", () => {
    expect(Object.keys(mcpToolDescEn).toSorted()).toEqual(TOOLS.map((t) => t.name).toSorted());
    for (const [name, d] of Object.entries(mcpToolDescEn)) noHan(d, name);
  });
});

describe("/en/colophon 的說明卡", () => {
  const facts = (over: Partial<SiteFacts> = {}): SiteFacts => ({
    slot: ".next-a",
    processUptime: 3 * 86400 + 5 * 3600,
    memoryMB: 180,
    lastDeploy: "2026-12-01T06:32:00Z",
    deploys90: 300,
    rollbacks90: 4,
    autoRestarts90: 2,
    uptime30: 0.9987,
    cloudflare30: { uniques: 1234, requests: 56789 },
    visitors: 4321,
    lastBackup: "2026-12-01T00:10:00Z",
    radar: { online: true, aircraftNow: 12 },
    gpu: { name: "NVIDIA GeForce RTX 3070", utilization: 3, tempC: 45, powerW: 30, memUsedMB: 1200, memTotalMB: 8192 } as SiteFacts["gpu"],
    ...over,
  });
  // 中文版的 id 跟每張卡的段落數（features/ops/lib/colophon-nodes.ts 的 nodes()；那支 import 了 server 專用的東西，這裡不直接拉進來）
  // backup 3 段：2026-12-13 b6d3fff5 中英文都補了「Azure 東亞備援」那段，這張表當時沒跟著改
  const ZH: Record<string, number> = { visitor: 1, cloudflare: 3, tunnel: 2, server: 2, next: 6, data: 2, mail: 2, watchdog: 2, deploy: 3, backup: 3, radar: 1 };

  it("id 跟中文版一樣、每張卡的段落數一樣", () => {
    const en = colophonNodesEn(facts());
    expect(Object.keys(en).toSorted()).toEqual(Object.keys(ZH).toSorted());
    for (const [id, n] of Object.entries(en)) expect(n.body, id).toHaveLength(ZH[id]);
  });

  it("各種狀態（有／沒有 Cloudflare 數字、雷達離線、沒有顯卡、可用率還沒累積）都沒有漢字", () => {
    const variants = [
      facts(),
      facts({ cloudflare30: null, uptime30: null, radar: null, gpu: null, lastDeploy: null, lastBackup: null, processUptime: 20 }),
      facts({ radar: { online: false, aircraftNow: 0 } }),
    ];
    for (const f of variants) {
      for (const [id, n] of Object.entries(colophonNodesEn(f))) {
        for (const t of [n.title, n.live, n.heading, ...n.body, ...(n.facts ?? []), ...(n.links ?? []).map((l) => l.label)]) noHan(t, id);
      }
    }
    for (const t of Object.values(colophonEdgeLabelEn)) noHan(t, "edge");
  });

  it("連結：有英文版的頁面連英文版，只有中文的頁面在字面上寫 (in Chinese)", () => {
    for (const n of Object.values(colophonNodesEn(facts()))) {
      for (const l of n.links ?? []) {
        if (l.href.startsWith("/en/")) continue;
        expect(englishPath(l.href), `${l.href} 有英文版，應該連 /en${l.href}`).toBeNull();
        expect(l.label, l.href).toContain("(in Chinese)");
      }
    }
  });

  it("英文的經過時間：只留最大兩個單位、單複數、不到一分鐘", () => {
    expect(durationTextEn(3 * 86400 + 5 * 3600 + 120)).toBe("3 days 5 hours");
    expect(durationTextEn(86400)).toBe("1 day");
    expect(durationTextEn(3600 + 60)).toBe("1 hour 1 minute");
    expect(durationTextEn(8 * 60 + 59)).toBe("8 minutes");
    expect(durationTextEn(59)).toBe("under a minute");
    expect(durationTextEn(-5)).toBe("under a minute");
  });
});

describe("Markdown 版", () => {
  it("/en/now、/en/uses、/en/developers 都有，內容是英文（作者欄的本名除外）", () => {
    const paths = markdownPaths();
    for (const p of ["en/now", "en/uses", "en/developers"]) {
      expect(paths).toContain(p);
      const md = renderMarkdown(p)!;
      expect(md).toContain(`Original page: https://kbs0830.com/${p}`);
      // 最後的作者欄刻意放本名（不可見、給 AI 對得上人，CLAUDE.md Key Constraints 1），其他地方不能有漢字
      noHan(md.replace(/^Author: .*$/m, ""), p);
    }
    expect(renderMarkdown("en/developers")).toContain("`get_profile`: Who PINGWEI LI is");
    expect(renderMarkdown("en/uses")).toContain("## Hardware");
  });
});
