// 作品「ticketing-system」的英文版（2026-12-09 從 en/projects.ts 拆出來；順序在 ../projects.ts）
import type { ProjectDetail } from "../../projects.ts";

export default {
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
} satisfies ProjectDetail;
