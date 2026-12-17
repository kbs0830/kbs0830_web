// 作品「signalforge」的英文版（2026-12-17 新增；中文版在 ../../entries/signalforge.ts，段落數、案例條數要一樣）
import type { Route } from "next";
import type { ProjectDetail } from "../../projects.ts";

export default {
  caseStudy: {
    problem:
      "The course asked for a system with sensing, transport and application layers, centred on IoT network-layer technology. We chose traffic signals: queues at an intersection change every second, but fixed timing ignores them, so letting an edge controller set the green times from the queues is an easy story to explain. The result also had to be something a teacher, or anyone, could open on a phone, not just a report.",
    role: "Group final project for the IoT Systems Design and Practice course, built together with teammates.",
    decisions: [
      {
        what: "Rust for sensing, compute and front end, with one shared set of types",
        why: "The simulator on the Pi, the controller on the desktop and the WASM front end in the browser share one language, so the simulation core and the message types are written once and the three sides never read different formats.",
      },
      {
        what: "CoAP over DTLS 1.3 with CBOR from the Pi to the desktop, with no downgrade path",
        why: "The course centres on the network layer, so the device link uses CoAP, the standard IoT protocol, encrypted with DTLS 1.3; with no key the controller simply refuses to start and leaves no plaintext fallback. A typical queue report is 188 bytes in CBOR against 981 bytes for the same message in JSON (measured in a local test, not on the Pi).",
      },
      {
        what: "One-way SSE to the browser instead of WebSocket or MQTT",
        why: "Signal state only flows from server to browser, so SSE is enough and reconnects on its own; outward traffic goes through a Cloudflare Tunnel, and the edge provides HTTP/3.",
      },
      {
        what: "Switch the unit of release from \"approach\" to \"movement (from → to)\", and add a protected left-turn phase and right-turn arrows",
        why: "Phasing by approach hides the conflict between left turns and through traffic. With movements, today's layout has 3 phases and the redesigned one has 4, and a phase with no demand (say, no left-turners) is skipped entirely. The wire format moved to PROTO_VER 3 because of this.",
      },
      {
        what: "Fixed seeds, chosen in advance, and multi-seed reruns",
        why: "Issue log #5: with a single seed, the wait on one feeder lane fell from 81.85 s to 32.85 s, which looked like a big win but was an outlier. After that every experiment used 5 consecutive seeds fixed beforehand (20261222–20261226), and only multi-seed results are reported.",
      },
    ],
    tradeoffs: [
      "The redesigned layout (signs and markings) had a longer overall average wait than today's layout in 20 of 20 runs: at peak, fixed timing went 36.4 → 45.8 s and adaptive 28.7 → 34.2 s (PLAN §9.12). One more phase and a fixed cycle going from 87 s to 121 s is the suspected reason, but no experiment isolated it",
      "Adaptive timing did not reduce today's weaving conflicts (71.0 against 70.6 for fixed at peak, 32.8 against 31.0 off-peak); the conflicts only drop to zero with the redesigned layout",
      "The phase order and the 15-second left-turn green are model assumptions, and the right-turn arrow is this project's own design, not how the real intersection works today; the model is not calibrated against measured traffic, so the numbers compare timing methods and are not a forecast for the real site",
      "In the intersection lab, simple_cross still differs a lot from SUMO (60.6 s of delay against 37.2 s); the cause is not found, and no parameter was tuned just to close the gap",
      "Not yet done: testing over a mobile network and a real pull-the-network-cable disconnect test (the \"not yet\" lists in the README and PLAN §11)",
    ],
    results: [
      "20 comparison runs: adaptive timing had the shorter average wait in 20 of 20 runs, by 17–45% in each; ambulances passed in 2.2–3.0 s on average under adaptive timing against 32.0 s (today's layout) and 47.0 s (redesigned) under fixed timing, which gives ambulances no priority and acts as the control",
      "The redesigned layout brought weaving conflicts to zero in 10 of 10 runs and clearly cut waits for off-ramp right turns (for example the west off-ramp right turn at peak, fixed timing: 54.5 → 20.5 s); that figure bundles three changes — right-turn arrows, a split phase, and a right-turn merge gap of 3 s → 2 s — and they were not isolated one by one",
      "After one hour, queues under fixed timing keep growing in the peak, today's-layout case (end-of-run queue 60.2 → 107.8 vehicles) while adaptive timing stays steady; after 10 minutes of 200% traffic, adaptive timing returned to normal in 10 of 10 runs and fixed timing in 4 of 10",
      "On the real Raspberry Pi: with the service stopped, the controller declared the sensor offline after 5.8 s, and after a restart it was back online within 1.8 s with automatic reconnection; a packet capture confirmed only DTLS 1.3 on the wire (PLAN §1)",
      "Live since 2026-12-15 at traffic.kbs0830.com: anyone can open it on a phone, watch the intersection animate, and call an ambulance or switch scenarios; code and documents were frozen on 2026-12-17, with the presentation on 12-22",
    ],
  },
  intro:
    "A smart signal system for the Zhongzheng Road interchange in Kaohsiung (two intersections and the link road between them), with the sensing layer, the compute layer and the front end all written in Rust. A Raspberry Pi simulates the traffic and reports the queue on every lane, a desktop controller sets the green times from the queue lengths while handling ambulance priority and pedestrian phases, and the result is pushed live to a web dashboard. The same simulation core also runs fixed-vs-adaptive timing experiments with a fixed random seed, so results are reproducible. It is a group final project for the IoT Systems Design and Practice course, and this page says what was done, what was not, and which experiment results went against us.",
  architectureCaption:
    "Mapped to the course's three layers: the Raspberry Pi is the sensing layer; the network layer is CoAP over DTLS 1.3 from the Pi to the desktop, HTTP and SSE from the desktop to the browser, and the Cloudflare Tunnel outward (QUIC, with HTTP/3 at the edge); the application layer is the signal state machine, the timing algorithm, the experiments and the dashboard. Solid lines show the direction of data.",
  sections: [
    {
      heading: "Architecture and protocols",
      body: [
        "Sensing: a Rust traffic simulator on the Raspberry Pi (cross-compiled to a static aarch64 musl binary) simulates the queues and movements on every lane of both intersections, pedestrian buttons and ambulance events, and reports its health",
        "Compute: an Axum + Tokio controller on the desktop receives CoAP and runs the signal state machine, adaptive timing and the batch experiment engine; data goes to SQLite (WAL), experiment analysis uses DuckDB, and results export to Parquet and CSV; the HTTP API and SSE push live in the same process",
        "Presentation: a WASM dashboard written in Leptos (Canvas 2D and requestAnimationFrame, no JS chart library) with the intersection animation, countdowns, queue trends and control buttons; all viewers share one intersection, and actions have a cooldown",
        "The downlink rides in the same CoAP reply: the set of movements currently released, the target scenario, reset commands and the speed (1×, 2×, 4×, 8×; the Pi and the controller really step every 1000/k ms, it is not just a faster animation)",
        "Outward traffic goes through a dedicated Cloudflare Tunnel; starting at boot relies on two scheduled tasks on the desktop. Versions follow Cargo.lock, and the check notes are in the project's TECH-VERSIONS.md",
      ],
    },
    {
      heading: "Signal logic",
      body: [
        "The signal state machine uses enum and match, so the compiler checks every case; the unit of release is a movement, and movements in the same phase never conflict",
        "Adaptive timing: green time is computed from the queue on the critical lanes; a phase with no demand is skipped, a jam on the opposing side triggers an early switch, and an emptied approach ends its green early",
        "Ambulance priority: after a safe transition of 3 s yellow and 1 s all-red, the ambulance's direction gets green, and the interrupted directions are compensated afterwards",
        "The phase table is a model assumption: 3 phases today and 4 redesigned, with fixed cycles of 87 s and 121 s; the phase order and the 15-second left-turn green are our assumptions, and the right-turn arrow is the project's design, not how the real intersection works today",
      ],
    },
    {
      heading: "Experiments: results and limits",
      part: "result",
      body: [
        "Design: 2 scenarios (asymmetric peak, balanced off-peak) × 2 layouts (today's, redesigned) × 5 seeds fixed beforehand, 20 runs of 600 s each, an ambulance every 120 s, and no parameters tuned; raw results are stored under docs/experiments in the project, and the summary numbers are computed by a script",
        "In our favour: adaptive timing had the shorter average wait in 20 of 20 runs (peak today −21%, peak redesigned −25%, off-peak today −38%, off-peak redesigned −36%, using 5-seed averages); the redesign brought weaving conflicts to zero in 10 of 10 runs; after an overload adaptive timing recovered in 10 of 10 runs and fixed timing in 4 of 10",
        "Against us: the redesigned layout's overall average wait was longer than today's in 20 of 20 runs, with higher p90, maximum wait and un-cleared vehicles too, and more link-road saturation at peak; adaptive timing did not reduce today's weaving conflicts; and left-turners' own wait under adaptive timing was longer than under fixed timing in 6 of 8 cells (probably because the left phase is skipped entirely when there is no demand; no parameter was tuned to shrink it)",
        "No advantage on single routes: the west off-ramp through route, redesigned, at peak, is about the same under adaptive and fixed timing (39.1 against 39.1 s); and the eastbound main road at peak, today's layout, is slower under adaptive timing (32.7 against 28.1 s)",
        "Only 5 seeds, and no standard deviation was computed per cell, only the minimum to maximum; the model is not calibrated against measured traffic, so this is a relative comparison of timing methods and layouts, not the effect on the real site",
      ],
    },
    {
      heading: "Intersection lab and SUMO check",
      body: [
        "The intersection lab (#/lab in the dashboard): template intersections, motorcycles and bicycles, and designs from different countries, all on the same simulation core",
        "Nine lab intersections were rebuilt in Eclipse SUMO 1.29.0 with the same geometry, lanes, turns, signal phases and traffic, to compare delay, throughput and maximum queue; the rule was to write it down when the two differ a lot and not to tune parameters to get closer, and SUMO is not ground truth, only another independently written model",
        "Result: the model and SUMO are close at signalised intersections; after fixing a wrong give-way rule at roundabout entries, delay went from 31.8 s to 12.7 s (SUMO 15.3 s); but simple_cross is 60.6 s against SUMO's 37.2 s, the gap did not improve, and it is still unresolved",
      ],
    },
    {
      heading: "Problems along the way",
      body: [
        "Adaptive timing jammed after 6.5 hours of continuous running (issue #26): when all three phases were crowded, each got only the minimum green, so the discharge per cycle equalled the arrivals and the queue never drained. The 600-second experiments start from an empty intersection and never reach that bad state, so one-hour and overload-recovery tests were added",
        "When the desktop was fully loaded by a build, the controller's CoAP replies on the same machine timed out and the Pi kept reconnecting (#39): 1,583 failed reports and 47 re-handshakes were logged during the build, and almost none after it; since then builds run at low priority, and nothing is built on the demo machine on presentation day",
        "Documents and process: the public health endpoint must not show the certificate fingerprint (#13) and POSTs in the admin area need cross-site request forgery protection (#9); secrets (the DTLS keys, the admin token, the Tunnel credentials) stay out of the repo and are set through environment variables or the Cloudflare dashboard",
      ],
      links: [{ href: "https://github.com/kbs0830/SignalForge" as Route, label: "The full issue log and raw experiment results are on GitHub →" }],
    },
    {
      heading: "Not done yet",
      body: [
        "The demo video and the final slides (teammates are making them), and sending both out before 12-21",
        "Testing over a mobile network, a real pull-the-network-cable disconnect test, OpenTelemetry traces on the real Pi, and an OTLP backend receiving them for real",
        "The gap between simple_cross and SUMO",
      ],
    },
  ],
  context: "Group final project for the IoT Systems Design and Practice course, built with teammates; the screenshot is from the live demo, and the numbers come from the project's README, docs/PLAN.md §9.12 and docs/lab/sumo-validation.md.",
  architectureDiagram:
    'flowchart TD\n  PI["Raspberry Pi<br/>traffic simulator"] -->|"CoAP · DTLS 1.3<br/>CBOR queue reports"| CT["Desktop controller<br/>Axum · Tokio"]\n  CT -->|"same reply:<br/>released movements, speed"| PI\n  CT --> SM["Signal state machine<br/>adaptive timing"]\n  CT --> DB[("SQLite · DuckDB<br/>Parquet · CSV")]\n  CT --> EX["Experiment engine<br/>fixed seeds"]\n  CT -->|"HTTP API · SSE"| TU["Cloudflare Tunnel<br/>QUIC · HTTP/3"]\n  TU --> WEB["WASM dashboard<br/>traffic.kbs0830.com"]\n  WEB -->|"control buttons<br/>with cooldown"| CT',
} satisfies ProjectDetail;
