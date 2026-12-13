// 作品「kbs0830-web」的英文版（2026-12-09 從 en/projects.ts 拆出來；順序在 ../projects.ts）
import type { Route } from "next";
import type { ProjectDetail } from "../../projects.ts";

export default {
  caseStudy: {
    problem:
      "I wanted a personal site that shows my work and is a piece of work itself, without paying monthly for cloud hosting — and my home internet blocks inbound ports 80/443. With one person running it, deployment, monitoring and backups all had to be automated: if something breaks it should fix itself, and if it can't, it should tell me. The site then kept growing — tool pages, live transport and weather data, a home radar, an admin back office, a local AI assistant — while production, CI and several in-progress test servers all shared one desktop. The question changed from \"how do I put a site online\" to \"with one machine and one person, how do I deploy dozens of times a day without downtime, keep development load from hurting visitors, and make sure someone always finds out when something breaks\".",
    role: "Everything, by one person: requirements, design, front and back end, deploy and monitoring scripts, and the writing. Development is split across several AI tools (see Development workflow below); I break the work down, review it and ship it.",
    decisions: [
      {
        what: "Connect out from the home desktop with Cloudflare Tunnel — no open ports",
        why: "cloudflared on the desktop dials out to Cloudflare, so there's no static IP and nothing to open on the router; HTTPS, DNS, caching and blocking bad traffic are handled by Cloudflare. A lesson learned: after one reboot the cloudflared service said \"Running\" and local checks passed, yet the site was unreachable from outside for 4 days — the service command was missing tunnel run. Since then monitoring always includes a request from outside, never just localhost.",
      },
      {
        what: "server.js as a \"front door\", with Next.js in child processes: the new version only takes traffic after its health check",
        why: "The public port is always held by the same process. On deploy, the new version starts alongside the old one, is checked against the home page and the JavaScript it references, gets warmed up, and only then receives new requests; the old version finishes what it has in hand and shuts down. Before, deploys were stop → switch folder → start, 3.5–4.7 seconds of downtime each, 30–47 times a day — a few minutes of outage daily. This needed no change at all to the Cloudflare Tunnel or the scheduled tasks.",
      },
      {
        what: "Two build folders used in turn instead of \"build, then rename\"",
        why: "The textbook atomic deploy builds into a temporary folder and renames it into place. On Windows the first run failed with Access denied: an open VS Code's TypeScript service was locking type files inside the build folder. Now .next-a and .next-b take turns, a pointer file says which one is live, and no folder is ever moved; a failed build just means that slot never goes live.",
      },
      {
        what: "Only build code that has been pushed (a clean copy, .live)",
        why: "The production folder is also the working area for several AI sessions. Building there used to pick up half-finished, uncommitted files from other sessions — failed builds were the good case; a build that passed meant shipping code that wasn't in git. Now every deploy checks out origin/main in a git worktree called .live and builds there, while data, logs and packages are still shared with the original folder, so no scheduled task had to change.",
      },
      {
        what: "Next.js 16 Cache Components: a static shell plus streamed live data",
        why: "Posts and project pages are fully static and served straight from Cloudflare; pages with live data send a shell rendered at build time first and stream the numbers in after, so visitors don't wait on the slowest API. The traps here all fail silently: a file-reading API that doesn't await connection() first gets frozen at build time, URLs that don't exist return 200, and a null returned on failure gets cached.",
      },
      {
        what: "External APIs are always fetched by the server and kept in memory",
        why: "Visitors' browsers never talk to third parties directly, so the Content-Security-Policy stays tight and visitor IPs aren't handed to anyone. Data is refetched only when it expires, only one fetch per key is in flight at a time, and if a source is down the last good copy is served. The national transport data API (TDX) has a quota shared by the whole site, so new features budget their usage first, and polling is deliberately slow so it never looks like an attack.",
      },
      {
        what: "Self-built visitor analytics, with two separate ledgers: \"visits\" and \"unfiltered traffic\"",
        why: "No third-party analytics, no stored IPs, no cookies — only counts by category. Counting only browsers that actually ran JavaScript filters out scanners pretending to be browsers, but it also misses AI crawlers, so the front door counts every request separately. Daily, weekly and monthly reports come from the same data.",
      },
      {
        what: "Three layers of monitoring, each depending less on this one desktop",
        why: "Layer one is the front door itself: a crashed child process is restarted on the spot and recovers within seconds. Layer two is the watchdog: every 5 minutes it checks, restarts and emails. Layer three is GitHub's cloud machines requesting the site from outside every 10 minutes — in a power cut or a full crash, everything on the desktop stops too, and only this layer knows.",
      },
      {
        what: "Development load queues up and gives way to production",
        why: "There is only one desktop: production, CI and several test servers compete for the same CPU. Once, seven test servers building and running E2E at the same time stretched a deploy's static page generation from 7.6 to 111 seconds; another time the production home page stopped responding for 10 seconds and the site was down for about 18 minutes. Now production runs at above-normal CPU priority and test servers below normal, one build at a time, with E2E slots based on CPU — and everything waits while a deploy is running.",
      },
    ],
    tradeoffs: [
      "The whole site runs on one desktop, so a power cut or network outage takes it down; there are automatic restarts, external monitoring and start-up notifications, but no second machine to take over",
      "Without a cloud platform's built-in features, deployment, backups and monitoring are all my own scripts to write and maintain — and to test (the deploy script has a -TestRollback switch that fails the health check on purpose to prove rollback works)",
      "The front door adds a proxy hop: about 1–2.6 ms per request, and the front door itself becomes a single point of failure. So there's a way back: one flag file returns to the old single-process mode, and if the deploy script can't find the front door it switches slots by restarting instead, at the cost of a few seconds of downtime",
      "A deploy that updates packages still takes the site down: Windows locks native modules (.node files) loaded by running processes, so the site has to stop before installing or the install breaks",
      "E2E no longer runs on every push: there's one CI machine, and the full suite would make deploys queue behind it. Instead, workers run only the tests related to their change, the full suite runs before merging, and production is fully scanned every night — the cost is that a single push isn't guaranteed to have passed the full E2E suite",
      "Deploys purge Cloudflare's page cache, and the first visitor after a purge has to go back to the desktop (about 0.9 s versus about 0.46 s from cache), so each deploy spends a little CPU requesting every page in the background",
    ],
    results: [
      "Deploys without downtime: of 54 deploys from 2 to 8 December 2026, 53 succeeded — 52 switched seamlessly through the front door and 1 fell back to a restart because the front door was unavailable; the only failure stopped at the type check and never touched the live site",
      "Before: 3.5–4.7 seconds of downtime per deploy, 30–47 deploys a day → after: 0. A load test during switching sent 7,124 requests with 0 failures; the front door adds about 1.35 ms at p50 on the home page",
      "A deploy takes a median 85 seconds from start to finish (last 52 deploys, 57–190 s), of which build and type check take a median 64 s — the live site keeps serving throughout",
      "Availability: the watchdog logs one sample every 5 minutes — 4,799 samples from 21 November to 8 December 2026, 99.90% both locally and from outside (5 failed samples each, about 25 minutes)",
      "1,948 unit tests (210 files) and 1,004 Playwright E2E tests (87 specs, including axe accessibility, CSP and no sideways scrolling at 320 px)",
      "Daily encrypted off-site backups; the first restore drill passed on 23 November 2026 (downloaded again from GitHub and decrypted — 21 files identical to the local backup), and it repeats automatically every 90 days",
    ],
  },
  intro:
    "This site itself. Instead of renting cloud hosting, it runs on a desktop at home (i7-12700 + RTX 3070); my home internet blocks inbound ports 80/443, so it connects out through Cloudflare Tunnel. Beyond the web pages, the point is the automation a one-person operation needs: deployment, monitoring, alerts and backups all run without anyone watching. The seven diagrams below cover, in order, the overall architecture, how a request is answered, the deploy pipeline after a push, the day-to-day development workflow, how problems get noticed, the fallback for when the desktop is down, and how visitor analytics data flows — each one maps to real scripts in the repository.",
  architectureCaption:
    "Solid lines are requests and data; dashed lines only happen at certain times (the second slot that only runs during a deploy, the watchdog's checks, cloud monitoring, the failover backup synced to the cloud after deploys). Pages Cloudflare has cached never reach the desktop at all; every request that does goes through the front door first, which forwards it to the slot that is currently live.",
  sections: [
    {
      heading: "Architecture",
      body: [
        "Visitor → Cloudflare (DNS, HTTPS, WAF, static page cache) → Cloudflare Tunnel → the front door, scripts/server.js (port 3000), on the desktop → the Next.js 16 child process of the live slot",
        "The front door is my own Node.js server: request logs, unfiltered traffic, 404 stats, response times, maintenance mode and polling the home radar all live there, so only one process writes those files and nothing stops when slots switch. Next child processes only listen on a random local port and exit as soon as their IPC link to the front door drops — an earlier all-white-page outage was caused by exactly that: the outer process stopped while a child process kept holding the port",
        "Windows Task Scheduler starts it at boot, no login required. A lesson learned: the site went down exactly every 3 days; memory logs ruled out a leak, and the cause turned out to be Task Scheduler's default \"stop the task if it runs longer than 72 hours\"",
        "No database server is needed: live numbers and stats are JSON files under data/, and the admin back office's to-dos and records are SQLite (Node's built-in node:sqlite, no package to install). The code lives in the clean copy .live while data, logs and settings stay in the production folder, so deploying new code never touches the data",
        "The local AI assistant runs on Ollama on the same desktop (a small Gemma model, plus embeddings for semantic search), so questions are never sent to an outside AI service",
        "All four home page sections are Server Components; only small interactions — the typing effect, the 3D background, the project filter — send JavaScript to the browser. The hero's 3D background uses Three.js + React Three Fiber and only loads at desktop widths; phones never download it",
      ],
      links: [{ href: "/blog/task-scheduler-72-hours" as Route, label: "The site that died every 72 hours →" }],
    },
    {
      heading: "Rendering",
      diagram: {
        title: "How a request is answered",
        caption:
          "Read from the top: first, does Cloudflare have it cached; then, what kind was this route marked as at build time. Live pages never wait for data: the shell goes out first and the data streams in once live-cache has it. The dashed part is what happens on deploy: purge the cache, then warm it up again. Code: Next.js 16 Cache Components, src/shared/server/live-cache.ts, scripts/cloudflare-config.ps1.",
        chart: `flowchart TD
  A["Request arrives"] --> B{{"Cached at<br/>Cloudflare?"}}
  B -->|"Yes: static page"| C["Served from the edge<br/>never hits the desktop"]
  B -->|"No"| D["Tunnel → front door<br/>→ Next.js"]
  D --> E{{"Route type<br/>from the build?"}}
  E -->|"Static"| F["HTML rendered<br/>at build time"]
  E -->|"API"| N["Computed on<br/>every request"]
  E -->|"Shell + stream"| G["Send the static shell<br/>+ Suspense fallback"]
  G --> H["Read live data after<br/>await connection()"]
  H --> I{{"live-cache<br/>still fresh?"}}
  I -->|"Yes"| J["Use the copy<br/>in memory"]
  I -->|"Expired"| K["Fetch the API<br/>one fetch at a time"]
  K -->|"Fails"| L["Serve last good copy<br/>marked as stale"]
  J --> M["Numbers stream<br/>into the shell"]
  K -->|"Succeeds"| M
  L --> M
  P["Deploy switches<br/>to a new version"] -.-> Q["Purge page cache<br/>keep /_next/static"]
  Q -.-> R["Warm up every<br/>sitemap page"]`,
      },
      body: [
        "Every route is labelled in the build output: ○ fully static (posts, project pages), ◐ static shell plus streaming (live pages such as the radar), ƒ dynamic on every request (APIs). Live APIs must be ƒ — one look at the build output before deploying shows whether anything got frozen",
        "Live pages all follow one pattern: a shell plus <Suspense>, with await connection() as the first line of the content component and the current time read only after that. Why so strict: a file-reading API that doesn't wait for connection() runs once at build time and its result is frozen — the numbers never change again and nothing reports an error; URLs that don't exist return 200; and a cached function that returns null on failure gets that null cached — so failures now always throw",
        "External APIs (TDX transport data, weather, exchange rates, air quality, airport boards) go through my own live-cache: kept in server memory, refetched only when expired, one fetch at a time, and the last good copy if the source is down. A lesson learned: pages and API routes are bundled separately, so each import had its own cache and the same data was fetched twice, using twice the shared quota; the cache now hangs off globalThis so both share one table",
        "Cloudflare caches according to the Cache-Control that Next.js sends: static pages are kept at the edge, while /api/, /stats and the Markdown versions for AI readers are not. Deploys purge the page cache but keep /_next/static: visitors still holding the old HTML need the old JavaScript files, which are still at the edge — and anything the edge lacks, the front door serves from the previous slot's folder",
        "After a purge the first visitor has to go back to the desktop (about 0.9 s versus about 0.46 s from cache), so after each deploy every sitemap page is requested once in the background; the new version is also warmed up locally before it takes traffic (from the logs: 790 pages in about 9 seconds), so no visitor hits a cold new version",
      ],
      links: [{ href: "/blog/nextjs-cache-components-traps" as Route, label: "Three silent Cache Components traps →" }],
    },
    {
      heading: "Deploy",
      diagram: {
        title: "CI/CD pipeline",
        caption:
          "Fully automatic from push to live, usually 1–3 minutes. Hexagons are decision points. Every \"fails\" leads to \"Abort\" — at that point the new version has not received a single request and the live site is still the previous one; the only problem that can show up after switching (the deploy health check failing) takes the rollback and switches straight back to the old version, which is still running. Code: .github/workflows/deploy.yml → scripts/deploy.ps1, scripts/frontdoor-ctl.js.",
        chart: `flowchart TD
  P["git push to main"] --> GA{{"Only *.md, .claude/<br/>or docs/ changed?"}}
  GA -->|"Yes"| SK["No deploy"]
  GA -->|"No"| R["Self-hosted runner<br/>one deploy at a time<br/>writes deploy lock"]
  R --> LV["Clean copy .live<br/>checkout origin/main"]
  LV --> I{{"Lockfile<br/>changed?"}}
  I -->|"Yes"| IN["Stop the site<br/>pnpm install"]
  I -->|"No"| RD["Render Mermaid<br/>diagrams to SVG"]
  IN --> RD
  RD --> B["Build into the<br/>idle slot"]
  B -->|"Fails"| BC["Clear slot cache<br/>build once more"]
  BC -->|"Fails again"| FAIL["Abort, live untouched<br/>failure email"]
  BC -->|"Succeeds"| TS
  B -->|"Succeeds"| TS["Type check<br/>TypeScript 7"]
  TS -->|"Fails"| FAIL
  TS -->|"Passes"| AC["Front door activate<br/>start → check<br/>→ warm → switch"]
  AC -->|"New version fails"| FAIL
  AC -->|"No front door"| RST["Fallback: restart<br/>a few seconds down"]
  AC -->|"Switched"| CC["Purge Cloudflare<br/>page cache"]
  RST --> CC
  CC --> VD{{"Deploy check<br/>home page + JS"}}
  VD -->|"Fails"| RB["Rollback: switch<br/>back, send email"]
  VD -->|"Passes"| CM["Commit: old version<br/>drains, then exits"]
  CM --> FD{{"Front door<br/>code changed?"}}
  FD -->|"Yes"| RS["Restart front door<br/>check again"]
  FD -->|"No"| AF["Background: warm-up<br/>320px check<br/>notify search engines<br/>sync failover backup"]
  RS --> AF
  AF --> GEN["Auto-commit generated<br/>files (skip ci)"]`,
      },
      body: [
        "Push to main → GitHub Actions self-hosted runner (on the same desktop) → scripts/deploy.ps1. Manual deploys call the same script, so the two never drift apart. Pushes that only touch *.md, .claude/ or docs/ don't deploy; only one deploy runs at a time, and only the newest queued one is kept — the script fetches origin/main first, so the newest run always includes every earlier commit",
        "Whether packages changed is decided by comparing the lockfile's hash with the hash recorded at the last successful install, not by whether a pull changed anything — once a pull reported \"already up to date\", the old check skipped the install and the build failed. Installing means stopping the site first: Windows locks native modules loaded by running processes, so installing in place fails with EPERM or leaves a mix of old and new packages",
        "The build goes into the slot that isn't live while the site keeps serving. To speed builds up the Turbopack compile cache is kept — and once, with the desktop at full load, a postcss subprocess timed out, the cache was corrupted, and the next 9 deploys all failed on the same error: a failed deploy doesn't switch slots, so each one read the same broken cache. Now a failed build clears that slot's cache and builds once more from scratch",
        "Type checking doesn't use the one built into next build (TypeScript 6, 88 seconds); it runs after the build with the native TypeScript 7, in about 6 seconds, so even code that skipped the pre-commit checks can't go live. The only failed deploy on 8 December 2026 was stopped right here",
        "The front door does the switch: start the new version → health check (home page 200, the JavaScript file it references 200) → warm up → only then send it new requests. The deploy script then checks again: on failure it rolls back, switching straight back to the old version that is still running, purges the cache and emails me; on success it commits, and the old version finishes its requests (up to 60 seconds) before exiting. If the deploy script dies midway without either command, the front door commits by itself after 15 minutes, so two versions never sit in memory indefinitely",
        "If the front door's own code changed, the front door restarts: deploys only swap the Next slot, and the front door is a long-running process that otherwise keeps running old code — a security fix once sat unapplied for 33 minutes after being pushed for exactly this reason. Now the front door records which files it loaded and their hashes at start-up, and the deploy compares them with the disk, restarting only when something changed",
        "After a successful deploy, in the background: warm the edge cache from the sitemap, run a 320 px overflow check against production, notify IndexNow and resubmit the sitemap if content changed, check that the Cloudflare settings haven't drifted, and sync the static pages to the failover backup in the cloud (at most every 6 hours; see Failover below); if the diagram SVGs or the résumé PDF changed they are committed automatically, with [skip ci] in the message so they don't trigger another deploy",
        "The failure email includes the tail of that deploy's log, so the email alone shows where it got stuck; the next successful deploy sends a \"recovered\" email",
      ],
      links: [
        { href: "/blog/zero-downtime-deploy-front-door" as Route, label: "Deploys without downtime: the front door and its load test (in Chinese) →" },
        { href: "/blog/vscode-locks-next" as Route, label: "Why two slots instead of renaming →" },
        { href: "/blog/deploy-from-clean-worktree" as Route, label: "Building from a clean copy →" },
        { href: "/blog/turbopack-cache-poisoned-deploy" as Route, label: "A broken cache and 9 failed deploys in a row →" },
      ],
    },
    {
      heading: "Development workflow",
      diagram: {
        title: "Development workflow: from request to release",
        caption:
          "One worktree and one session per task, with no overlapping files. The two most expensive steps — build and E2E — queue for slots, and deploys always come first. Workers only run the tests related to their change; the full suite runs once when the dispatcher merges. Code: git worktrees, scripts/test-server.js (test servers and queueing).",
        chart: `flowchart TD
  U["Owner's request"] --> M["Dispatcher session<br/>splits and assigns"]
  M --> W["Worker sessions<br/>Claude Code<br/>one worktree per task"]
  M -.->|"Mechanical edits"| CP["Copilot CLI<br/>worktree only"]
  M -.->|"Second opinion"| GM["Gemini<br/>diffs and screenshots"]
  W --> TS["test-server.js<br/>port 3200–3299<br/>temp data and logs"]
  TS --> Q{{"Build / E2E<br/>slot"}}
  Q -->|"Deploying or full"| WT["Queue<br/>deploys first"]
  WT --> Q
  Q -->|"Your turn"| E["e2e --changed<br/>related specs only"]
  E --> C["Pre-commit<br/>oxlint → ESLint<br/>+ full tsc"]
  CP --> C
  C --> MG["Dispatcher merges<br/>full E2E suite"]
  GM -.-> MG
  MG --> PU["git push<br/>origin HEAD:main"]
  PU --> DP["Triggers the deploy<br/>(previous diagram)"]
  NS["Nightly 03:00–06:00<br/>full production scan"] -.->|"Email on problems"| M`,
      },
      body: [
        "All coding happens in git worktrees: editing tracked files in the production folder is blocked, and only pushed code goes live. Why so strict: while several sessions worked in the same folder, commits picked up other sessions' files, and a deploy failed to build even though no new commit had arrived",
        "Splitting the work across AI tools: one \"dispatcher\" session takes requests, breaks them down and hands them to worker sessions (Claude Code), then reviews, merges and ships; mechanical edits such as replacing wording or updating test assertions go to the GitHub Copilot CLI, with only file read/write tools enabled and confined to a worktree; Gemini gives a second opinion — reviewing diffs in chunks before a merge and comparing before/after screenshots, read-only. Who is doing what and where each test sits in the queue is visible from my phone at /admin/workers",
        "Verification never touches production: scripts/test-server.js picks a free port between 3200 and 3299, builds into its own folder, uses temporary folders for data and logs, and shuts itself down after 2 hours by default. Port 3000 is production and 3100 is reserved for CI. Before this, everyone built and started servers by hand, ports and build folders collided, and one test server left in the background ran for over an hour with nobody to stop it",
        "Queueing: one build at a time; E2E slots are based on CPU (3 on this 20-thread desktop), with the load measured again when a slot comes up and another round of waiting if the CPU is too busy; nothing new starts while a deploy is running. A stuck E2E run (its Playwright process long gone but the slot still held) is released automatically",
        "Run only what changed: workers run e2e --changed (related specs plus smoke tests, picked from a mapping table), and the three tests that scan the whole sitemap normally sample pages; the full suite of about 1,000 tests is left for the dispatcher after merging. If every worker ran the whole suite, everything would be stuck in the queue",
        "Guard rails: lint-staged (oxlint → ESLint) plus a whole-project type check before every commit; dangerous operations (killing node by hand, touching the CI port, creating the maintenance flag) are blocked by Claude Code hooks; and a session can't end with unpushed commits or uncommitted files left in the production folder",
        "Every night between 03:00 and 06:00 every production page gets a full scan (CSP, accessibility, no sideways scrolling at 320 px), filling in whatever the daytime sampling missed, with an email if anything is wrong",
      ],
      links: [
        { href: "/blog/multiple-ai-sessions-one-folder" as Route, label: "What happens when AI sessions share one folder →" },
        { href: "/blog/e2e-faster-sampling-nightly-full" as Route, label: "Faster E2E: only what changed, full scan nightly (in Chinese) →" },
      ],
    },
    {
      heading: "Operations",
      diagram: {
        title: "Monitoring and alerts",
        caption:
          "The watchdog is a script that runs its checks in order: local first, outside only if local is fine, then the other checks, the daily backup and the 90-day restore drill (both only run when they are due). Every alert goes through the same mail function, which sends at most one email per issue within its cooldown. The front door (①) and GitHub's cloud monitoring (③) are the two other layers outside the watchdog. Code: scripts/watchdog.ps1 (every 5 minutes), backup.ps1, restore-drill.ps1, .github/workflows/uptime.yml.",
        chart: `flowchart TD
  FD["① Front door<br/>restarts a crashed<br/>child process"]
  T["② Task Scheduler<br/>watchdog every 5 min"] --> H{{"localhost check<br/>home page + JS"}}
  FD -.->|"Front door down"| H
  H -->|"Fails"| RS["Restart the site"]
  RS --> M1["Email: recovered<br/>or could not recover"]
  H -->|"OK"| E{{"Via Cloudflare:<br/>home page + /api/"}}
  E -->|"Fails twice in a row"| M2["Email: tunnel<br/>looks down"]
  E --> O["Other checks<br/>runner · front door<br/>undeployed pushes<br/>server errors<br/>hardware · radar"]
  O -->|"Over threshold"| M3["Their own alerts"]
  O --> BK{{"No backup<br/>in 24 hours?"}}
  BK -->|"Yes"| B1["2nd drive, 30 copies<br/>+ AES-256 encrypted<br/>to GitHub"]
  BK --> DR{{"No drill<br/>in 90 days?"}}
  DR -->|"Yes"| B2["Download from GitHub<br/>decrypt, compare<br/>SHA256 per file"]
  M1 --> CD["Mail function<br/>one email per issue<br/>per cooldown"]
  M2 --> CD
  M3 --> CD
  B2 -->|"Result"| CD
  GH["③ GitHub cloud<br/>outside check / 10 min<br/>3 failures in a row"] --> IS["Open issue + email<br/>auto-close on recovery"]`,
      },
      body: [
        "Every 5 minutes the watchdog requests the localhost home page and the JavaScript file it references (the same check the deploy uses); if that fails it restarts the site and sends \"was unresponsive, recovered\" if the restart worked, or \"site is down\" if it didn't",
        "Only if the local check passes does it make a request from outside through Cloudflare, and it only emails after two failed rounds in a row — once the tunnel was merely a minute slow and a single failed round sent both a \"down\" and a \"recovered\" email. It also requests an /api/ path that is never cached: the home page and JavaScript come from Cloudflare's cache and return 200 even when the tunnel is down, so checking only the home page would always look healthy",
        "The same round also checks: whether the CI runner is really alive (once Task Scheduler showed it as ready while the process had quietly died, so pushes never deployed), whether a pushed commit has gone more than 20 minutes without going live (the runner once missed a job with the CPU at full load, so the deploy script never ran and no failure email was sent), whether the front door is running the live version, server-side errors, host hardware and the home radar",
        "Alerts have cooldowns: one email per issue within its cooldown (1 hour by default for the site, 24 hours for the radar being offline) and one when it recovers; the state is kept in files, so running every 5 minutes never floods the inbox. After a reboot a separate email reports how long the machine was down and how it stopped",
        "Daily backups of the settings, credentials and database that aren't in git: 30 copies kept on a second physical drive, plus the whole bundle encrypted with AES-256 and pushed to a private GitHub repository for when the entire desktop dies or is stolen. A backup that has never been restored isn't a backup, so every 90 days a drill plays out the \"whole machine is gone\" scenario automatically: download again from GitHub (not the local copy), decrypt, compare every file's SHA256 with the latest local backup, and email the result either way",
        "Monitoring from outside the desktop: GitHub's cloud machines request the home page every 10 minutes, count it as down only after 3 attempts 20 seconds apart, open an issue automatically and close it on recovery; the maintenance page is a deliberate 503 and doesn't count as down",
        "Host hardware log: the front door samples CPU, RAM, GPU and disks every 60 seconds, and only emails when a threshold is exceeded for a sustained period (for example RAM at 92% or more for 10 minutes)",
        "Maintenance mode: one command shows a maintenance page, and neither the watchdog nor the external monitor treats it as an outage; if it stays on for more than 12 hours, I get a reminder email",
      ],
      links: [
        { href: "/blog/tunnel-down-four-days" as Route, label: "Down for 4 days and nobody noticed →" },
        { href: "/blog/host-hardware-log" as Route, label: "Logging the host's hardware (in Chinese) →" },
      ],
    },
    {
      // 2026-12-13 (A2): mirrors the Chinese section. Backup and sync are live; the Worker has no route yet, so it takes no traffic
      heading: "Failover",
      diagram: {
        title: "Fallback when the desktop is down (backed up, not yet drilled)",
        caption:
          "Solid lines run every day today: visitors reach the desktop through the Tunnel, and after every successful deploy the static pages are synced in the background to a private container in Azure East Asia (Hong Kong). Dashed lines are not connected yet: the failover Worker is written and simulated locally, but it is not on the kbs0830.com route, so if the desktop went down right now visitors would still see Cloudflare's error page. Code: scripts/failover/ (worker.mjs, core.mjs, publish-azure.mjs, publish-bg.mjs), scripts/deploy.ps1.",
        chart: `flowchart TD
  V["Visitor"] --> CF["Cloudflare edge"]
  CF -->|"Today"| T["Tunnel → front door<br/>→ Next.js"]
  CF -.->|"Once routed<br/>not yet drilled"| W["Failover Worker<br/>asks the origin first"]
  W -.->|"Origin OK<br/>passed through as is"| T
  W -.->|"530 · timeout · 5xx"| AZ[("Azure East Asia<br/>(Hong Kong)<br/>private container<br/>read-only SAS")]
  AZ -.-> BP["Backup page<br/>with a backup-mode<br/>notice on top"]
  DP["Deploy succeeded"] --> SY{{"6 hours since<br/>the last sync?"}}
  SY -->|"No"| SK["Skip"]
  SY -->|"Yes"| UP["Background sync<br/>changed files only<br/>write SAS"]
  UP --> AZ`,
      },
      body: [
        "Why: the site runs on a single desktop. When the power, the internet connection or the Tunnel goes down, Cloudflare can only answer with pages it has cached and shows an error for everything else; once, the Tunnel was down for four days before anyone noticed. The idea: nothing changes day to day, and when the desktop can't answer, visitors get the static version from the latest build",
        "Status (13 December 2026): the backup is in the cloud and every deploy syncs it automatically, but the failover Worker is not on the route yet, so it takes no traffic. The forced drill, adding the route and a real drill with the Tunnel stopped are still to come; this section will only say it is live after those",
        "What is backed up: the 1,200 complete static pages rendered at build time, plus the JS, CSS and images they reference — 1,768 files, 131 MB compressed (first publish, 13 December 2026). Live pages such as the radar and airport boards have no backup; in failover mode they return a short \"temporarily offline\" page, and /api/ returns the origin's error unchanged",
        "Sync: it runs in the background after a successful deploy; the deploy doesn't wait for it, and a failure never fails the deploy. It is skipped if the last successful sync was less than 6 hours ago (every build changes the HTML, so a full sync is about 1,200 files); only changed files are uploaded, old files are deleted only after everything else is uploaded, and a \"this version is complete\" marker is written last. A sync that would delete more than half of the files is refused, so a broken build can't wipe the backup",
        "Permissions: two SAS tokens that only reach this one container and expire on their own. The one that can write stays on the desktop; the one on Cloudflare can only read, so even if it leaked the backup couldn't be changed. The container allows no anonymous access, and the publish script warns 30 days before a token expires",
        "Worker rules (once it is routed): when the origin is fine, its response is passed through untouched; only on a timeout, a 530 or a 5xx does it read the backup, adding an X-Failover header and a one-line backup-mode notice at the top of the page. Once the origin is judged down, requests for the next 15 seconds go straight to the backup so not every visitor waits for a timeout. If the Worker itself throws, it falls back to asking the origin directly — it must never make a working site unreachable",
        "Cost: covered by the student plan's credit, estimated at under US$1 a month (less than 0.2 GB stored; most of the cost is write operations), with budget alerts at US$2 and US$10. The region is East Asia (Hong Kong) because the student plan only allows a few regions; Japan East, the first choice, was blocked at creation",
      ],
      links: [{ href: "/blog/tunnel-down-four-days" as Route, label: "Down for 4 days and nobody noticed →" }],
    },
    {
      heading: "Analytics",
      diagram: {
        title: "Visitor analytics data flow",
        caption:
          "Three sources, each recorded separately: what browsers send back counts only real people, what the front door logs counts every request, and Cloudflare's numbers are the edge totals. Everything is stored as counts only, and a single module turns it into the public /stats page, the daily report and the weekly and monthly report emails. Code: scripts/server.js (front door), API routes, src/features/stats/.",
        chart: `flowchart TD
  BR["Browser ran JavaScript<br/>visits · Web Vitals"] -->|"Categories and values"| AP["/api/visitor-stats<br/>/api/web-vitals"]
  RQ["Every request<br/>incl. crawlers"] --> FD["Front door server.js<br/>traffic · 404s<br/>response times"]
  CF["Cloudflare<br/>Analytics API"] -->|"Hourly"| CD["Daily traffic"]
  AP --> D[("data/*.json<br/>counts only<br/>no IPs, no cookies")]
  FD --> D
  CD --> D
  D --> RP["lib/stats/reports.ts"]
  RP --> P1["/stats<br/>visitor analytics"]
  RP --> P2["/reports<br/>daily report"]
  RP --> P3["Weekly and<br/>monthly emails"]`,
      },
      body: [
        "Two separate ledgers: \"visits\" only count browsers that actually ran JavaScript (a small component in the layout reports in), while \"unfiltered traffic\" is counted by the front door for every request, which is the only way to see AI crawlers, search engines and scanners. Why separate them: the first version only checked whether the User-Agent said \"bot\", which can't stop scanners pretending to be browsers — a fake visitor country slipped into the stats",
        "Only counts by category are stored: pages keep just the path (anything that doesn't look like one of this site's routes becomes \"other\"), referrers keep just the domain, device and browser are bucketed from the User-Agent and the User-Agent itself is discarded; new versus returning visitors are tracked by the browser itself, so the server only receives yes or no. No IPs and no cookies — and so no cookie banner either",
        "Real-visitor Web Vitals, 404s, response times and Cloudflare's daily traffic each get their own JSON file; the public /stats page, the /reports daily report and the weekly and monthly emails (sent every Monday and on the 1st) are all computed from the same data by the same code, so the numbers always agree",
        "My own tools don't count: the external monitor and the warm-up carry their own User-Agent and are left out of the traffic stats; successful requests from local tools (warm-up, the 320 px check) are also kept out of the server log, but only if they come straight from the machine without passing through Cloudflare — a User-Agent alone can be faked by anyone wanting to hide their requests",
      ],
    },
    {
      heading: "Status-aware favicon",
      body: [
        "The tab icon is a terminal window, and its colour is the site's current status",
        "Indigo: running normally | amber: under maintenance | red: page error | green: running on my own machine in development (so local and production are easy to tell apart)",
        "The dot in the top-right corner is a new-feature light: normally white, it turns cherry-blossom pink right after a new feature ships (lit automatically when a deploy contains a feature commit, off again after 12 hours)",
        "Every size comes from one SVG — browser tab, phone home screen and favicon.ico — with a simplified drawing for small sizes so it still reads at 16 px",
      ],
    },
    {
      heading: "Quality",
      body: [
        "Dropping the animation library (for CSS, native <dialog> and React View Transitions) and moving to Server Components took mobile home page JavaScript from 225 KB to 170 KB in November 2026. Features have kept arriving since; measured at 390 px wide on 8 December 2026, the mobile home page loads 24 JavaScript files, 252 KB transferred",
        "Mermaid diagrams on project pages are pre-rendered to SVG with Playwright before each deploy (one light, one dark); when that shipped in November 2026, project page JavaScript fell from 2.8 MB to 565 KB. This page has seven diagrams, all pre-rendered the same way, so the browser never downloads mermaid; on phones a diagram that is too wide stops shrinking at 80% and scrolls sideways inside its frame instead, so the text stays readable",
        "Content-Security-Policy is enforced and blocked resources are reported automatically. On the day it went live it caught an analytics script that Cloudflare itself injects into pages at the edge — invisible locally, to curl and to automated tests",
        "No page may scroll sideways at 320 px: after every successful deploy, every production page is checked in the background, with an email if anything overflows",
        "A Tailwind v4 lesson: writing theme variables in square brackets (bg-[--accent]) compiles to invalid CSS, and buttons turned completely transparent in light mode. Parentheses are now used everywhere, and docs that show the wrong form on purpose are excluded from the style sources",
        "1,948 Vitest unit tests + 1,004 Playwright E2E tests (axe accessibility, every sitemap page returns 200, CSP violations, 320 px overflow); on the English pages of the bilingual site, a single visible Chinese character fails the tests",
      ],
      links: [
        { href: "/blog/csp-cloudflare-injected" as Route, label: "CSP caught a script Cloudflare injected →" },
        { href: "/blog/overflow-check-after-every-deploy" as Route, label: "The 320 px check after every deploy →" },
        { href: "/blog/tailwind-v4-bracket-var" as Route, label: "Tailwind v4 bracket variables made buttons transparent →" },
      ],
    },
  ],
  architectureDiagram: `flowchart TD
  V["Visitor's browser"] --> CF["Cloudflare edge<br/>DNS · HTTPS · WAF<br/>static page cache"]
  GH["GitHub cloud<br/>external check<br/>every 10 min"] -.-> CF
  CF -->|"Not cached, /api/, live"| T["Cloudflare Tunnel<br/>dials out from the PC"]
  subgraph PC["Desktop at home (Windows 11)"]
    T --> FD["Front door server.js<br/>port 3000<br/>logs · stats<br/>maintenance mode"]
    FD -->|"Forwards requests"| NX["Next.js 16<br/>the live slot"]
    FD -.->|"Only during deploys"| OLD["The other slot<br/>new or previous"]
    NX --> DATA[("data/<br/>JSON · SQLite")]
    NX --> AI["Ollama<br/>local AI"]
    FD --> RD["Home radar<br/>(local network)"]
    WD["Watchdog<br/>every 5 min"] -.->|"Checks, restarts"| FD
    RUN["GitHub Actions<br/>self-hosted runner"] -->|"deploy.ps1"| OLD
  end
  NX -->|"Server fetch + cache"| API["External APIs<br/>TDX · weather<br/>rates · air quality"]
  RUN -.->|"Synced after deploys"| AZ[("Azure East Asia<br/>static backup<br/>failover not yet drilled")]`,
} satisfies ProjectDetail;
