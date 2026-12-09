import type { Route } from "next";
import type { ProjectDetail } from "@/features/projects/lib/projects";

// 作品頁的英文內容（/en/projects/<slug>，2026-12-01 雙語版，待辦 A4）。一個 slug 一份，結構跟 projects.ts 的 detail 一樣。
// 作品的英文標題、一句話說明、成果本來就在 projects.ts（title／description／highlight），這裡只放作品頁的長內容。
// 規則（跟中文版一樣）：只寫查得到的事實、意譯不逐字翻；停止維護的作品（FoodLens Advisor、活動報名系統）不寫成維護中。
// 中文改了段落、這裡沒跟上，src/features/projects/lib/en/projects.test.ts 會擋（段落數、案例的條數要一樣）。
// 架構圖（mermaid）也翻：scripts/render-diagrams.mjs 會一起預先畫好。

// 作品頁上「看即時狀態」這類站內連結的英文文字（projects.ts 的 live.label 是中文）；連過去的頁面目前只有中文
export const projectLiveEn: Record<string, string> = {
  "kbs0830-web": "Architecture with live numbers (in Chinese)",
  "fr24-receiver": "Live status (in Chinese)",
  "election-map": "Open the map (in Chinese)",
};

export const projectDetailEn: Record<string, ProjectDetail> = {
  "foodlens-advisor": {
    caseStudy: {
      problem:
        "Most \"snap a photo, get the calories\" services upload the whole photo to a cloud model. Photos leak details of people's homes, and a single image costs thousands of tokens, so cost and latency are both high. The goal of this final project was a system that gives nutrition analysis and diet advice without the photo ever leaving the device.",
      decisions: [
        { what: "Run food detection in the browser", why: "ONNX Runtime Web (WASM) runs YOLOv8 directly in the browser, so the photo never has to be uploaded to any server." },
        { what: "Send only text labels to the language model", why: "The back end passes the detected food names to Gemini 2.5 Flash Lite for nutrition analysis — about 50–150 tokens per request, versus 5,000–10,000 tokens for sending the image." },
        { what: "Put a FastAPI back end (BFF) between the front end and the model", why: "The API key lives only in server environment variables, out of the browser's reach; requests and responses are typed with Pydantic v2, and malformed ones are rejected." },
        { what: "A fallback at every layer", why: "If the in-browser ONNX model finds nothing, it switches to TensorFlow.js COCO-SSD; the back end also has YOLOv8 and a ResNet-50 (Food-101) classifier, so any layer can fail over to the next." },
      ],
      tradeoffs: [
        "The main model knows 46 classes of Central Asian dishes; common Taiwanese food falls back to COCO-SSD's generic classes, so precise recognition is limited",
        "The language model only sees food names — not portions or cooking methods — so calories are estimates based on the name",
        "Errors show the real cause instead of filling the layout with fake data; the cost is that users see an error message when an external service fails",
      ],
      results: [
        "The photo stays in the user's browser the whole time",
        "The data sent to the language model is about 0.5–3% of sending the image (50–150 vs. 5,000–10,000 tokens)",
        "The front end needs no framework or bundler — plain HTML, CSS and JavaScript",
      ],
    },
    context: "This was also the final project for the Applied AI and Deep Learning course.",
    intro:
      "FoodLens Advisor is a lightweight diet assistant built on \"in-browser detection + cloud AI analysis\" — a thin-client, cloud-brain hybrid: upload a photo of your food and get a calorie estimate, a macronutrient breakdown and personalised diet advice.",
    sections: [
      {
        heading: "Pipeline",
        body: [
          "In the browser: ONNX Runtime Web (WASM) runs a YOLOv8 ONNX model that detects Central Asian dishes (46 classes), with 640×640 letterbox input and a 0.25 confidence threshold",
          "Fallback: when ONNX detects nothing, it switches automatically to TensorFlow.js + COCO-SSD (80 generic classes, loaded from a CDN)",
          "Back-end analysis: the detected food labels (plain text, not images) are POSTed to a FastAPI back end, which calls Google Gemini 2.5 Flash Lite for in-depth analysis",
          "Back-end fallback: the FastAPI side also has YOLOv8 (server-side inference) and a ResNet-50 Food-101 classifier as extra layers",
        ],
      },
      {
        heading: "Highlights",
        body: [
          "Images stay in the browser; only text labels leave the device — privacy first",
          "Text labels instead of a base64 image: the labels themselves are about 10–30 tokens and each request about 50–150 tokens, versus 5,000–10,000 tokens for an image (figures from the project README)",
          "An ONNX → COCO-SSD → Gemini fallback chain keeps the system working if any one layer fails",
          "No front-end framework: plain HTML5 / CSS3 / vanilla JS, no Node.js or bundler required",
        ],
      },
      {
        heading: "Stack",
        body: [
          "In-browser inference: ONNX Runtime Web (WASM) + TensorFlow.js COCO-SSD",
          "Back end: FastAPI + Pydantic v2 (typed request/response models)",
          "AI analysis: Google Gemini 2.5 Flash Lite",
          "Back-end fallback models: Ultralytics YOLOv8, Hugging Face ResNet-50 Food-101",
        ],
      },
    ],
    architectureDiagram:
      'flowchart TD\n  A["User uploads a photo"] --> B["In the browser<br/>ONNX Runtime Web (YOLOv8)"]\n  B -->|"food detected"| D["Text labels"]\n  B -->|"nothing detected"| C["TensorFlow.js<br/>COCO-SSD fallback"]\n  C --> D\n  D -->|"POST text labels only<br/>no image upload"| E["FastAPI back end"]\n  E --> F["Gemini 2.5 Flash Lite"]\n  F --> G["Calories / nutrients / diet advice"]',
  },

  "ticketing-system": {
    caseStudy: {
      problem:
        "Online registration and ticketing for a railway-themed cultural event. Requirements: a limited number of seats per train car, registering 1–10 people at once, several ticket types and add-ons, participants must read the event rules before they can tick \"I agree\", payment by bank transfer within three days, and the organiser notifies participants after reconciling payments.",
      decisions: [
        { what: "Store data in Google Sheets instead of running a database", why: "The organiser reads the list and reconciles payments right in the spreadsheet, so no admin panel was needed — and on Render's free tier there was no database to maintain." },
        { what: "Registration ID = date + running number; ID generation and writes are locked, and writes are de-duplicated by ID", why: "If a user double-clicks submit or the network retries, the list never ends up with two copies of the same registration." },
        { what: "Every row records the version of the sheet's schema", why: "After the columns change, the system detects the version mismatch at start-up and tries to fix it automatically, so old rows don't shift out of place." },
        { what: "Layered error codes, and a retry queue for failed emails", why: "E_VALIDATION, E_SHEET_UNAVAILABLE, E_SHEET_WRITE and E_SMTP_SEND show at a glance which layer failed; payment emails that fail can be resent through an API instead of disappearing silently." },
        { what: "Fall back to a temporary mode when Google Sheets is unreachable", why: "The registration page doesn't go down entirely, and participants can still fill in their details." },
      ],
      tradeoffs: [
        "Seat checks and writes are protected by a lock inside a single process; that holds because Render runs one gunicorn worker — scaling to several workers would need a database with transactions",
        "Each write first reads the whole sheet to de-duplicate, so the longer the list, the more each write costs",
      ],
      results: [
        "While it was live it handled about 20–30 real registrations; it also met bots submitting fake registrations in bulk, which were blocked afterwards with validation and limits",
        "The full flow went live: fill in the form → the system calculates the total and emails payment details → participants report the last five digits of their account via LINE or email → the organiser reconciles",
        "On phones, multi-person registration switches participants with a drop-down — one person at a time, three steps each",
        "Deployed on Render's free tier (gunicorn), with the front end and back end separated",
      ],
    },
    intro:
      "An online registration and ticketing system built for a cultural event organiser, with a separated front end and back end: a Flask API handles registration, payment and notification logic, the front end is plain HTML/CSS/JS, and it was deployed on Render (started by gunicorn).",
    sections: [
      {
        heading: "Architecture",
        body: [
          "Back end (backend/): Flask API entry point app.py, split into config / registration_service / sheet_service / email_service / models / errors / logging_utils / startup_guard modules",
          "Front end (frontend/): templates + static assets, fully separated from the back end",
          "Storage: written to Google Sheets in real time through the Google Sheets API, not a traditional database",
          "Deployment: Render free tier, WSGI entry backend.app:app, with an app.py shim in the root kept for older gunicorn start commands",
        ],
      },
      {
        heading: "Highlights",
        body: [
          "Two ways to confirm payment: a LINE message or an email reply, each with the last five digits of the account to speed up reconciliation",
          "Failed emails go to their own retry queue (/api/retry-email-queue) instead of being dropped silently",
          "Explicit error codes — E_VALIDATION, E_SHEET_UNAVAILABLE, E_SHEET_WRITE, E_SMTP_SEND and more — to trace which layer a problem came from",
          "Responsive front end; on mobile the participant picker becomes a drop-down",
        ],
      },
      {
        heading: "API",
        body: [
          "GET /api/bootstrap — load the event settings and remaining seats",
          "POST /api/register — submit a registration",
          "POST /api/retry-email-queue — resend failed payment emails",
        ],
      },
    ],
    architectureDiagram:
      'flowchart TD\n  U["Visitor"] -->|"fills in the form"| F["Front end<br/>frontend/ static pages"]\n  F -->|"POST /api/register"| B["Flask API<br/>backend/app.py"]\n  B --> R["registration_service"]\n  R --> S["sheet_service"]\n  S --> G[("Google Sheets")]\n  R --> E["email_service"]\n  E -->|"payment email"| U\n  E -.retry on failure.-> Q["/api/retry-email-queue"]',
  },

  "auto-following-robot": {
    caseStudy: {
      problem:
        "Tool carts in car repair shops are mostly pushed by hand, so mechanics move the cart while carrying tools — a safety risk. The goal of this project was a tool cart that follows the mechanic on its own (the competition entry was called \"Little Follower\").",
      decisions: [
        { what: "Split detection and control across two boards", why: "The Jetson Nano runs YOLOv8 to \"see\" and only tells the Arduino forward, back or stop through high/low GPIO levels; the Arduino drives the motors with PWM. The interface between them is just a few signal wires, which keeps debugging simple." },
        { what: "Judge distance from the height of the bounding box", why: "A box smaller than the preset means the person has walked away, so move forward; larger means too close, so back up — no extra distance sensor needed." },
        { what: "Reuse an FRC AM14U5 chassis and CIM motors", why: "A ready-made, competition-proven chassis let the time go into detection and control instead." },
        { what: "Add a physical stop button", why: "Whatever the software is doing, pressing it cuts the chassis motion." },
      ],
      tradeoffs: [
        "The motor controller took three tries: the Spark SPX's PWM wasn't compatible with the Arduino → the L298N couldn't supply enough current for the chassis motors → finally the BTS-7960 (up to 43 A)",
        "The control logic has only three states — forward, back and stop — and distance comes only from one camera's bounding-box height",
      ],
      results: [
        "Excellence Award, Power Mechanical category, 2024 (ROC year 112) national vocational high school project and creativity competition",
      ],
    },
    intro:
      "The competition entry was \"Little Follower (a following tool cart)\": a Jetson Nano runs YOLOv8 real-time tracking to recognise a person and signals an Arduino over GPIO, which drives an FRC AM14U5 chassis with CIM motors through a BTS-7960 motor driver to follow the target. The idea came from car repair shops, where tool carts are pushed by hand and cause safety risks. It won an Excellence Award in the Power Mechanical category of the 2024 national vocational high school project and creativity competition.",
    sections: [
      {
        heading: "Components",
        body: [
          "Jetson Nano 4GB + Logitech C270 (720p): the real-time vision compute and camera",
          "YOLOv8 (trained with Ultralytics, dataset built in Roboflow) + OpenCV: detection and tracking, outputting bounding-box height, count and confidence",
          "Arduino UNO + BTS-7960 motor driver (up to 43 A): reads the GPIO signals and drives the chassis with PWM",
          "Chassis reused from FRC: AndyMark AM14U5 six-wheel chassis + AM0255 2.5-inch CIM motors (5,310 RPM free speed) + 6-inch HiGrip wheels",
        ],
      },
      {
        heading: "Detection & Control",
        body: [
          "YOLOv8 keeps tracking the person in frame and outputs the bounding-box height H",
          "After comparing H with a preset X, the Jetson Nano outputs a high or low GPIO level to the Arduino",
          "The Arduino reads the level — high means forward, low means back, no signal means stop — and sets the chassis speed with PWM",
          "A separate physical stop button cuts the chassis motion when pressed",
        ],
      },
      {
        heading: "Fabrication",
        body: [
          "The upper storage frame was made by hand from angle steel and steel plate — cut, drilled and spot-welded — with three levels for tools, parts and an air compressor",
          "The motor controller went through three iterations: Spark SPX (PWM incompatible with the Arduino) → L298N (not enough current for the chassis motors) → BTS-7960 in the end",
        ],
      },
    ],
    architectureDiagram:
      'flowchart TD\n  C["Logitech C270<br/>camera"] --> J["Jetson Nano<br/>YOLOv8 tracking"]\n  J -->|"box height H"| G["GPIO output<br/>high / low"]\n  G --> A["Arduino UNO"]\n  A -->|"PWM signal"| M["BTS-7960<br/>motor driver"]\n  M --> D["AM0255 CIM motors<br/>+ AM14U5 chassis"]\n  A -.stop button.-> S["Stop"]',
    context: "This is a physical hardware competition project with no public code repository; the technical details come from the competition entry's write-up.",
  },

  "kbs0830-web": {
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
      "This site itself. Instead of renting cloud hosting, it runs on a desktop at home (i7-12700 + RTX 3070); my home internet blocks inbound ports 80/443, so it connects out through Cloudflare Tunnel. Beyond the web pages, the point is the automation a one-person operation needs: deployment, monitoring, alerts and backups all run without anyone watching. The six diagrams below cover, in order, the overall architecture, how a request is answered, the deploy pipeline after a push, the day-to-day development workflow, how problems get noticed, and how visitor analytics data flows — each one maps to real scripts in the repository.",
    architectureCaption:
      "Solid lines are requests and data; dashed lines only happen at certain times (the second slot that only runs during a deploy, the watchdog's checks, cloud monitoring). Pages Cloudflare has cached never reach the desktop at all; every request that does goes through the front door first, which forwards it to the slot that is currently live.",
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
            "Read from the top: first, does Cloudflare have it cached; then, what kind was this route marked as at build time. Live pages never wait for data: the shell goes out first and the data streams in once live-cache has it. The dashed part is what happens on deploy: purge the cache, then warm it up again. Code: Next.js 16 Cache Components, src/lib/live/live-cache.ts, scripts/cloudflare-config.ps1.",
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
  FD -->|"No"| AF["Background: warm-up<br/>320px check<br/>notify search engines"]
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
          "After a successful deploy, in the background: warm the edge cache from the sitemap, run a 320 px overflow check against production, notify IndexNow and resubmit the sitemap if content changed, and check that the Cloudflare settings haven't drifted; if the diagram SVGs or the résumé PDF changed they are committed automatically, with [skip ci] in the message so they don't trigger another deploy",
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
        heading: "Analytics",
        diagram: {
          title: "Visitor analytics data flow",
          caption:
            "Three sources, each recorded separately: what browsers send back counts only real people, what the front door logs counts every request, and Cloudflare's numbers are the edge totals. Everything is stored as counts only, and a single module turns it into the public /stats page, the daily report and the weekly and monthly report emails. Code: scripts/server.js (front door), API routes, src/lib/stats/.",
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
          "Mermaid diagrams on project pages are pre-rendered to SVG with Playwright before each deploy (one light, one dark); when that shipped in November 2026, project page JavaScript fell from 2.8 MB to 565 KB. This page has six diagrams, all pre-rendered the same way, so the browser never downloads mermaid; on phones a diagram that is too wide stops shrinking at 80% and scrolls sideways inside its frame instead, so the text stays readable",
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
  NX -->|"Server fetch + cache"| API["External APIs<br/>TDX · weather<br/>rates · air quality"]`,
  },

  "fr24-receiver": {
    caseStudy: {
      problem:
        "Aircraft constantly broadcast their position, altitude and flight code on 1090 MHz (ADS-B). I wanted to receive those signals at home, share them with Flightradar24 and bring the live status onto this site — but the receiver is at my home, so the site must not reveal where it is.",
      decisions: [
        { what: "Pi24 image + a DVB-T TV dongle", why: "A Raspberry Pi with a TV dongle as an SDR receiver; Flightradar24's fr24feed has dump1090 decoding built in — cheap, and the data is shared straight away." },
        { what: "The site only reads two JSON files on the LAN and keeps only aggregates", why: "The Flightradar24 sharing key and internal IP in the status data are never stored or sent out; the site reads every 2 seconds and keeps only now / today / peak concurrent aircraft, airlines, aircraft types and uptime." },
        { what: "Numbers only on the stats page; a map only on the live stream, and never centred on the receiver", why: "Plotting received aircraft positions puts the receiver at the centre of the circle. So /radar shows numbers only; the live stream map is fixed on the Kaohsiung area, draws no range rings, doesn't mark the receiver, doesn't compute coverage, and coarsens positions to about 100 metres. The site's only API that returns coordinates is delayed by 5 minutes for the public; only the live stream screen, with a key, gets real-time positions." },
        { what: "Full per-flight records for me only, and a column whitelist for the research version", why: "Since 2026-12-03 a CSV of every flight session is exported each hour (first and last seen, altitude range, aircraft type, the matching timetable flight). But origin and destination, the lowest altitude, the aircraft identifier and point-by-point tracks could all lead back to the receiver's location, so the full version lives only in the admin panel; the research version, downloadable after signing in with a university account, keeps whitelisted columns only, with times to the minute; the track-point file, which has coordinates, is for me only and kept for 30 days." },
        { what: "Monitor the receiver too", why: "Offline for more than 15 minutes, or no aircraft at all for 2 hours in the daytime, sends an email; a receiver reporting shutdown counts as offline. The Pi's own temperature, power and SD card are read over SSH every 15 minutes for the admin panel, and the weekly and monthly reports include a radar section." },
      ],
      tradeoffs: [
        "The stats page has no track map — the map lives only on the live stream; making the stream real-time was traded for not disclosing where the receiver is, drawing no range rings, and delaying the public coordinate API by 5 minutes",
        "A Raspberry Pi 3 on an ordinary micro-USB power supply is under-powered: after logging under-voltage warnings the whole board dropped off, and only the official power supply fixed it",
        "The receiver sits at home on Wi-Fi and drops off now and then, so uptime is never 100%. A single failed read that recovers within 30 seconds still counts as online; the cost is that a real outage shows as offline 30 seconds late, and the gain is that the live stream doesn't keep flashing \"receiver offline\"",
      ],
      results: [
        "Right after setup, about a million candidate signals a minute decoded into nothing; the gain was at maximum and noise drowned the signal — at gain 40 it decoded 6,663 messages from 21 aircraft in 41 minutes",
        "1,021 position decodes, 0 failures",
        "Over 19 days from 2026-11-21 to 12-09 it received 2,919 aircraft-days in total (different aircraft each day, added up; the same aircraft the next day counts again), with up to 7 at once; daily uptime from 12-02 to 12-08 was 99.5–99.9%",
        "Live status, hourly distribution, the last 30 days, airline and aircraft-type stats all feed this site's /radar page, plus a public API and an MCP tool",
        "Turned into a 24-hour YouTube live stream: reads the receiver every 2 seconds and draws the map and aircraft on a canvas; with no aircraft around it rotates through the Kaohsiung airport timetable, METAR weather reports and stats for the last three days",
      ],
    },
    intro:
      "A flight radar I built at home. Aircraft keep broadcasting their position, altitude and flight code on 1090 MHz (ADS-B); a Raspberry Pi with an SDR TV dongle can receive them, decode them and share them with Flightradar24 in real time. The flight log page records flights I've taken; this one picks up the planes flying overhead. The four diagrams below show the overall architecture, where the data from one read goes (and which fields each copy keeps), how problems get noticed, and how the live stream screen is drawn — none of them shows where the receiver is, and there are no distances or coverage figures.",
    architectureCaption:
      "Solid lines are the direction of the data; dashed lines are scheduled checks. The web server only reads the receiver over the LAN, and splits what it reads into three copies: stats that are numbers only, live positions kept for 20 minutes, and per-flight records for me only. Each copy keeps different fields — the next diagram has the details.",
    sections: [
      {
        heading: "Setup",
        body: [
          "Raspberry Pi (Flightradar24's Pi24 system) + a DVB-T TV dongle as the SDR receiver",
          "fr24feed does the decoding (dump1090) and sends the data to Flightradar24",
          "Two JSON files are exposed on the LAN — receiver status and the list of aircraft currently received — and this site reads from them",
        ],
      },
      {
        heading: "Troubleshooting",
        body: [
          "Right after setup: connected to Flightradar24 and the receiver was running, but about a million candidate signals a minute decoded into nothing, with noise at -31 dBFS",
          "The gain had never been set and defaulted to maximum, so noise drowned out the aircraft; with --gain 40 the noise dropped to -37 dBFS",
          "After a restart it decoded 6,663 messages from 21 aircraft in 41 minutes — 1,021 position decodes, 0 failures",
          "Restarting after a settings change, the software hung \"half shut down\" for half an hour: Flightradar24 still showed it as connected and the restart button on the web page did nothing, so the only fix was pulling the power — that case is now part of the automatic monitoring",
        ],
      },
      {
        heading: "On this site",
        diagram: {
          title: "One read — where the data goes",
          caption:
            "Read from the top: the receiver's two JSON files come in and only the needed fields are picked — the sharing key and internal IP are dropped right there. Then the data splits three ways, each keeping different fields: the public stats are numbers only; live positions are coarsened and lose their identifiers, and the public version is 5 minutes behind; per-flight records are for me only, and the research version is cut down again with a column whitelist. Code: scripts/lib/radar.js, radar-live.js, radar-flights.js.",
          chart: `flowchart TD
  M["monitor.json<br/>receiver status"] --> PICK["Pick only<br/>the needed fields"]
  AC["aircraft.json<br/>aircraft received"] --> PICK
  PICK -.->|"dropped"| DROP["Sharing key<br/>internal IP"]
  PICK --> AGG["Aggregate<br/>applySample"]
  AGG --> PUB["Counts · airlines<br/>types · uptime"]
  PUB --> P1["/radar stats page<br/>public API · MCP"]
  PICK --> LIVE["Live positions<br/>coarsened to ~100 m<br/>ids → HMAC"]
  LIVE --> K{{"Live stream<br/>key?"}}
  K -->|"no"| D5["Positions from<br/>5 minutes ago"]
  K -->|"yes"| D0["Real time<br/>stream screen only"]
  PICK --> REC["Per-flight records<br/>exported hourly"]
  REC --> FULL["Full CSV<br/>admin panel"]
  REC --> WL["Research CSV<br/>column whitelist"]`,
        },
        body: [
          "The site's front door (scripts/server.js) reads the receiver's two JSON files on the LAN every 2 seconds; aggregates go into radar.json, numbers only — now / today / peak concurrent aircraft, the hourly peak, airlines, aircraft types and uptime. /radar, the public API and the MCP tool all read this one file",
          "Privacy: the Flightradar24 sharing key and internal IP in the status data are dropped as soon as they're read, never stored or sent out; the stats page shows no positions and computes no coverage. \"Flights received now\" lists only the flight number, aircraft type and altitude (rounded to 1,000 feet), with no aircraft identifier",
          "The site's only API that returns coordinates is the one behind the live stream screen: coordinates coarsened to about 100 metres, aircraft identifiers replaced by short HMAC codes whose key is regenerated on every start, kept for 20 minutes; requests without the live stream key only get positions from 5 minutes ago (since 2026-12-03), so it can't be used for real-time tracking",
          "Per-flight records (2026-12-03): first and last seen, altitude range, top ground speed, aircraft type and the matching Kaohsiung timetable flight, exported as CSV on the hour. The full version has the aircraft identifier, origin and destination and the lowest altitude and lives only in the admin panel; the research version, downloadable after signing in with a university account, keeps whitelisted columns only, with times to the minute",
          "Flight lookup (2026-12-09): /radar takes a flight number and shows on how many of the recorded days this radar received it, and when it last did. It reads a separate index of just \"date → airline callsigns\", kept for 120 days and backfilled from the hourly CSV back to 12-03 — no times, positions or altitudes, and private aircraft whose callsign is their registration are not recorded",
          "Live stream: the same data drawn as a 24-hour YouTube stream (OBS captures the web page); with no aircraft around it rotates through the Kaohsiung airport arrivals and departures, airport weather reports (there's also a METAR translator tool) and stats for the last three days; the details are in the blog post \"Turning my home flight radar into a live stream\" (in Chinese)",
          "Monitoring: offline for more than 15 minutes, or no aircraft at all for 2 hours in the daytime, sends an email; the weekly operations report includes a radar section",
        ],
      },
      {
        heading: "Hardware & reliability",
        diagram: {
          title: "How problems with the radar get noticed",
          caption:
            "The top half decides \"online or not\": a single failed read that recovers within 30 seconds isn't offline, so the live stream doesn't flicker, and a receiver reporting shutdown (stuck half shut down) always counts as offline. The bottom half is the watchdog, every 5 minutes: offline too long or too quiet in the daytime sends an email, only once per cooldown for the same problem, plus one when it recovers. Bottom right is the Pi's own health check, which only goes to the admin panel. Code: scripts/lib/radar.js, scripts/watchdog.ps1, scripts/lib/radar-health.js.",
          chart: `flowchart TD
  POLL["Front door reads<br/>the receiver every 2 s"] --> ST{{"Reachable, connected<br/>not shutdown?"}}
  ST -->|"yes"| OK["Online<br/>remember this read"]
  ST -->|"no"| G{{"Last good read<br/>within 30 s?"}}
  G -->|"yes"| OK2["Still online<br/>no flicker"]
  G -->|"no"| OFF["Offline"]
  WD["watchdog<br/>every 5 min"] --> C1{{"Offline for<br/>over 15 min?"}}
  OFF -.-> C1
  C1 -->|"yes"| M1["Email: likely cause<br/>24 h cooldown"]
  WD --> C2{{"No aircraft for<br/>2 h in daytime?"}}
  C2 -->|"yes"| M2["Email: antenna or<br/>gain may be off"]
  M1 --> BACK["Email on recovery<br/>with how long"]
  SSH["SSH every 15 min<br/>temp · power · SD card"] --> ADM["Admin panel"]`,
        },
        body: [
          "Hardware: Raspberry Pi 3 Model B on Wi-Fi with a 16 GB SanDisk card; the DVB-T dongle connects to an antenna. The Pi 3 is fussy about power: an ordinary micro-USB supply under-volts it, and after logging under-voltage warnings the whole board dropped off — the official supply fixed it for good.",
          "Gain: the dump1090 built into fr24feed defaults to maximum gain, and the noise drowns out the aircraft; switching to --gain 40 took decoding from nothing to 6,663 messages in 41 minutes.",
          "Temperature: without a heatsink the Pi 3 sits at 68–72 °C right after boot (it throttles at 80 °C), so the admin panel tracks the 24-hour maximum.",
          "\"Half shut down\": when network time sync jumps the clock forward after boot, fr24feed restarts itself and then gets stuck in a shutdown state; Flightradar24 still shows it as connected, and the web restart button doesn't help. The site now treats \"receiver reports shutdown\" as offline, in both the display and the alerts.",
          "Debugging disconnects: the journal is now kept on the SD card and Wi-Fi power saving is off, so after the next reboot I can still see what happened at the end of the previous boot; before, the logs lived only in memory and vanished on reboot.",
          "Every 15 minutes the admin panel reads the Pi over SSH: temperature, power and throttling flags (under-voltage now and under-voltage since boot recorded separately), SD card error count, file system state and whether fr24feed is running — shown only in the admin panel.",
        ],
      },
      {
        heading: "The live stream screen",
        diagram: {
          title: "The live stream: how one frame is drawn",
          caption:
            "OBS opens an ordinary web page that asks the server for samples every 2 seconds, interpolates between two samples and dead-reckons from speed and heading when data is late, so the frames are continuous. The dashed lines are the page's own safety nets: if a deploy changes the version, or no data arrives for 40 seconds in a row, it reloads itself (OBS's browser source never refreshes on its own). Code: src/app/(zh)/radar/live, src/components/live/RadarLiveScreen.tsx, scripts/lib/radar-live.js.",
          chart: `flowchart TD
  OBS["OBS browser source<br/>opens the stream page"] --> API["Coordinate API<br/>key = real time"]
  API --> BUF["Samples from<br/>the last 8 minutes"]
  BUF --> HAS{{"Any aircraft?"}}
  HAS -->|"none or offline"| IDLE["Dim the map<br/>rotate timetable<br/>METAR · 3-day stats"]
  HAS -->|"yes"| POS{{"New data<br/>for this moment?"}}
  POS -->|"yes"| LERP["Interpolate<br/>between samples"]
  POS -->|"no"| DR["Dead-reckon from<br/>speed and heading<br/>up to 75 s"]
  LERP --> DRAW["canvas: paste the<br/>pre-drawn base map<br/>then the aircraft"]
  DR --> DRAW
  API -.->|"new version"| RL["Reload itself"]
  API -.->|"40 s without data"| RL`,
        },
        body: [
          "Data: the server reads the receiver's aircraft list every 2 seconds and keeps each aircraft's position, speed and heading for the last 20 minutes only; what it serves is \"position at a point in time\", with aircraft identifiers replaced by short HMAC codes whose key is regenerated on every start, and coordinates coarsened to about 100 metres.",
          "Drawing: the whole screen is one canvas. Things that don't move — coastline, county borders, runways, navaids — are drawn once and pasted onto every frame; aircraft are interpolated linearly between samples and dead-reckoned from speed and heading when data is late. It keeps up at 2560×1440 and 60 frames a second.",
          "Base map: the coastline is Natural Earth 10m data clipped to the Kaohsiung area and simplified to about 700 points (11 KB), county borders come from g0v's taiwan-atlas, and airports and navaids are OurAirports public-domain data — no external map service, which keeps the stream stable.",
          "With no aircraft: the map blurs and dims and rotates through the Kaohsiung airport timetable, airport METAR reports (with a plain-language translation) and stats for the last three days, switching back as soon as a plane appears. \"Offline\" is judged by whether aircraft actually arrive, not just the reported status, so a stuck status doesn't leave the screen stuck on offline.",
          "OBS: the stream captures the web page with OBS's browser source. It never refreshes on its own, so the page reloads itself when it detects a new deploy, and also after 40 seconds without data. The volume meter on the left reads the mixer levels over OBS's built-in WebSocket, because OBS's embedded browser doesn't let web pages use the microphone.",
          "Privacy rules: the map is fixed on the Kaohsiung area, not centred on the receiver; no range rings, no receiver marker, no coverage; the sweep line is centred on downtown Kaohsiung purely for atmosphere. The site never states the receiver's location or radar code.",
        ],
      },
    ],
    architectureDiagram: `flowchart TD
  A["Aircraft<br/>ADS-B 1090 MHz"] --> R["SDR TV dongle"]
  R --> P["Raspberry Pi<br/>fr24feed"]
  P --> F["Flightradar24"]
  P -->|"LAN JSON"| S["Site front door<br/>reads every 2 s"]
  S --> J1[("Stats<br/>numbers only")]
  S --> J2[("Live positions<br/>kept 20 min")]
  S --> J3[("Per-flight records<br/>admin only")]
  J1 --> V["/radar stats page<br/>public API · MCP"]
  J2 --> L["Live stream screen<br/>canvas"]
  L --> Y["OBS → YouTube 24h"]
  J3 --> AD["Admin panel<br/>research CSV"]
  P -.->|"SSH every 15 min"| H["Health check<br/>temp · power"]
  J1 -.->|"email when offline"| W["Watchdog"]`,
  },

  "election-map": {
    caseStudy: {
      problem:
        "Election results sites show one race in one county at a time. To see how many times a county has changed parties, how long one party has held it, or how the same township voted across different elections, you have to compile it yourself. I wanted a clickable map — and the data had to be right. Once it was done, the next question was: when the 2028 presidential and legislative results come out, how do I update it as quickly as possible without introducing errors?",
      role: "Personal project: data collection, cleaning, verification, the map and the interface (including mobile) are all my own work.",
      decisions: [
        { what: "Read the static JSON behind the pages instead of scraping HTML", why: "The Central Election Commission's election database is a single-page app backed by JSON files with fixed paths: one file at county level and one per county at township level. That's more stable than parsing tables and easier to verify. 2026 isn't in the database yet, so it reads the vote-counting site's 368 township pages and 7,781 village pages instead." },
        { what: "Check every dataset against another number before drawing it", why: "622 county-magistrate vote totals across all elections must equal the township sums; the 2024 presidential vote, the 2008 and 2024 party-list shares, the 910 council seats of 2022 and the county totals of the 22 referendums held at the time were all checked against official figures. Stopping whenever a check failed is how I caught double-counted 2008 party votes and missing 2004 township data for Yunlin and Taitung." },
        { what: "Turn verification into a script that runs on every election, with no hard-coded years", why: "The checks used to be print statements at the end of each cleaning script, comparing against two hard-coded dates. validate.py runs the same set on every dataset and every election: county valid votes equal the township sum, the top three shares don't exceed 100%, every township exists on the map, and the latest election has 22 counties. Its first run found a referendum case the commission had added, and 11 districts of the old Kaohsiung City filed under New Taipei in the council data." },
        { what: "Put datasets, party colours and cycles in one config file read by both Python and the site", why: "The site had thirty-odd branches on dataset codes (legends, tooltips, the list, the detail panel), and the Python side hard-coded the same things in three places. With config/datasets.json, adding a dataset of an existing kind only changes the config; the export writes the SHA-1 of the site's copy into meta.json, and a site test compares it with its own copy, so a copy that wasn't synced or was edited by hand fails." },
        { what: "Draw the map as SVG and simplify the borders myself", why: "g0v's raw township borders are 20 MB; Douglas–Peucker simplification brings them to 469 KB (about 100 KB compressed). Outlying islands sit in an inset on the left, and clicking a county zooms into its townships — no external map service, no map library." },
        { what: "Load data on demand, and draw the first map at build time", why: "The data is 11 JSON files; the first screen needs only the county borders (42 KB) and the magistrate data (about 280 KB uncompressed), and other datasets, township borders and population load when selected. On 2026-12-04 a low-end phone (Galaxy A21s) measured an LCP of 2,744 ms, because the first map couldn't be drawn until the JSON arrived; now the build computes the default map and its one-line summary from the same data with the same code, so it shows as soon as the HTML arrives — and the page is still fully static." },
        { what: "State the counting rules on the page", why: "A party change is based on the winner's registered party; independents don't count as a party; magistrates and councillors from before county mergers aren't compared; 2026 is a snapshot from the vote-counting site — the same numbers counted differently lead to different conclusions." },
      ],
      tradeoffs: [
        "2026 is a post-count snapshot, not the commission's final announcement; Yunlin's magistrate race was decided by 173 votes and Hualien's by 357, so recounts are possible",
        "Township borders are the 2010 version, simplified, so later boundary tweaks aren't reflected; the positions and sizes of outlying islands are schematic",
        "The map started as a standalone static front-end app and was rewritten on 2026-11-30 as React components on this site (dark mode, keyboard support, mobile drawer); the cost is about 60 KB of component code, loaded only on this page",
        "The config only covers datasets of an existing kind: a brand-new kind (neither parties nor yes/no) still needs its own drawing code, and fetching and cleaning are still one script per dataset because every source is different. There is no real 2028 data yet, so \"a new election needs no code changes\" has only been tested with fake data",
      ],
      results: [
        "Six kinds of elections, every county and all 368 townships are clickable; every county and township has a timeline across elections (consecutive terms, number of party changes)",
        "Covers 8 rounds of magistrates, 8 presidential elections, 9 legislative elections, 8 rounds of councillors, 5 rounds of village chiefs and 23 national referendums, from 1995 to 2026",
        "Found and fixed seven data and interface bugs: old county codes double-counting party votes (11.7M votes became 9.78M), missing 2004 data, map objects merging two places into one, New Taipei covering Taipei, and a huge focus ring covering the whole map after a click; the validator's first run then caught a missing referendum case and old Kaohsiung districts filed under New Taipei",
        "Before the config refactor the outputs were saved; afterwards the 9 site JSON files and 6 old static-site files matched item by item, and the comparison caught a wrong lead value for units won only by independents",
        "72 unit tests (state derivation, consecutive terms, population statistics, keyboard navigation) and 17 E2E tests (including the New-Taipei-covers-Taipei and focus-ring regressions, and the first screen at 320 px on mobile)",
        "Production desktop LCP has a median of 1.5–1.8 s (2026-12-08, Chrome, 4× CPU slowdown, cold start, 3 runs at each of two screen sizes)",
      ],
    },
    intro:
      "County magistrates, presidents, legislators, councillors, village chiefs and national referendums on one clickable map of Taiwan: start with the party map or turnout by county, click into a township, and every place has a timeline across elections. All data comes from the Central Election Commission's open data. The four diagrams below show the overall architecture, how the data is updated and verified, how one config file keeps Python and the site in step, and what happens after a click on the map.",
    architectureCaption:
      "The four data sources are at the top. Election data is fetched, cleaned and verified in a private Python project and only exported once it passes; population data is compiled directly by a separate script in this site's repo. The dashed lines are the config file: the same datasets.json is read on both sides. The map on the site calls no external service — all the data is its own static files.",
    sections: [
      {
        heading: "Data & checks",
        diagram: {
          title: "Updating the data: one command, always verified at the end",
          caption:
            "Read from the top: first ask the commission whether there's a new election, and rerun by group only if there is. If any of the three checks fails, nothing is exported and the site keeps its data; the sync script only accepts valid JSON with at least one election per dataset, and leaves everything untouched otherwise. Code: src/update.py and src/validate.py in election-analysis, scripts/sync-election.js on this site.",
          chart: `flowchart TD
  C["update.py --check"] --> N{{"New election<br/>or case?"}}
  N -->|"no"| E["Nothing to do"]
  N -->|"yes"| G["Rerun by group<br/>president · legislature<br/>referendum"]
  G --> P["Fetch → clean<br/>→ export JSON"]
  P --> V{{"validate.py<br/>every election"}}
  V --> V1["County valid votes<br/>= township sum"]
  V --> V2["Every township<br/>is on the map"]
  V --> V3["Latest election<br/>has 22 counties"]
  V1 --> R{{"0 errors?"}}
  V2 --> R
  V3 --> R
  R -->|"no"| FIX["Find the cause<br/>fix the cleaning"]
  FIX --> P
  R -->|"yes"| SY["sync-election.js<br/>valid files only"]
  SY --> CT["Site contract tests<br/>cycles · counties"]`,
        },
        body: [
          "Sources: the Central Election Commission's election database (1994–2022; the open datasets are licensed under the Open Government Data License, version 1.0) and the 2026 (ROC 115) vote-counting site. The bottom of the page carries the required attribution notice and states that it is unofficial and that the commission's announcements are authoritative",
          "Coverage: county magistrates (1997/98–2026), presidents (1996–2024), legislators (districts 1995–2024, party list 2008–2024), councillors (1998–2026), village chiefs (the 2010 special municipalities, 2014–2026) and 23 referendums (2004–2026)",
          "Verification: county-level figures are checked against township sums and key numbers against official figures; where the gap is large (Yunlin and Taitung in 2004) nothing is forced onto the map, and the page notes that only county-level data exists",
          "One-command updates: update.py --check compares the commission's lists with the election dates already on hand and lists what's missing; updates run by data type, and the magistrate group, which only changes every four years, needs an extra --local flag. The very first --check listed one extra referendum case from 2026-11-28; rerunning the referendum group, all 23 cases passed verification",
          "The council-data bug: the same county code meant different counties in different eras (02_000 was the old Kaohsiung City before 2006 and New Taipei from 2010), and the name lookup took whichever sorted first, so old Kaohsiung councillors were filed under New Taipei. County and township sums still matched and the seat total didn't change — it was the \"every township is on the map\" check that caught it",
          "In 2026, 11 villages were still undecided (9 ties awaiting a drawing of lots, 2 polling stations not yet reported); they are excluded from the stats with a note",
        ],
        links: [
          { href: "/blog/election-map-open-data-pitfalls" as Route, label: "Taiwan's election open data: five pitfalls →" },
          { href: "/blog/election-map-modular-2028" as Route, label: "Getting ready for 2028: the validator found two problems on day one →" },
        ],
      },
      {
        heading: "One config, two readers",
        diagram: {
          title: "One config file, read by both Python and the site",
          caption:
            "The Python copy is the full config; the export strips the fields only Python uses (update groups, cycle table), the sync script copies the site's version in, and its SHA-1 goes into meta.json. The two hexagons are site-side tests: if the list of names in the config differs from what the code implements, or the hash doesn't match, the test fails. Code: config/datasets.json and src/export_json.py in election-analysis, src/lib/election/ on this site.",
          chart: `flowchart TD
  CFG["config/datasets.json<br/>Python copy"] --> PY["update · validate<br/>build_site"]
  CFG --> EX["export_json.py<br/>drops Python-only fields"]
  EX --> WCFG["Site's<br/>datasets.json"]
  EX -->|"SHA-1"| META["meta.json"]
  WCFG --> PA["parties<br/>colours · short names"]
  WCFG --> DS["datasets<br/>kind · metrics · UI text"]
  WCFG --> VO["vocab<br/>allowed names"]
  PA --> SITE["Site<br/>map · panel · list"]
  DS --> SITE
  VO --> T1{{"Names match<br/>the code?"}}
  SITE --> T1
  META --> T2{{"Hash matches<br/>site's copy?"}}
  WCFG --> T2
  T1 -->|"no"| FAIL["Test fails"]
  T2 -->|"no"| FAIL`,
        },
        body: [
          "Before: the site had thirty-odd checks that branched on the dataset code (legend text, tooltips, list headers, which blocks the detail panel shows), and the Python side hard-coded party colours, update groups and magistrate cycles in three separate places",
          "Now config/datasets.json is the single source: party colours and short names; each dataset's kind, cycle rules, metrics, UI text and panel fields; and the update groups and cycles. The site doesn't read the Python project — a sync script copies the same file in",
          "A config file can't express the shape of a record (\"column 6 is seats\"), so how values are read and which panel blocks exist are still code, referenced from the config by name; if the list of names (vocab) differs from what the code implements, a test fails",
          "How I knew nothing broke: outputs were saved before the refactor, and afterwards the 9 site JSON files and 6 old static-site files matched item by item; the site also draws the map once for every metric of every dataset and checks that no tooltip contains undefined, NaN or an unreplaced brace",
          "It was also tested with a fake 2028: one fake election appended to the real presidential data, checking that \"the previous election\" is the previous cycle in the data rather than a hard-coded year and that every county gets a colour; the year range and notes on the page now come from meta.json and notes.json, so when official data arrives I just delete one note",
        ],
        links: [{ href: "/blog/election-map-config-driven" as Route, label: "Moving \"which elections exist and how to draw them\" into one config file →" }],
      },
      {
        heading: "Map & UI",
        diagram: {
          title: "What happens after a click on the map",
          caption:
            "The user's raw choices are kept as they are and written into the URL; the screen uses state derived on every render, so switching to a dataset without that year falls back to the latest election, and switching back restores the year you chose. A dataset downloads the first time it's needed and stays in memory; failed loads aren't kept, so clicking again retries. Code: src/lib/election/view.ts and loader.ts, src/components/election/.",
          chart: `flowchart TD
  U["Click a county, switch<br/>dataset or year"] --> RAW["Raw choices<br/>written to the URL"]
  RAW --> DER["Derived on every render<br/>invalid → latest"]
  DER --> NEED{{"Dataset<br/>loaded yet?"}}
  NEED -->|"no"| L["fetch JSON<br/>kept in memory"]
  L -->|"fails"| RETRY["Show the error<br/>click to retry"]
  L -->|"ok"| BM
  NEED -->|"yes"| BM["buildMap<br/>colours · tooltips · legend"]
  BM --> SVG["SVG paths<br/>darker = bigger lead"]
  BM --> HL["One-line summary<br/>counties per party"]
  BM --> PNL["Detail panel<br/>timeline"]`,
        },
        body: [
          "All native SVG: county borders and each county's township borders are simplified into paths; polygon holes must be stored too and drawn with fill-rule: evenodd, or New Taipei covers Taipei when it is selected and brought to the top",
          "Colours: party map (darker means a bigger lead), turnout, referendum approval rates and the share of people aged 65+; places that changed party since the previous election can be highlighted. Fills use color-mix with the site's background colour, so dark mode needs no second palette",
          "Timelines: each county and township shows consecutive terms, the number of party changes, and every winner with their margin",
          "Accessibility: map elements work with the keyboard and have accessible names; clicked elements don't use the browser's default focus ring (on SVG it is drawn as a huge circle covering the whole map) — a custom outline appears only for keyboard focus",
          "Derive state instead of patching it in an effect: an invalid year or metric after switching datasets is replaced during render, so there's no extra render and no flash of the wrong map. The selection is written into the URL, so a shared link opens the same map",
        ],
        links: [{ href: "/tools/election-map", label: "Taiwan election map · notes and data sources (in Chinese)" }, { href: "/en/tools/open-data", label: "Taiwan open data: maps and charts overview" }, { href: "/en/tools/water-hardness", label: "Tap water hardness map" }, { href: "/en/tools/kaohsiung-accidents", label: "Kaohsiung traffic accident hotspot map" }],
      },
      {
        heading: "Mobile",
        body: [
          "The map must be on the first screen: a smaller title and the controls squeezed into four rows (election type, what to show, a horizontally scrolling year picker, options)",
          "Details live in a bottom drawer: collapsed it shows only the name and one line (about 90 px), and tapping the header opens it to 80% of the height",
          "Taipei, Keelung, Hsinchu City, Chiayi City and the outlying islands are too small to tap accurately on a phone, so they get a quick-pick row above the map",
        ],
      },
    ],
    architectureDiagram: `flowchart TD
  CEC["CEC election database<br/>static JSON"] --> F["Fetch + clean<br/>Python"]
  CNT["2026 vote-counting site<br/>HTML pages"] --> F
  GEO["g0v township borders<br/>20 MB"] -->|"simplify"| F
  F --> V{{"validate.py<br/>every election"}}
  V -->|"errors"| X["Stop and investigate<br/>no export"]
  V -->|"passes"| D["Export JSON"]
  D --> S["sync-election.js<br/>check, then copy"]
  RIS["Household registry<br/>village age data"] --> PP["build-election-pop.py<br/>sum to townships"]
  S --> PUB[("public/election<br/>static JSON")]
  PP --> PUB
  CFG["datasets.json<br/>datasets · colours"] -.-> F
  CFG -.->|"same file"| WEB
  PUB --> WEB["Next.js page<br/>first map at build"]
  WEB --> B["Browser<br/>loads on demand"]`,
    context: "The Python code that compiles the data and the numbers used for verification live in a private GitHub repository; the map on this site is the static data it produces plus this site's React components.",
  },

  "yen-rate-analyzer": {
    caseStudy: {
      problem:
        "Before exchanging yen you have to check each bank's rate one by one — and even with the numbers in front of you, you don't know whether now is a good time. This project gathers several banks' rates in one place and answers the question directly: should you exchange now?",
      decisions: [
        { what: "Banks defined in a config file, scraped by 6 threads in parallel", why: "Adding a bank means editing the config; the six banks' network waits overlap instead of running one after another." },
        { what: "Wrap SQLite in a repository pattern", why: "All data access sits in one layer that handles transactions and consistency, so the upper layers never touch the database directly." },
        { what: "Return the last successful data when a scrape fails (Last Known Good)", why: "If one bank can't be reached for a moment, the page shows its most recent rate instead of a blank." },
        { what: "Backfill historical rates from Yahoo Finance", why: "Bank pages only show today's rate; Yahoo Finance fills in the history." },
        { what: "Turn the rate into a buying recommendation", why: "Target rate = budget in TWD ÷ the item's price in yen; if a bank's cash selling rate is below the target, it recommends exchanging now, otherwise waiting." },
      ],
      tradeoffs: [
        "The scraper depends on each bank's page structure, so a redesign means updating that bank's parsing config",
        "The history uses Yahoo Finance's market rate (JPYTWD=X daily close) for all six banks, so it is not each bank's real historical rate; differences between banks are only visible from when the scraper started recording",
        "A 5-minute cache: refreshing within that window shows the last scraped rates, in exchange for not hammering the bank sites",
      ],
      results: [
        "Rates from six banks — Bank of Taiwan, First, Hua Nan, E.Sun, Cathay United and Yuanta — in one interface, with the cheapest one highlighted",
        "A Flask interface plus a REST API, with an item converter and a 90-day trend chart",
        "The converter includes 23 common items and 10 popular souvenirs (for example a PS5 disc edition at ¥66,980, a 5-pack of Ichiran ramen at ¥2,100)",
        "This site's project page has a live version: it fetches Bank of Taiwan and E.Sun rates and gives a recommendation with the same rules",
      ],
    },
    intro:
      "A Python platform for monitoring and analysing yen exchange rates in real time. A config-driven design brings several banks' rates together: parallel scrapers fetch the latest rates, SQLite stores them, Flask serves the interface and a REST API, and there's an item converter and a historical trend chart. Final project for the Big Data Warehousing course.",
    sections: [
      {
        heading: "Architecture",
        body: [
          "Config-driven scraper: six banks (Bank of Taiwan, First, Hua Nan, E.Sun, Cathay United, Yuanta) are defined in a separate config, so adding a source only means editing the config; 6 threads scrape in parallel",
          "Persistence layer: a repository pattern gives one interface for data access, with transaction management and consistency guarantees",
          "Service layer: a cache cuts network requests, and a Last Known Good (LKG) fallback keeps the service available",
          "History backfill: the Yahoo Finance API backfills historical rates automatically for long-term trends",
        ],
      },
      {
        heading: "Crawler",
        body: [
          "Each request waits a random 0.2–0.5 seconds and rotates the User-Agent, with a 10-second timeout; failures aren't retried but handed to LKG (the config has a retry count, but the scraper never uses it)",
          "Every bank's page is structured differently: which row is yen and which column is the cash selling rate are selectors in the config; E.Sun's page differs the most and got its own parser",
          "After parsing, pandas cleans everything in one pass: commas, spaces and dashes removed, numbers extracted with regular expressions and converted; rates outside 0.1–0.5 (TWD per yen) are dropped as parse errors, and each bank keeps one row",
        ],
      },
      {
        heading: "Data & cache",
        body: [
          "One SQLite rates table (bank, rate, time) indexed on (bank, time); \"latest row per bank\" comes from a single window-function query",
          "A 5-minute cache: refreshing within the window doesn't scrape again; it fetches only after expiry",
          "LKG works per bank: if one bank fails, its most recent valid row in the database is used while the others keep their live rates",
          "The trend chart plots the daily best (lowest) and average rate for the last 90 days; when data is missing it backfills from Yahoo Finance (backing off and retrying on HTTP 429)",
        ],
      },
      {
        heading: "Purchase Decision Engine",
        body: [
          "Target rate = budget in TWD ÷ the item's price in yen, compared with the bank's cash selling rate: at or below the target means \"buy now\", otherwise \"wait\"",
          "It outputs an actionable recommendation instead of handing the user a chart to interpret",
          "You can also add a rate markup (%); the converter prices items in TWD as best rate × (1 + markup)",
        ],
      },
      {
        heading: "API",
        body: [
          "GET /api/rates — latest rate for each bank (JSON, with cache status)",
          "GET /health — health check: how many rates there are and how long ago the cache was refreshed",
          "GET /export_csv — export historical rates",
          "GET /import_top10 — import the popular items list (also available as the flask init-data command)",
        ],
      },
    ],
    context: "Final project for the Big Data Warehousing course.",
    architectureDiagram:
      'flowchart TD\n  C["Parallel scraper<br/>crawler.py"] -->|"several banks"| D[("SQLite<br/>db_manager.py")]\n  Y["Yahoo Finance API"] -->|"history backfill"| D\n  D --> S["rate_service.py<br/>cache + LKG fallback"]\n  S --> E["Purchase decision engine"]\n  E -->|"buy now / wait"| U["Flask front end<br/>app.py"]\n  S --> T["trend_chart.py<br/>trend chart"]\n  T --> U',
  },

  "expense-tracker": {
    caseStudy: {
      problem:
        "Most university students live on a fixed monthly allowance, but small costs — eating out, entertainment, commuting — easily leave them short by the end of the month. The goal was a desktop expense tracker with no sign-up and no ads that you can open and use right away.",
      role: "Group final project for the Programming III course, built together with teammates.",
      decisions: [
        { what: "Store data in CSV files instead of a database", why: "The file is created automatically on first run, so users don't install or configure anything." },
        { what: "Three-level budget warning", why: "Based on the share of the budget spent, it shows \"on track / close to the limit / over budget\" with the text colour changing, so the status is clear at a glance." },
        { what: "Read files on a background thread (QThread)", why: "The table and the pie chart update together once the data is loaded, and the window doesn't freeze while it reads." },
      ],
      tradeoffs: [
        "CSV has no transactions or protection against concurrent writes, so it suits one person on one machine; deleting a record rewrites the whole file",
        "The budget field says \"this month's budget\", but total spending sums every record in the CSV without filtering by month, so using it across months means clearing the file by hand (found when revisiting the code in 2026-11; not fixed yet)",
        "The four categories (food, transport, entertainment, other) are fixed and can't be customised",
      ],
      results: [
        "A desktop app (PyQt5) for adding and deleting expenses, setting a monthly budget, with a category pie chart that updates live",
        "The date defaults to today, amounts accept whole numbers only, and deleting asks for confirmation",
      ],
    },
    intro:
      "A desktop expense tracker designed for university students: most live on a fixed monthly allowance yet run short by the end of the month because of small costs like eating out, in-game purchases and commuting. It uses a PyQt5 interface, CSV storage and Matplotlib charts for an ad-free, lightweight tracker that starts fast. Group final project for the Programming III course.",
    sections: [
      {
        heading: "Design Principles",
        body: [
          "Simplicity first: complex features cut, focused on the core of tracking expenses",
          "Light and fast: CSV storage, no database to install, files created automatically on first run",
          "Budget monitoring: a three-level warning (on track / close to the limit / over budget) with the text colour changing",
        ],
      },
      {
        heading: "Features",
        body: [
          "Expense records: add and delete expenses (date, item, category, amount), shown in a table",
          "Budget: set this month's limit and see total spending against it in real time",
          "Charts: a pie chart shows the category breakdown live, and still renders correctly with no data",
          "No freezing: data is read on a background thread (QThread), and the table and chart update together when it's done",
        ],
      },
      {
        heading: "Code structure",
        body: [
          "main.py (about 210 lines): the PyQt5 main window — budget bar on top, input row and table in the middle, pie chart on the side",
          "data_manager.py: ExpenseManager is a singleton (__new__ creates it only once), so the whole program shares one data manager; records live in expenses.csv (date, item, category, amount) and the budget in budget.txt",
          "chart_utils.py: wraps a Matplotlib Figure as a PyQt5 widget (FigureCanvasQTAgg) embedded in the window; the pie chart shows percentages, with the Chinese font set to Microsoft JhengHei to avoid garbled text",
          "Budget warning thresholds: spending over budget → red \"over budget\"; over 80% → orange \"close to the limit\"; otherwise green \"on track\"; with no budget set it shows total spending only",
          "The background QThread hands the data back to the main thread with a signal to update the window, and won't start another read while the previous one is still running",
        ],
      },
    ],
    context: "Group final project for the Programming III course, built with teammates. The screenshot uses sample data.",
    architectureDiagram:
      'flowchart TD\n  UI["PyQt5 main window"] -->|"add / delete records"| DM["data_manager.py"]\n  DM --> DB[("CSV files<br/>expenses.csv / budget.txt")]\n  DB --> DM\n  DM --> CU["chart_utils.py<br/>pie chart"]\n  CU --> UI\n  DM -->|"check monthly budget"| BW["Three-level warning<br/>on track / close / over"]\n  BW --> UI',
  },

  "lukou-pailei": {
    caseStudy: {
      problem:
        "Information about potholes, faded road markings and dangerous intersections is scattered. This project lets road users report hazards on a map, others confirm them, and administrators track progress in an admin panel — from \"pending\" to \"verified\" to \"fixed\".",
      role: "Group project for the Systems Analysis and Design course; I built the v2 rewrite (modular code, two databases, deployment on Render).",
      decisions: [
        { what: "Separate databases for real data and demo data", why: "Middleware switches the database based on the logged-in account; whatever the demo account does never touches real data, and the demo data is rebuilt on every start." },
        { what: "Split the back end into routes / middleware / db", why: "Express only wires them together, and each layer can be changed and tested on its own." },
        { what: "Passwords and sessions done the standard way", why: "Passwords use PBKDF2-SHA256 (100,000 iterations, a random salt per user); sessions use a 192-bit random token in an HttpOnly cookie." },
        { what: "Validate every input", why: "All SQL is parameterised; string lengths, number ranges and uploaded file sizes and types are checked; a composite primary key stops duplicate votes." },
        { what: "No bundler on the front end, and make it a PWA", why: "The vanilla JS single-page app can be added to a phone's home screen, so reporting with a photo doesn't need a separate app." },
      ],
      tradeoffs: [
        "SQLite is a single-file database that suits a project of this size; many simultaneous writers would need a database server",
      ],
      results: [
        "Map reports (GPS location or tap to place, optional photo), community confirmations, comments, 6 achievement badges, and an admin panel (moderation, charts, CSV export)",
        "The demo account can safely be handed to anyone to try",
      ],
    },
    intro:
      "Road users mark and confirm road hazards together: see a pothole, a faded marking or a dangerous intersection, take a photo and report it; others confirm it, and administrators move its status from \"pending\" to \"verified\" to \"fixed\". The front end is a vanilla JS single-page app with no bundler that can be added to a phone's home screen (PWA), deployed on Render.",
    sections: [
      {
        heading: "Features",
        body: [
          "Map home page: a dark Leaflet map with 6 category filters; severity 1–5 maps to marker size, and the most severe ones pulse",
          "Quick reports: GPS locates you automatically, and if the browser denies location you tap the map instead; photos can be attached",
          "Community confirmations: one vote per person per post (a composite primary key blocks duplicates), plus comments",
          "Achievements: the back end awards 6 badges automatically when reports come in — for example \"Night Owl\" for 5 reports between 6 pm and 6 am",
          "Admin panel: moderate status, pin or remove posts, manage users, charts, CSV export",
        ],
      },
      {
        heading: "Backend",
        body: [
          "Two databases: one SQLite file for real data and one for demo data, switched by middleware based on the logged-in account, so the demo account can never pollute real data",
          "Demo data is rebuilt on every start: fictional users plus 20 locations in Kaohsiung (coordinates checked against OpenStreetMap Nominatim)",
          "Passwords use PBKDF2-SHA256 (100,000 iterations, a random salt per user); sessions use a 192-bit random token in an HttpOnly cookie",
          "Every SQL query is parameterised; string lengths, number ranges and uploaded file sizes and types are validated",
          "The code is split into routes / middleware / db, with Express only wiring them together",
        ],
      },
    ],
    context: "Group project for the Systems Analysis and Design course. I built the v2 rewrite (modular code, two databases, deployment on Render). The screenshot shows the demo account's fictional data.",
    architectureDiagram:
      'flowchart TD\n  FE["Vanilla JS single-page app<br/>Leaflet map + PWA"] -->|"fetch /api"| APP["Express app.js"]\n  ADMIN["Admin panel admin.html"] -->|"Basic Auth"| APP\n  APP --> AUTH["middleware<br/>switches database by account"]\n  AUTH --> ROUTES["routes<br/>hazards / posts / users / admin"]\n  ROUTES --> REAL[("data.sqlite<br/>real data")]\n  ROUTES --> DEMO[("data-demo.sqlite<br/>demo data, rebuilt on start")]',
  },

  "aqi-classification": {
    caseStudy: {
      problem:
        "Using six pollutant readings from the Ministry of Environment's open air-quality data (PM2.5, PM10, O3, CO, SO2, NO2), predict the air-quality category at 85 stations across Taiwan and compare how different classifiers perform.",
      decisions: [
        { what: "Stratified 80/20 split with a fixed random seed", why: "Each category has the same share in the training and test sets, and the results are reproducible." },
        { what: "Leave the AQI value itself out of the features", why: "The category is derived from the AQI, so including it would give every model 100% and make the comparison meaningless." },
        { what: "Evaluate five models on the same held-out test set", why: "kNN, SVM, decision tree, random forest and a neural network compared on AUC, accuracy, F1, MCC and confusion matrices." },
        { what: "Also run k-means to see how the data clusters naturally", why: "k from 2 to 8, choosing the number of clusters by silhouette score, compared against the official six categories." },
      ],
      tradeoffs: [
        "The test set has only 17 rows from a single snapshot in time, so 100% accuracy doesn't mean it would be as accurate at another time",
        "The decision tree has an edge because AQI categories are themselves thresholds on pollutant values; with noisier data that wouldn't necessarily hold",
      ],
      results: [
        "The decision tree and random forest got all 17 test rows right; kNN, SVM and the neural network each missed one, always to an adjacent category",
        "k-means scored best at k=3 (silhouette 0.581): the official scale has six categories, but the data naturally separates into only three groups — good / moderate / unhealthy and worse",
      ],
    },
    intro:
      "The data is a real-time snapshot of 85 stations from the Ministry of Environment's Air Quality Index (AQI) open data, predicting the air-quality category from six pollutants: PM2.5, PM10, O3, CO, SO2 and NO2. The whole workflow was built visually in Orange — unsupervised clustering on the left, a comparison of five classifiers on the right.",
    sections: [
      {
        heading: "Method",
        body: [
          "Stratified split: 80% training (68 rows) / 20% test (17 rows), with a fixed random seed for reproducibility",
          "The AQI value is set as a meta attribute, not a feature: the category is derived from the AQI, so including it would give every model 100% and make the comparison meaningless",
          "Five models evaluated on the held-out test set by AUC, accuracy, F1, MCC and confusion matrices",
        ],
      },
      {
        heading: "Results",
        body: [
          "Decision tree and random forest: accuracy 1.000, all 17 correct",
          "kNN, SVM and neural network: accuracy 0.941, one miss each — all classified \"unhealthy\" as the adjacent \"unhealthy for sensitive groups\"",
          "Why the decision tree wins: AQI categories are thresholds on pollutant values, which matches how a decision tree splits; with noisier data that wouldn't necessarily hold (no free lunch)",
          "k-means from k=2 to 8 scored best at k=3 (silhouette 0.581): six official categories, but the data naturally separates into only three groups — good / moderate / unhealthy and worse",
        ],
      },
    ],
    context: "Final report for the Big Data Analytics Practice course. The test set has only 17 rows, so 100% accuracy doesn't mean the model would be as accurate at another time.",
  },

  "sql-analysis": {
    caseStudy: {
      problem:
        "Answer business questions about sales, staff and costs with SQL on a sample company database with 17 tables (employees, departments, customers, products, orders, purchasing, overtime, leave and more).",
      decisions: [
        { what: "Break complex queries into CTEs (WITH)", why: "\"Compute yearly sales first, then pick the people above the threshold in both years\" becomes several steps, each of which can be checked on its own." },
        { what: "When an answer didn't match, verify it with code instead of trusting the reference answer", why: "Parsing the database export and recalculating proves with numbers where the mistake is." },
      ],
      results: [
        "Wrote 30+ analysis queries: yearly and quarterly sales, growth rates, overtime pay, perfect-attendance lists, product margins, the cost of slow-moving stock",
        "Found that a reference answer was missing a JOIN condition (every order line was cross-joined with all 20 products), inflating sales 18–27×; recalculating in Python, the version without the JOIN matched the reference answer exactly",
        "For another question, \"salary bands\", a script also showed that the reference answer's sort order differed from what the question asked",
      ],
    },
    intro:
      "Practice and analysis for the Database course: the database has 17 tables — employees, departments, customers, products, orders, purchasing, overtime, leave and more — and the exercises answer business questions with SQL, such as which sales reps beat the threshold two years running, overtime pay by department, and profit from Taipei customers.",
    sections: [
      {
        heading: "Queries",
        body: [
          "Sales: yearly, quarterly and monthly sales, growth rates, the top 15 customers, the best sales rep in each city",
          "Staff: overtime hours and pay by department, leave statistics, perfect-attendance lists, salary bands",
          "Costs: product margins, the cost of slow-moving stock, supplier purchasing rankings",
          "Syntax: multi-table JOINs, subqueries, CTEs (WITH), conditional sums with CASE WHEN, HAVING filters",
        ],
      },
      {
        heading: "Finding",
        body: [
          "The question: find the sales reps whose sales exceeded the threshold in both 2017 and 2018. The reference answer's threshold was 4 billion, but calculated correctly, even the top rep made only a little over 400 million a year",
          "The cause: the FROM clause listed four tables, but the WHERE clause was missing orderdetail.ProdId = product.ProdID, so every order line was cross-joined with all 20 products",
          "A Python script that parses the database export and recalculates showed the version without the JOIN matching the reference numbers exactly (0.00% difference), proving that was the cause",
          "Another question, \"salary bands\": it asked for sorting by department and name, but the reference answer was actually sorted by employee ID — also verified with a script",
        ],
      },
    ],
    context: "Database course. The data is a sample company database provided by the course; the names in the screenshot are sample data, not real people.",
  },

  "churn-preprocessing": {
    caseStudy: {
      problem:
        "A Kaggle e-commerce customer churn dataset with 50,000 rows and 25 columns and a churn rate of about 29%. The assignment: handle missing values, outliers and categorical encoding — detecting before treating each one — and deliver a clean dataset and a report.",
      role: "Group assignment for the Big Data Business Analytics and Decision Making course.",
      decisions: [
        { what: "Treat missing values by how much is missing, instead of dropna", why: "Dropping would lose 64% of the rows; under 1% drops the row, 1–5% fills the median, and 5% or more fills the median plus a missing-flag column (missing app usage hours might mean the app was never installed)." },
        { what: "Fill with the median rather than the mean", why: "skew() confirmed that most behavioural columns are right-skewed." },
        { what: "Outliers: business sense first, statistics second", why: "Logical errors such as age 5, age 200 or negative purchase counts only set that cell to missing; extreme values beyond 1.5×IQR are capped at the bounds (winsorised) instead of deleted — big spenders are a real and important customer group." },
        { what: "Pick the encoding to fit each category", why: "Signup quarter has an order → ordinal mapping; gender and country have few values → one-hot (drop_first); city has 40 values → frequency encoding, to avoid 40 extra columns." },
      ],
      tradeoffs: [
        "Statistics (median, IQR) were computed on the full dataset; for modelling they should come from the training set only to avoid data leakage (the report says so)",
      ],
      results: [
        "Only 168 of 50,000 rows were dropped; everything else was imputed or winsorised and kept",
        "Every number in the report is actual program output",
      ],
    },
    intro:
      "A Kaggle e-commerce customer churn dataset with 50,000 rows, 25 columns and a churn rate of about 29%. The assignment had three parts — missing values, outliers and categorical encoding — each detected before being treated, ending with a clean dataset and a report.",
    sections: [
      {
        heading: "Missing values",
        body: [
          "14 columns had missing values (0.34% to 12%). Dropping them would lose 64% of the rows, so they were treated by level instead",
          "Under 1%: drop the row; 1–5%: fill the median; 5% or more: fill the median and add a missing-flag column (missing app usage hours might mean the app was never installed)",
          "Median rather than mean: skew() showed most behavioural columns are right-skewed",
        ],
      },
      {
        heading: "Outliers",
        body: [
          "First, business sense catches logical errors: age 5, age 200, negative purchase counts, ratios over 100% — 327 cells in total, each set to missing without dropping the whole row",
          "Then 1.5×IQR catches statistical extremes, capped at the bounds (winsorised) instead of deleted — high-value customers are a real and important group",
          "Rating-style columns (such as the number of payment methods, 1–5) and columns with IQR = 0 aren't capped; bounds on integer columns are rounded first so you never get \"11.5 purchases\"",
        ],
      },
      {
        heading: "Encoding",
        body: [
          "Signup quarter has an order → ordinal mapping 1–4",
          "Gender and country have few values → one-hot (drop_first to avoid the dummy-variable trap)",
          "City has 40 values → frequency encoding, avoiding 40 one-hot columns",
          "The report also states the limitation: statistics were computed on the full dataset, and for modelling they should come from the training set only to avoid data leakage",
        ],
      },
    ],
    context: "Group assignment for the Big Data Business Analytics and Decision Making course. The screenshot shows box plots produced by the code (six columns, before and after).",
  },

  "ma-backtest": {
    caseStudy: {
      problem:
        "Turn a simple moving-average trading strategy into a repeatable backtest, using 2024 daily data for TSMC, Hon Hai (Foxconn) and MediaTek, to see where the strategy enters and exits and how costs add up.",
      decisions: [
        { what: "One BacktestEngine object per stock", why: "Cash, holdings, trade records and P&L all live inside the object, with no shared state." },
        { what: "Backtest several stocks at once with ThreadPoolExecutor", why: "With no shared state, they can run in parallel without locks." },
        { what: "Feed the engine one candle at a time", why: "It simulates only seeing data up to today, so no future prices leak in." },
      ],
      tradeoffs: [
        "It trades one lot at a time and ignores slippage — a backtesting exercise, not investment advice",
        "Revisiting the code in 2026-11 fixed three calculation bugs: no more zero-lot sells recorded when there's no position, sell-side fees and transaction tax are now deducted from the proceeds, and cash is checked before buying",
      ],
      results: [
        "Enters and exits on the MA10 and liquidates below the MA60; every trade includes the 0.1425% broker fee and the 0.3% securities transaction tax",
        "Three stocks backtested in parallel, outputting final cash, holdings, trades and P&L records",
        "Actual 2024 run with NT$1 million: realised P&L was positive for all three stocks, but every win rate was under half (TSMC 9 wins / 11 losses, Hon Hai 4 / 9, MediaTek 1 / 2)",
        "TSMC made 41 trades in the year, costing NT$104,541 in fees and tax — about two-thirds of its realised P&L (NT$156,998)",
      ],
    },
    intro:
      "An assignment for the Investment Decisions and Applications course: a simple moving-average strategy written as a backtest and run on 2024 daily data for TSMC, Hon Hai and MediaTek to see where it enters and exits.",
    sections: [
      {
        heading: "Strategy",
        body: [
          "Buy: yesterday's close below the MA10, today's close above it, and no current position",
          "Sell: yesterday's close above the MA10, today's close below it",
          "Liquidate: sell everything when the close drops below the MA60",
          "Costs: 0.1425% broker fee, plus 0.3% securities transaction tax on sells",
        ],
      },
      {
        heading: "Design",
        body: [
          "A BacktestEngine class wraps one stock's cash, holdings, trade records and P&L inside the object, with no shared state",
          "Because nothing is shared, several stocks can go straight into a ThreadPoolExecutor and run at the same time without locks",
          "Candles are fed into the engine one at a time to simulate only seeing data up to today",
        ],
      },
      {
        heading: "2024 results",
        body: [
          "Setup: NT$1 million, one lot per buy, daily data for 2024-01-01 to 12-31 (yfinance closes not adjusted for dividends); rerun twice in 2026-11 with identical numbers",
          "TSMC (2330): 21 buys and 20 sells, realised P&L +NT$156,998, 9 wins and 11 losses, still holding one lot at year end. Trading costs NT$104,541 (fees 51,519 + tax 53,022)",
          "Hon Hai (2317): 13 round trips, realised P&L +NT$31,706 (+3.2% of capital), 4 wins and 9 losses, trading costs NT$12,694",
          "MediaTek (2454): its 2024 close ranged from NT$879 to 1,500, so one lot cost close to or over a million — 11 buy signals were skipped for lack of cash; 3 actual round trips, realised P&L +NT$145,737, 1 win and 2 losses",
          "What it shows: the MA10 is short, so in sideways markets it keeps trading in and out with mostly small losses, and the money comes from a few big swings — TSMC's two best trades made NT$153,717, 98% of the year's realised P&L; excluding Hon Hai's two best trades, its other 11 lost money",
          "The more often it trades, the more costs eat into the result: TSMC's trading costs were about two-thirds of its realised P&L",
        ],
      },
    ],
    context: "An assignment for the Investment Decisions and Applications course — a backtesting exercise, not investment advice. The screenshot shows TSMC's actual 2024 buy and sell points, drawn with the program's signal logic.",
    architectureDiagram:
      'flowchart TD\n  YF["yfinance<br/>daily data"] --> FMT["Tidy columns"]\n  FMT --> TA["Compute MA10 / MA60"]\n  TA -->|"one candle at a time"| SIG["Signals<br/>buy / sell / liquidate"]\n  SIG --> TRADE["Place order<br/>fee + transaction tax"]\n  TRADE --> PNL["P&L records"]\n  POOL["ThreadPoolExecutor"] -.->|"one engine per stock"| TA',
  },

  "trash-collector": {
    caseStudy: {
      problem:
        "News stories showed rubbish everywhere before and after big outdoor events like concerts — a nuisance for everyone and bad for the environment. The goal was a small self-driving cart that can move through a crowd and gather rubbish from the ground, cutting the time it takes to clean up after an event.",
      role: "Team leader of a three-person group (project course, spring semester 2023).",
      decisions: [
        { what: "Arduino drives the motors through a four-channel relay", why: "The signal wire controls the relay's electromagnet, which connects or breaks the motor circuit; the Arduino only has to output on/off signals." },
        { what: "Turn by stopping one wheel and running the other", why: "No separate steering mechanism — switching the two motors independently is enough to turn." },
        { what: "An ultrasonic sensor on the front", why: "When an obstacle ahead gets too close, it turns automatically instead of driving into it." },
        { what: "Collect rubbish in the space under the chassis", why: "The cart drives toward the rubbish and gathers it underneath, with no arm or other complex mechanism." },
      ],
      tradeoffs: [
        "The budget was tight, so the materials couldn't all be bought at once",
        "Halfway through, a part in the middle of the wheels broke; we borrowed wheels to keep going and finished after replacing the original part",
        "A relay is only on or off, so the motors run at full speed or not at all — no speed control",
      ],
      results: [
        "Built and demonstrated on video: turns automatically at obstacles, drives toward rubbish and gathers it under the chassis",
        "The chassis is small enough to move through a crowd",
        "The later Auto-Following Robot (national Excellence Award) kept the same \"sensor → Arduino → motor\" architecture and switched to a Jetson Nano for vision",
      ],
    },
    intro:
      "A project from the second semester of my second year in the IT program at Kaohsiung Municipal Chung-Cheng Industrial High School. I led a three-person group building a small cart that moves around a venue on its own and gathers rubbish from the ground — inspired by news of rubbish everywhere after big events like concerts.",
    sections: [
      {
        heading: "Hardware",
        body: [
          "Chassis: the body of the machine, with rubbish collected underneath",
          "Arduino: controls the direction of travel and sends current to the relay",
          "Four-channel relay module: lets the Arduino's signal wires switch the motor circuits",
          "Two motors: drive the wheels on each side for moving forward and turning",
          "Ultrasonic sensor: measures the distance to obstacles ahead",
          "Battery box: powers the Arduino so the cart needs no cable",
        ],
      },
      {
        heading: "How it works",
        body: [
          "The battery box powers the Arduino, which controls the two motors through the relay",
          "When the ultrasonic sensor detects an obstacle it tells the Arduino, which stops one wheel and keeps the other turning, so the cart turns away",
          "Otherwise it drives toward the rubbish and gathers it into the space under the chassis",
        ],
        links: [{ href: "/projects/auto-following-robot" as Route, label: "Senior-year project: Auto-Following Robot →" }],
      },
    ],
    context: "IT program, Kaohsiung Municipal Chung-Cheng Industrial High School; project course in the spring semester of 2023, three-person group. Details come from the project report.",
  },

  school: {
    intro:
      "Assignments, exam practice and final reports from my university courses, organised by course. The more complete ones have their own course project pages above (yen exchange rates, expense tracker, air-quality classification, SQL analysis, churn preprocessing, moving-average backtest); this page covers the rest.",
    sections: [
      {
        heading: "Web basics (HTML / CSS / PHP)",
        body: [
          "Weekly exercises: forms, tables, CSS layouts",
          "Final project: a responsive site for a fictional restaurant, the \"Capybara Dining Center\", switching between phone, tablet and desktop column widths with media queries",
          "Exam practice: create, read, update and delete with a front-end fetch and PHP (PDO)",
          "Themed exercise: a bakery shop (PHP + MySQL, 5 tables: members, products, news, orders, order items) — passwords hashed with bcrypt at sign-up, the cart kept in the session, checkout writing the order first and then each order item, and every SQL statement prepared",
        ],
        images: [
          {
            src: "/image/projects/school-capybara.jpg",
            alt: "The Capybara Dining Center site at desktop, tablet and phone widths: three columns, two columns, one column",
            caption: "The final project's layout at 1280 / 768 / 390 px (captured in a real browser on 2026-11-25)",
            width: 1600,
            height: 1000,
          },
        ],
      },
      {
        heading: "Programming II",
        body: [
          "Weekly assignments: basics such as validating the check digit of a Taiwanese ID number",
          "Final exam review: functions, classes and polymorphism (payment methods, a shopping cart), NumPy array operations",
        ],
      },
      {
        heading: "Programming III",
        body: [
          "All six midterm questions were object-oriented: classes and inheritance (restaurant → ice cream shop, user → administrator) plus three design patterns — abstract factory (petrol and electric car factories each building sedans and trucks), decorator and template method",
          "Class exercises: getting started with PyQt5 — creating a window, the event loop, QVBoxLayout, wiring a button's clicked signal to close the window",
          "Group final project: a personal expense tracker (PyQt5 + CSV + Matplotlib)",
        ],
        links: [{ href: "/projects/expense-tracker" as Route, label: "See the expense tracker project →" }],
      },
      {
        heading: "Databases",
        body: [
          "30+ business analysis queries on a 17-table sample company database (yearly and quarterly sales, overtime pay, perfect-attendance lists, product margins…), one .sql file per query named after the question",
          "Also compiled a cheat sheet of SQL functions, a final-exam question bank, mock exams and revision notes",
        ],
        links: [{ href: "/projects/sql-analysis" as Route, label: "See the SQL analysis project →" }],
      },
      {
        heading: "Data analysis",
        body: [
          "Big Data Warehousing midterm: nine coding questions reading CSV, JSON and SQLite with pandas and plotting with matplotlib — for example Taipei's daily highs in January 2017, the sampling intervals of solar measurement data, and a pie chart of sales shares for five popular video games; the main program runs all nine at once with ThreadPoolExecutor",
          "Big Data Warehousing final: a yen exchange rate analysis system (parallel scrapers for six banks + buying advice)",
          "Orange midterm: distributions of monthly call minutes and subscribers for each mobile carrier",
          "Orange final: five classifiers predicting air-quality categories",
          "Investment decisions: TSMC daily returns with ffn and multi-threaded reading of price files; the moving-average strategy later became a full backtest",
        ],
        links: [
          { href: "/projects/yen-rate-analyzer" as Route, label: "Yen exchange rate analyzer →" },
          { href: "/projects/aqi-classification" as Route, label: "Air-quality classification →" },
          { href: "/projects/ma-backtest" as Route, label: "Moving-average crossover backtest →" },
        ],
      },
      {
        heading: "AI & deep learning",
        body: [
          "The final project was FoodLens Advisor: YOLOv8 recognises food in the browser so images never leave the device, and only text labels go to Gemini for nutrition analysis",
        ],
        links: [{ href: "/projects/foodlens-advisor" as Route, label: "See the FoodLens Advisor project →" }],
      },
    ],
    context: "Private repository; student IDs, names and other personal details in the reports are not published.",
  },

  "vocational-records": {
    intro:
      "Three years of lab reports from the IT program at Kaohsiung Municipal Chung-Cheng Industrial High School, taken from the learning portfolio I submitted when applying to university. From block-based programming (App Inventor) and text-based programming (VB.NET, C on Arduino) in the first year to digital logic, electronics and IoT in the second; the class projects have their own pages (the rubbish-collecting cart and the auto-following robot), and outside class there was the FRC robotics team.",
    sections: [
      {
        heading: "Programming",
        body: [
          "Information technology (App Inventor): phone apps built by dragging blocks — a fortune teller and a calculator",
          "Advanced programming lab (VB.NET): when classes moved online during the pandemic and in-person exams weren't possible, I built an online quiz program — the teacher updates questions in a text file and students answer them in the program",
        ],
      },
      {
        heading: "Hardware & control",
        body: [
          "Robotics lab (Arduino): a temperature controller that starts a fan above 26 °C and spins it faster as it gets hotter, driving the motor with PWM",
          "Electronics lab: a light-controlled LED circuit with a CMOS chip (CD4007) and a photoresistor",
          "Computer networking lab: the interface card circuit board from the Level B computer hardware certification — soldered, then controlled from a VB program that drives its LEDs",
        ],
      },
      {
        heading: "Digital logic",
        body: [
          "Programmable logic lab: on a CPLD in Verilog, from a half adder and full adder up to a 4-bit adder, then a BCD adder and a seven-segment display, with DIP switches as input",
        ],
      },
      {
        heading: "IoT",
        body: [
          "Microcontroller lab (ESP32): when a room's temperature or humidity goes out of range, it pushes an alert to a phone with LINE Notify over Wi-Fi, and uploads the readings to ThingSpeak for charts",
        ],
      },
      {
        heading: "Projects & activities",
        body: [
          "Second-year project: an automatic rubbish-collecting cart (team leader)",
          "Third-year project: the auto-following robot \"Little Follower\" — first place in the school project competition and an Excellence Award in the national Power Mechanical category",
          "FRC robotics team (Team 7527): alliance winner and Autonomous Award at a 2022 regional in New Taipei, and competed at the world championship in Houston",
          "Certification: Computer Hardware Repair, Level C",
        ],
        links: [
          { href: "/projects/trash-collector" as Route, label: "Rubbish-collecting cart →" },
          { href: "/projects/auto-following-robot" as Route, label: "Auto-following robot →" },
        ],
      },
    ],
    context: "Compiled from my university application portfolio (lab reports, project reports, certificates). Student IDs and the names of classmates and teachers in the reports are not published.",
  },
};
