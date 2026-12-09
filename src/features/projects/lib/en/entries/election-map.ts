// 作品「election-map」的英文版（2026-12-09 從 en/projects.ts 拆出來；順序在 ../projects.ts）
import type { Route } from "next";
import type { ProjectDetail } from "../../projects.ts";

export default {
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
          "The Python copy is the full config; the export strips the fields only Python uses (update groups, cycle table), the sync script copies the site's version in, and its SHA-1 goes into meta.json. The two hexagons are site-side tests: if the list of names in the config differs from what the code implements, or the hash doesn't match, the test fails. Code: config/datasets.json and src/export_json.py in election-analysis, src/features/election-map/ on this site.",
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
          "The user's raw choices are kept as they are and written into the URL; the screen uses state derived on every render, so switching to a dataset without that year falls back to the latest election, and switching back restores the year you chose. A dataset downloads the first time it's needed and stays in memory; failed loads aren't kept, so clicking again retries. Code: src/features/election-map/lib/view.ts and loader.ts, src/features/election-map/components/.",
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
} satisfies ProjectDetail;
