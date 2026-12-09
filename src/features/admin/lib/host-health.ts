import "server-only";
import type { ViewBlock, ViewTile } from "@/features/admin/components/AdminView";
import { dataFile, readJsonFile } from "@/shared/server/data-file";
import { twDateTime } from "@/shared/format";
import { LIMITS, WARN } from "@scripts/lib/host-limits.js";

// 桌機（正式站主機）的硬體紀錄 → /admin/ops 的「主機」區塊（2026-12-02，使用者：「我的主機有問題嗎？…能不能做一個 log 追蹤」）。
// scripts/lib/host-health.js 每 60 秒取樣寫 data/host-health.json（最新一筆＋24 小時歷史＋告警）；每分鐘的完整紀錄在 logs/host/*.jsonl。
// 顏色門檻跟告警門檻都在 scripts/lib/host-limits.js，這裡不另外寫數字。

type Top = { name: string; count: number; cpuPct: number | null; memMB: number };
type Sample = {
  t: number;
  cpu: number | null;
  ram: { usedGB: number; totalGB: number; pct: number } | null;
  commit: { usedGB: number; limitGB: number; pct: number } | null;
  gpu: { util: number | null; vramUsedMB: number | null; vramTotalMB: number | null; tempC: number | null; powerW: number | null; fanPct: number | null; name: string | null } | null;
  disks: Record<string, { sizeGB: number; freeGB: number; busy: number | null }>;
  procs: { total: number; node: number; chrome: number } | null;
  testServers: number | null;
  top: { cpu: Top[]; mem: Top[] };
};
type HostFile = {
  checkedAt: number;
  error: string | null;
  current: Sample;
  max24h: { cpu: number | null; ram: number | null; commit: number | null; gpu: number | null; gpuTempC: number | null; vram: number | null; cFreeMinGB: number | null };
  diskHealth: { model: string; media: string; status: string; num: number | null }[] | null;
  sampler: { cpuMs: number; startupMs: number | null; perSampleMs: number | null } | null;
  history: { t: number; cpu: number | null; ram: number | null; com: number | null; gpu: number | null; gt: number | null; vram: number | null; c: number | null }[];
  problems?: { key: string; active: boolean; subject: string }[];
};

const STALE_MS = 5 * 60_000; // 每分鐘一筆，漏 4 筆以上就當成停了

const readHost = () => readJsonFile<HostFile>(dataFile("HOST_HEALTH_FILE", "host-health.json"));
const pct = (v: number | null | undefined) => (v == null ? "—" : `${Math.round(v)}%`);
const hi = (v: number | null | undefined, warn: number) => (v == null ? "muted" : v >= warn ? "warn" : "info");
const progs = (list: Top[], cpu: boolean): [string, string][] =>
  list.length
    ? list.map((r) => [`${r.name}${r.count > 1 ? ` ×${r.count}` : ""}`, cpu ? `${r.cpuPct}%・${(r.memMB / 1024).toFixed(1)} GB` : `${(r.memMB / 1024).toFixed(1)} GB${r.cpuPct ? `・CPU ${r.cpuPct}%` : ""}`])
    : [["—", cpu ? "第一筆還沒有（CPU 要兩次取樣相減）" : "沒有資料"]];

