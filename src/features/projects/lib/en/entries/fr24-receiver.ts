// 作品「fr24-receiver」的英文版（2026-12-09 從 en/projects.ts 拆出來；順序在 ../projects.ts）
import type { ProjectDetail } from "../../projects.ts";

export default {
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
          "OBS opens an ordinary web page that asks the server for samples every 2 seconds, interpolates between two samples and dead-reckons from speed and heading when data is late, so the frames are continuous. The dashed lines are the page's own safety nets: if a deploy changes the version, or no data arrives for 40 seconds in a row, it reloads itself (OBS's browser source never refreshes on its own). Code: src/app/(zh)/radar/live, src/features/radar/components/RadarLiveScreen.tsx, scripts/lib/radar-live.js.",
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
} satisfies ProjectDetail;
