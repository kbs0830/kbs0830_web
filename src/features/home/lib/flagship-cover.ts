// 首頁「01 — Work」桌機代表作（本站 kbs0830-web）的封面示意圖（2026-12-14，大螢幕首頁改版）。
//
// 為什麼不用截圖：原本放的是首頁 Hero 的截圖，上面的即時面板（雷達今天收到幾架、作品／工具／文章數）每天都在變，
// 截圖拍完隔天就是舊數字（12/14 總機量到截圖上 105／41／115，實際 5／52／131）；而且訪客才剛看過 Hero，旗艦再放一張 Hero 是重複的。
// 改成畫「這個網站怎麼跑」：訪客 → Cloudflare → 家裡的桌機（前門 → 兩個槽，新版健檢過才切換），下面三個做法。
// 內容全部出自 projects/lib/entries/kbs0830-web.ts 的說明與架構段落，架構沒變就不會過期。
//
// 畫法照 features/projects/lib/project-covers.ts 的規則：viewBox 800×450、字至少 24、只用 --accent／--muted／--text／--surface、
// 顏色寫在 style（Safari 舊版不吃 fill="var(--x)"）、不畫陰影漸層；底色是容器的 bg-(--surface)。
// 英文首頁看得到的地方不能有漢字（e2e/i18n.spec.ts），所以三種語言各一份字。
import type { Locale } from "@/shared/i18n/config";

const A = "var(--accent)";
const M = "var(--muted)";
const T = "var(--text)";
const LINE = "color-mix(in oklab, var(--muted) 45%, transparent)";
const MONO = "font-family:var(--font-mono),ui-monospace,monospace";

const text = (x: number, y: number, s: string, size: number, color: string, opts: { anchor?: "middle" | "end"; mono?: boolean } = {}) =>
  `<text x="${x}" y="${y}" font-size="${size}"${opts.anchor ? ` text-anchor="${opts.anchor}"` : ""} style="fill:${color}${opts.mono ? `;${MONO}` : ""}">${s}</text>`;
const box = (x: number, y: number, w: number, h: number, style: string) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" style="${style}"/>`;
/** 水平箭頭（x1→x2） */
const arrow = (x1: number, x2: number, y: number, color: string, dashed = false) =>
  `<line x1="${x1}" y1="${y}" x2="${x2 - 4}" y2="${y}" style="stroke:${color};stroke-width:2.5${dashed ? ";stroke-dasharray:8 7" : ""}"/>
   <path d="M${x2 - 12} ${y - 7}l12 7-12 7" style="fill:none;stroke:${color};stroke-width:2.5;stroke-linejoin:round"/>`;
/** 斜線箭頭（前門 → 槽） */
const slant = (x1: number, y1: number, x2: number, y2: number, color: string, dashed = false) => {
  const a = Math.atan2(y2 - y1, x2 - x1);
  const h = (d: number) => `${(x2 - 13 * Math.cos(a + d)).toFixed(1)} ${(y2 - 13 * Math.sin(a + d)).toFixed(1)}`;
  return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" style="stroke:${color};stroke-width:2.5${dashed ? ";stroke-dasharray:8 7" : ""}"/>
   <path d="M${h(0.45)}L${x2} ${y2}L${h(-0.45)}" style="fill:none;stroke:${color};stroke-width:2.5;stroke-linejoin:round"/>`;
};

type Words = { alt: string; visitors: string; desk: string; door: string; old: string; next: string; notes: [string, number][] };
const WORDS: Record<Locale, Words> = {
  "zh-Hant": {
    alt: "示意圖：訪客經 Cloudflare 連到家裡的桌機，前門把請求送到新版那一槽；下面寫著健檢通過才切換、watchdog 每 5 分鐘、每日異地備份",
    visitors: "訪客",
    desk: "家裡的桌機",
    door: "前門",
    old: "A 槽 · 舊版",
    next: "B 槽 · 新版",
    notes: [["健檢通過才切換", 40], ["watchdog 每 5 分鐘", 290], ["每日異地備份", 584]],
  },
  en: {
    alt: "Illustration: visitors reach a home desktop through Cloudflare; a front door sends requests to the new build's slot. Notes: health-checked switch, watchdog every 5 minutes, daily off-site backup",
    visitors: "Visitors",
    desk: "Home desktop",
    door: "Front door",
    old: "A · old build",
    next: "B · new build",
    notes: [["Health-checked switch", 40], ["Watchdog / 5 min", 336], ["Daily backup", 590]],
  },
  ja: {
    alt: "図解：訪問者は Cloudflare を通って自宅のデスクトップへ。フロントが新版のスロットにリクエストを送る。ヘルスチェック後に切替、5 分ごとに監視、毎日バックアップ",
    visitors: "訪問者",
    desk: "自宅のデスクトップ",
    door: "フロント",
    old: "A · 旧版",
    next: "B · 新版",
    notes: [["ヘルスチェック後に切替", 40], ["5 分ごとに監視", 346], ["毎日バックアップ", 548]],
  },
};

/** 本站的封面示意圖（字串 SVG，寫死在 repo、沒有使用者資料，給 dangerouslySetInnerHTML） */
export function flagshipCover(locale: Locale): { alt: string; svg: string } {
  const w = WORDS[locale];
  const en = locale === "en"; // 「Front door」在 140 寬的框裡 24 太擠（Geist 後備字型更寬），縮一級
  const body = `
    ${text(75, 214, w.visitors, 26, T, { anchor: "middle" })}
    ${arrow(128, 166, 205, LINE)}
    ${box(168, 172, 150, 66, `fill:none;stroke:${M};stroke-width:2`)}
    ${text(243, 213, "Cloudflare", 22, T, { anchor: "middle", mono: true })}
    ${arrow(318, 352, 205, LINE)}
    ${box(354, 62, 416, 290, `fill:none;stroke:${LINE};stroke-width:2;stroke-dasharray:3 6`)}
    ${text(378, 104, w.desk, 24, M)}
    ${box(378, 172, 140, 66, `fill:none;stroke:${T};stroke-width:2`)}
    ${text(448, 213, w.door, en ? 22 : 24, T, { anchor: "middle" })}
    ${slant(518, 192, 572, 150, LINE, true)}
    ${slant(518, 218, 572, 262, A)}
    ${box(574, 116, 176, 66, `fill:none;stroke:${M};stroke-width:2;stroke-dasharray:8 7`)}
    ${text(662, 158, w.old, 24, M, { anchor: "middle" })}
    ${box(574, 228, 176, 66, `fill:${A};fill-opacity:.12;stroke:${A};stroke-width:2.5`)}
    ${text(662, 270, w.next, 24, A, { anchor: "middle" })}
    <line x1="40" y1="372" x2="760" y2="372" style="stroke:${LINE};stroke-width:1.5"/>
    ${w.notes.map(([s, x], i) => `<circle cx="${x + 5}" cy="${404}" r="5" style="fill:${i === 0 ? A : M}"/>${text(x + 20, 412, s, 24, i === 0 ? T : M)}`).join("")}`;
  return {
    alt: w.alt,
    svg: `<svg viewBox="0 0 800 450" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">${body}</svg>`,
  };
}