function tiles(f: HostFile, now: number): ViewTile[] {
  const c = f.current;
  const stale = now - f.checkedAt > STALE_MS;
  const g = c.gpu;
  const vramPct = g?.vramUsedMB != null && g.vramTotalMB ? (g.vramUsedMB / g.vramTotalMB) * 100 : null;
  const cDisk = c.disks["C:"];
  const others = Object.entries(c.disks).filter(([l]) => l !== "C:");
  return [
    {
      label: "CPU",
      value: stale ? "停了" : pct(c.cpu),
      sub: stale ? `最後一筆 ${twDateTime(f.checkedAt)}` : `24 小時最高 ${pct(f.max24h.cpu)}`,
      tone: stale ? "warn" : hi(c.cpu, WARN.cpuPct),
    },
    {
      label: "記憶體",
      value: pct(c.ram?.pct),
      sub: c.ram ? `${c.ram.usedGB}／${c.ram.totalGB} GB・24h 最高 ${pct(f.max24h.ram)}` : undefined,
      tone: hi(c.ram?.pct, WARN.ramPct),
    },
    {
      label: "認可記憶體",
      value: pct(c.commit?.pct),
      sub: c.commit ? `${c.commit.usedGB}／${c.commit.limitGB} GB` : "讀不到",
      tone: hi(c.commit?.pct, WARN.commitPct),
    },
    {
      label: "GPU",
      value: g ? pct(g.util) : "—",
      sub: g ? `${g.tempC != null ? Math.round(g.tempC) : "—"}°C・${g.powerW ?? "—"} W・風扇 ${g.fanPct ?? "—"}%` : "nvidia-smi 讀不到",
      tone: g?.tempC != null && g.tempC >= WARN.gpuTempC ? "warn" : g ? "info" : "muted",
    },
    {
      label: "VRAM",
      value: pct(vramPct),
      sub: g?.vramUsedMB != null ? `${(g.vramUsedMB / 1024).toFixed(1)}／${((g.vramTotalMB ?? 0) / 1024).toFixed(1)} GB` : undefined,
      tone: hi(vramPct, WARN.vramPct),
    },
    {
      label: "C: 剩餘",
      value: cDisk ? `${Math.round(cDisk.freeGB)} GB` : "—",
      sub: cDisk ? `共 ${Math.round(cDisk.sizeGB)} GB・忙碌 ${pct(cDisk.busy)}` : undefined,
      tone: !cDisk ? "muted" : cDisk.freeGB < WARN.cFreeGB ? "warn" : "info",
    },
    {
      label: "其他磁碟剩餘",
      value: others.length ? others.map(([l, d]) => `${l}${Math.round(d.freeGB)}`).join(" ") : "—",
      sub: others.length ? `GB・忙碌 ${others.map(([l, d]) => `${l}${pct(d.busy)}`).join(" ")}` : undefined,
      tone: others.some(([, d]) => (d.busy ?? 0) >= WARN.diskBusyPct) ? "warn" : "info",
    },
    {
      label: "行程",
      value: c.procs ? `node ${c.procs.node}` : "—",
      sub: c.procs ? `chrome ${c.procs.chrome}・測試站 ${c.testServers ?? "—"} 台・全部 ${c.procs.total}` : undefined,
      tone: c.testServers != null && c.testServers >= 5 ? "warn" : "info",
    },
  ];
}

/** /admin/ops 的主機區塊。還沒有資料（不是正式站、剛上線）就只回一個說明 */
export function hostBlocks(now = Date.now()): ViewBlock[] {
  const f = readHost();
  if (!f?.current) {
    return [{ kind: "tiles", title: "主機", en: "Host", items: [{ label: "狀態", value: "沒有資料", sub: "前門（scripts/server.js，port 3000）還沒取樣過", tone: "muted" }] }];
  }
  const h = f.history ?? [];
  const active = (f.problems ?? []).filter((p) => p.active);
  const series = (k: keyof HostFile["history"][number]) => h.map((p) => [p.t, p[k]] as [number, number | null]);
  const health = f.diskHealth ?? [];
  return [
    {
      kind: "tiles",
      title: "主機",
      en: "Host",
      items: tiles(f, now),
      note: [
        `每分鐘取樣一次，更新 ${twDateTime(f.checkedAt)}`,
        f.error,
        health.length ? `磁碟健康：${health.map((d) => `${d.model} ${d.status === "Healthy" ? "正常" : d.status}`).join("、")}` : null,
        f.sampler?.perSampleMs != null ? `取樣本身每次約 ${f.sampler.perSampleMs} ms CPU` : null,
        "CPU 溫度、SMART 細項要管理員權限，讀不到",
      ]
        .filter(Boolean)
        .join("・"),
    },
    {
      kind: "log",
      title: "主機告警",
      en: "Host alerts",
      empty: `沒有問題。RAM ≥ ${LIMITS.ramPct}% 持續 ${LIMITS.ramMinutes} 分鐘、認可記憶體 ≥ ${LIMITS.commitPct}%、C: 剩不到 ${LIMITS.cFreeGB} GB、GPU > ${LIMITS.gpuTempC}°C 持續 ${LIMITS.gpuMinutes} 分鐘、CPU ≥ ${LIMITS.cpuPct}% 持續 ${LIMITS.cpuMinutes} 分鐘而且正在部署、磁碟健康不是 Healthy，會寄信。`,
      rows: active.map((p) => ({ time: new Date(f.checkedAt).toISOString(), text: p.subject, tone: "warn" as const })),
    },
    { kind: "series", title: "主機 CPU", en: "CPU", unit: "%", min: 0, max: 100, warn: LIMITS.cpuPct, points: series("cpu") },
    { kind: "series", title: "主機記憶體", en: "RAM", unit: "%", min: 0, max: 100, warn: LIMITS.ramPct, points: series("ram") },
    { kind: "series", title: "主機 GPU 使用率", en: "GPU", unit: "%", min: 0, max: 100, points: series("gpu") },
    { kind: "series", title: "主機 C: 剩餘", en: "C: free", unit: " GB", min: 0, points: series("c") },
    { kind: "facts", title: "現在吃 CPU 的前 5 名", en: "Top CPU", rows: progs(f.current.top.cpu, true) },
    { kind: "facts", title: "現在吃記憶體的前 5 名", en: "Top memory", rows: progs(f.current.top.mem, false) },
  ];
}
