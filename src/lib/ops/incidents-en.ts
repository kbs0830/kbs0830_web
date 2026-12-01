import type { Incident } from "./incidents";

// 事故報告的英文版（2026-12-02，/en/status、/en/2026 用）。鍵是 incidents.ts 的 id，一個都不能少（型別擋）。
// 只翻譯、不增減事實；新事故加在 incidents.ts 時，這裡也要加（incidents-en.test.ts 比對 id）。
// 檔名、指令、時間、數字保持原樣。
export type IncidentEn = Omit<Incident, "id" | "date" | "post">;

export const incidentsEn: Record<string, IncidentEn> = {
  "changelog-empty": {
    title: "The new /changelog page launched empty",
    duration: "About 10 minutes (it took three deployments to fix)",
    impact: "Only /changelog showed \u201cCan\u2019t read the changelog right now\u201d; other pages were unaffected",
    detection: "Found by checking the live site after deploying; the local build, unit tests and browser tests all passed",
    cause:
      "The page runs git log at build time to collect the feature history. The deployment is run by the GitHub Actions runner, where the command passes through cmd.exe and the % in the format string was altered: git produced output and no error, it just could not find the lines it wanted. The code then swallowed the error, so the log showed nothing",
    fix: "Switched to execFileSync to run git directly (no shell), reading it in next.config and passing it to the page",
    prevention: "A warning is left in the build log when it cannot be read; after deploying, always check the live site, not just the local one",
  },
  "tunnel-jitter-double-alert": {
    title: "The external connection was slow for a minute and two alert emails went out",
    duration: "About 1 minute",
    impact: "The site was not actually down, but I got both an \u201cexternal access unreachable\u201d email and a \u201crecovered\u201d email",
    detection: "Received the emails, then checked the watchdog log",
    cause: "The external check sent an email after a single failed round, and treated a \u201ctimeout\u201d and \u201cgetting a 404/500\u201d as the same kind of failure",
    fix: "Only send an email after two consecutive failed rounds (5 minutes apart); a 404/500 on a JS file counts as a failure immediately, while a timeout is retried",
    prevention: "Alerts must tell \u201creally broken\u201d from \u201cjust slow for a moment\u201d, otherwise nobody reads them once there are too many",
  },
  "power-outage": {
    title: "Power cut: the whole desktop rebooted",
    duration: "About 3 minutes",
    impact: "The whole site was down for about 3 minutes",
    detection: "Checked after power returned and the computer booted",
    cause: "A power cut",
    fix: "Nothing to fix: with nobody logged in, Next.js came up within 20 seconds of boot, and the Tunnel (delayed auto-start) recovered about 2 minutes 20 seconds later",
    prevention:
      "This was the first real cold-boot verification, proving the boot auto-start setup from 11/02 works. Staying connected during a power cut would need a second source (dual-source failover, not done yet)",
  },
  "ci-fake-visitors": {
    title: "1,037 fake entries in the visitor statistics",
    duration: "Accumulated for several weeks before it was noticed",
    impact: "The footer\u2019s visitor-country statistics had 1,037 extra entries of \u201cunidentified country\u201d",
    detection: "Noticed when looking at the statistics: \u201cXX\u201d was unusually high",
    cause:
      "My own browser automation tests (E2E) run on the same desktop: they really execute JavaScript and have an ordinary Chrome UA, so every run reported a visit",
    fix: "Reports that did not pass through Cloudflare (no cf-ipcountry header) are never recorded, and the fake data was cleared",
    prevention: "Web Vitals, visitor analytics and CSP reports all use the same rule",
  },
  "blog-env-500": {
    title: "A non-existent post URL returned 500 instead of 404",
    duration: "About 3 weeks from 10/14",
    impact: "URLs guessed by scanners (for example /blog/.env) got 500, 37 in total; real posts were unaffected",
    detection: "Search Console showed a few unexplained \u201cServer error (5xx)\u201d entries, found by reading the server log",
    cause: "The task scheduler started Node.js without setting a working directory, so process.cwd() was System32 and the blog threw an error when it could not find the posts folder",
    fix: "server.js now switches its working directory to the project folder as soon as it starts",
    prevention: "Fix environment differences at the source, not file by file",
  },
  "tunnel-down-4-days": {
    title: "Unreachable from outside for a full 4 days while every health check said all was fine",
    duration: "About 4 days (10/29 02:15 → 11/02 01:52)",
    impact: "Every visitor was unable to open the site",
    detection: "Found on 11/02 while looking into something else in the server log. The external monitor had actually sent an email, but I did not act on it",
    cause:
      "The desktop rebooted itself in the middle of the night. The Cloudflare Tunnel Windows service had no start arguments (idling), and what actually carried the traffic was a command-line window opened by hand, which vanished on reboot. The watchdog only checked localhost, and from the desktop itself the site looked perfectly fine",
    fix: "The service now really runs the tunnel and the scheduled task runs even when nobody is logged in; the watchdog gained a check made from the outside network",
    prevention: "Health checks must be done from where visitors are; after changing settings, really reboot to verify (verified by the 11/06 power cut)",
  },
  "72-hour-limit": {
    title: "The site went down every 72 hours on the dot",
    duration: "From August to 11/02, once every 3 days (the watchdog recovered it within about 5 minutes each time)",
    impact: "The site and automatic deployment stopped together until the watchdog restarted it",
    detection: "Periodic unresponsiveness noticed in August; in September I compared the memory log, ruled out a memory leak, and matched it to exactly 72 hours",
    cause:
      "When creating the scheduled task I did not cancel the default \u201cstop if it runs longer than 3 days\u201d. I changed it once in September, but in a non-administrator window, so it did not take effect, and in October it was still killed every 3 days",
    fix: "Wrote it as setup-autostart.ps1 run as administrator, and on 11/02 checked back that the setting really is \u201cunlimited\u201d",
    prevention: "Always check back after changing a system setting; do not just trust that the command reported no error",
  },
  "runner-died": {
    title: "The auto-deploy runner stopped silently",
    duration: "Unknown (when found, pushes were already stuck in the queue)",
    impact: "Pushing to GitHub did not deploy automatically, and the site stayed on the old version",
    detection: "Looked at GitHub Actions by hand; deployments were stuck in queued",
    cause: "The Runner.Listener process that picks up jobs had died, while the scheduled task showed \u201cReady\u201d",
    fix: "Restarted by hand; from 8/24 the watchdog checks every 5 minutes that the runner process is alive and restarts it if not",
    prevention: "\u201cThe schedule looks fine\u201d does not mean the process underneath is alive; look at the process directly",
  },
  "node-silent-death": {
    title: "Node.js stopped silently in the middle of the night for almost 4 hours",
    duration: "About 4 hours",
    impact: "Visitors saw connection refused",
    detection: "Found only afterwards; there was no monitoring at all at the time",
    cause: "node.exe was terminated or crashed at a low level without leaving any error log; the Tunnel kept forwarding traffic to a port nobody was listening on",
    fix: "Wrote the watchdog: it checks every 5 minutes and restarts automatically if the site is down",
    prevention: "This is the starting point of the whole monitoring setup (watchdog, external checks, alert emails)",
  },
  "stale-process-blank-page": {
    title: "Blank pages after a deployment",
    duration: "Until a manual restart",
    impact: "Pages opened but were completely blank (JavaScript files returned 404/500)",
    detection: "Saw it when opening the site",
    cause:
      "There was an extra startup script between the scheduled task and Node, so stopping the task only killed the outer one and the old node.exe stayed behind. The new build was in place, but the old process kept answering with its old file list",
    fix: "The scheduled task now runs node.exe directly; after a deployment the health check actually downloads the JS files the home page uses, and any response other than 200 fails the deployment",
    prevention: "Later changed to two build folders used in turn, with an automatic rollback to the previous version if the health check fails",
  },
};
