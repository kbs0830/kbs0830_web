// 作品「lukou-pailei」的英文版（2026-12-09 從 en/projects.ts 拆出來；順序在 ../projects.ts）
import type { ProjectDetail } from "../../projects.ts";

export default {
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
} satisfies ProjectDetail;
