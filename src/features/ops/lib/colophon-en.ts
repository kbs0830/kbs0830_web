import type { Route } from "next";
import type { SiteFacts } from "@/features/ops/lib/colophon";
import { durationTextEn, nf, twDateTime } from "@/shared/format";

// 英文版 /en/colophon 的文字（2026-12-01 雙語版第三階段）。方塊的位置、連線、版面在 features/ops/components/ColophonView.tsx，
// 這裡只有「同一個 id 的英文字」：標題、即時數字那行、說明卡的標題／段落／數字／連結。
// en/pages.test.ts 擋：id 跟中文版一樣、每張卡的段落數一樣、沒有漢字。
// 連結：有英文版的文章連 /en/blog/…，只有中文的頁面在字面上寫 (in Chinese)。

export interface ColophonNodeText {
  title: string;
  live: string;
  heading: string;
  body: string[];
  facts?: string[];
  links?: { href: Route; label: string }[];
}

const ago = (iso: string | null) => (iso ? twDateTime(iso) : "—");
const pct = (v: number) => (v * 100).toFixed(2);

export function colophonNodesEn(f: SiteFacts): Record<string, ColophonNodeText> {
  return {
    visitor: {
      title: "Visitors",
      live: `${nf.format(f.visitors)} human visits so far`,
      heading: "Visitors · you",
      body: ["A browser opening kbs0830.com, search engines and AI crawlers included."],
      facts: [
        f.cloudflare30 ? `Cloudflare, last 30 days: ${nf.format(f.cloudflare30.uniques)} visitors (daily unique IPs added up, bots included)` : "",
        `${nf.format(f.visitors)} human visits in total (counted only when a browser actually ran the JavaScript)`,
      ].filter(Boolean),
      links: [{ href: "/en/stats", label: "Visitor stats" }],
    },
    cloudflare: {
      title: "Cloudflare",
      live: f.cloudflare30 ? `${nf.format(f.cloudflare30.requests)} requests in 30 days` : "CDN · WAF",
      heading: "Cloudflare · domain, HTTPS, cache, firewall",
      body: [
        "The domain and DNS live at Cloudflare. HTTPS, HSTS and the redirect from www to the bare domain are all handled at this layer.",
        "Static pages are served straight from Cloudflare's cache without reaching the desktop. The cache is purged each time a deploy switches over, because old pages reference JS files that no longer exist.",
        "Firewall rules block the paths that vulnerability scanners love to guess (/wp-, .php, /.env, /.git, xmlrpc) with a 403 before they ever reach the desktop.",
      ],
      facts: f.cloudflare30 ? [`${nf.format(f.cloudflare30.requests)} requests in the last 30 days (cache hits and bots included)`] : [],
    },
    tunnel: {
      title: "Cloudflare Tunnel",
      live: f.uptime30 === null ? "uptime still accumulating" : `${pct(f.uptime30)}% uptime, last 30 days`,
      heading: "Cloudflare Tunnel · public without opening a port",
      body: [
        "My home connection blocks ports 80 and 443 for hosting. cloudflared connects outward from the desktop to Cloudflare, and traffic comes back in over that connection: no open ports, and the home IP is never exposed.",
        "It runs as a Windows service: it starts at boot (delayed start, so it connects about 2 minutes 20 seconds after boot) and restarts itself after a crash. In October the service turned out to be configured in a way that did nothing, and the site was down for 4 days before I noticed.",
      ],
      facts: [
        f.uptime30 === null
          ? "Uptime has only just started accumulating"
          : `${pct(f.uptime30)}% uptime over the last 30 days (counted only when the check from the desktop itself and the check through the public internet both pass)`,
      ],
      links: [{ href: "/en/blog/tunnel-down-four-days" as Route, label: "The 4-day outage" }],
    },
    server: {
      title: "server.js",
      live: `Up for ${durationTextEn(f.processUptime)}`,
      heading: "server.js · a hand-written Node.js server",
      body: [
        "It is not next start. It is a custom server wrapped around Next.js: it logs every request, counts visitor countries and crawlers (counts only), serves a maintenance page in maintenance mode, and reads my home radar over the LAN every 2 seconds.",
        "Windows Task Scheduler starts it at boot and runs node.exe directly, with no script in between. With one more layer, stopping the task would not kill the real node.exe and the old version would stay alive.",
      ],
      facts: [
        `Up for ${durationTextEn(f.processUptime)} since this start`,
        `Node.js ${process.versions.node}`,
        `Memory ${f.memoryMB} MB`,
        f.gpu ? `The ${f.gpu.name} next to it: ${f.gpu.utilization}% load, ${f.gpu.tempC}°C, ${f.gpu.powerW} W, VRAM ${nf.format(f.gpu.memUsedMB)} / ${nf.format(f.gpu.memTotalMB)} MB` : "",
      ].filter(Boolean),
    },
    next: {
      title: "Next.js · two slots",
      live: `Live: ${f.slot}`,
      heading: "Next.js 16 · two build folders used in turn",
      body: [
        "Next.js 16 (App Router) + React 19 + the React Compiler (the Rust version, compiled inside Turbopack without going through Babel). Most pages are generated at build time. Only pages like this one, which need live numbers, are computed per request.",
        "CSS is inlined into the HTML and not downloaded separately: on a slow mobile connection, first-time visitors see the page 26–44% sooner, at the cost of 60–75 KB more HTML per page.",
        "When the network drops, clicking a link does not land on an error page: the current page stays, an offline notice appears at the bottom, and the navigation continues as soon as the connection is back (an experimental feature in Next 16.4). Posts you have already read also open after a full reload (Service Worker).",
        "Type checking uses TypeScript 7 (the native version written in Go): 1.5 seconds for the 2,600+ files in the project. The lint tooling does not support 7 yet, so a separate copy of TypeScript 6 is installed for it.",
        "There are two build folders, .next-a and .next-b. A new version is built into the one that is not in use, and the site only switches over once it is ready, so downtime is 1–2 seconds. If the health check fails after the switch, it points back to the previous folder.",
        "The build runs in a clean git copy that contains only pushed code, so work in progress on the same machine that has not been committed never goes live by accident.",
      ],
      facts: [`Currently live: ${f.slot}`, `Last deploy: ${ago(f.lastDeploy)}`],
      links: [
        { href: "/en/blog/vscode-locks-next" as Route, label: "Why two folders" },
        { href: "/en/blog/typescript-7-alongside-typescript-eslint" as Route, label: "How TypeScript 7 coexists with lint" },
      ],
    },
    data: {
      title: "data/",
      live: "JSON + logs, no database",
      heading: "data/ · no database",
      body: [
        "Visitor stats, Web Vitals, uptime and radar data are all JSON or text files under data/. Only aggregates are stored: no IP addresses, no full user agents, no cookies.",
        "These files are not in git and are backed up every day.",
      ],
    },
    mail: {
      title: "Alert email",
      live: "only when something breaks",
      heading: "Alert email · only when something breaks, plus one when it is fixed",
      body: [
        "Failed deploys, automatic restarts, the site being unreachable from outside and the radar going offline all send an email (at most one per hour for the same problem), followed by a recovery email when it clears. A weekly report goes out every Monday as well.",
        "The public check has to fail two rounds in a row before an email is sent: once, being a minute slow was enough to send both a down email and a recovery email.",
      ],
    },
    watchdog: {
      title: "watchdog",
      live: `${f.autoRestarts90} automatic restarts in 90 days`,
      heading: "watchdog · a patrol every 5 minutes",
      body: [
        "It requests the home page once from the desktop itself and once through the public internet, and actually downloads the JS files the home page uses. If the site does not respond it restarts it automatically, and only emails a human when the restart does not help.",
        "It also confirms that the deploy runner is still alive, and triggers the daily backup, the weekly report and any reminder emails that are due.",
      ],
      facts: [`${f.autoRestarts90} automatic restarts in the last 90 days`],
      links: [{ href: "/en/status", label: "Uptime and restart history" }],
    },
    deploy: {
      title: "GitHub Actions",
      live: `${f.deploys90} deploys in 90 days`,
      heading: "Deploys · push and it is live",
      body: [
        "After a push to GitHub, the GitHub Actions runner on this same desktop runs the deploy script: pull the new version, build into the unused slot, switch, health-check, and roll back automatically if the check fails.",
        "The site only stops to install packages when dependency versions changed (pnpm 12, measured at 2–7 seconds). Otherwise nothing stops beyond the 1–2 seconds of the switch.",
        "After a deploy it purges the Cloudflare cache and tells Bing there is new content. If the résumé content changed, the PDF is regenerated automatically.",
      ],
      facts: [`${f.deploys90} deploys in the last 90 days, ${f.rollbacks90} of them rolled back automatically`],
      links: [
        { href: "/en/status", label: "Deploy history" },
        { href: "/en/changelog", label: "Changelog" },
      ],
    },
    backup: {
      title: "Daily backup",
      live: `Last: ${ago(f.lastBackup)}`,
      heading: "Backups · two places, a restore drill every quarter",
      body: [
        "Every day, everything that is not in git and would truly be lost if it broke (config files, the tunnel credentials, stats data, scheduled task settings) is backed up to a second physical drive, then encrypted with AES-256 and pushed to a private GitHub repository.",
        "Every quarter it automatically downloads the backup from GitHub again, decrypts it and compares it file by file with the local copy. Having a backup and being able to restore from it are two different things.",
        "A separate copy is for when the desktop itself is down: after each deploy (at most every 6 hours) the site's static pages are synced to a private container in Azure East Asia (Hong Kong). It is backed up but not taking traffic yet; only after a drill will the site switch to it automatically when the desktop is down.",
      ],
      facts: [`Last backup: ${ago(f.lastBackup)}`],
    },
    radar: {
      title: "Home radar",
      live: f.radar ? (f.radar.online ? `${f.radar.aircraftNow} aircraft right now` : "offline") : "—",
      heading: "Home radar · a Raspberry Pi ADS-B receiver",
      body: [
        "Another Raspberry Pi at home receives the ADS-B signals that aircraft broadcast and shares them with Flightradar24. server.js reads the numbers over the LAN every 2 seconds and stores aggregates.",
      ],
      facts: f.radar ? [f.radar.online ? `${f.radar.aircraftNow} aircraft being received right now` : "Offline right now"] : [],
      links: [{ href: "/en/radar", label: "Home radar" }],
    },
  };
}

/** 連線上的小字（中文 → 英文） */
export const colophonEdgeLabelEn: Record<string, string> = { "每 5 分": "5 min", 部署: "deploy", 每天: "daily" };
