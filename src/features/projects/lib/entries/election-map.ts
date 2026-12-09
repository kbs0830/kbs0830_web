// 作品「election-map」（2026-12-09 從 projects.ts 拆出來，一個作品一個檔；順序、篩選在 ../projects.ts）
import type { Route } from "next";
import type { Project } from "../projects.ts";

export default {
  slug: "election-map",
  icon: "🗳️",
  title: "Taiwan Election Map",
  titleJa: "台湾選挙マップ",
  titleZh: "台灣選舉地圖",
  description:
    "An interactive map of Taiwan's elections — mayors and magistrates, presidents, legislators, councilors, village chiefs and national referendums — down to 368 townships. Built with Python from the Central Election Commission's open data; every dataset is cross-checked against an independent total before it is drawn.",
  descriptionZh:
    "縣市長、總統、立委、議員、村里長與全國性公投的互動地圖，細到 368 個鄉鎮市區。資料來自中央選舉委員會的開放資料，用 Python 整理；每個資料集畫圖前都先和另一個層級或官方數字對過。只呈現資料，不評論。",
  tags: ["Python", "Data Viz", "SVG", "Open Data"],
  highlight: "622 county-level tallies cross-checked against township sums — every one matched",
  highlightZh: "歷屆縣市長 622 筆得票，縣市層級與鄉鎮加總完全相符",
  status: "完成",
  relatedPosts: ["election-map-open-data-pitfalls", "election-map-config-driven", "election-map-static-to-react", "election-map-population-structure", "election-map-modular-2028"],
  // 2026-11-29：封面是選舉地圖桌機截圖（2026 縣市長、台北市的歷屆時間軸），scripts/frame-project-covers.py 產生
  image: "/image/projects/cover/election-map.webp",
  imageAlt: "台灣選舉地圖的畫面：2026 縣市長的政黨版圖，右側是台北市的得票與歷屆時間軸",
  isPersonal: true,
  live: { href: "/tools/election-map", label: "開啟地圖 · Open the map" },
  detail: {
    // 2026-12-09 擴寫成完整案例（照 kbs0830-web 的格式：多張圖、每張對應真的程式）。
    // 數字出處：部落格 election-map-*（5 篇，都是實測）、public/election/meta.json、election-analysis 的 src/validate.py／update.py／export_json.py、
    // scripts/sync-election.js、scripts/build-election-pop.py、src/features/election-map/、e2e/election-map.spec.ts、perf 交接紀錄（2026-12-08 正式站 LCP）。改之前先確認還是真的
    caseStudy: {
      problem:
        "選舉結果的網頁一次只看一場、一個縣市。想知道一個縣市歷屆換了幾次黨、連續執政多久，或同一個鄉鎮在不同選舉怎麼投，得自己整理。我想做成一張可以點的地圖，而且資料一定要對。做完之後問題變成第二個：2028 年總統、立委一公布，怎麼最快、最不會出錯地更新？",
      role: "個人興趣專案：資料抓取、清理、驗證、地圖與介面（含手機版）都自己做。",
      decisions: [
        {
          what: "讀網頁背後的靜態 JSON，不爬 HTML",
          why: "中選會選舉資料庫的畫面是單頁應用程式，背後是路徑規則固定的 JSON：縣市層級一個檔、鄉鎮層級每縣市一個檔。比解析表格穩定，也容易驗證。2026 還沒進資料庫，改讀計票網站的 368 個鄉鎮頁與 7,781 個村里頁。",
        },
        {
          what: "每個資料集先和另一個數字對過，再畫圖",
          why: "縣市長歷屆 622 筆得票，縣市層級要等於鄉鎮加總；2024 總統三組得票、2008 與 2024 的政黨票比例、2022 議員 910 席、當時 22 案公投的縣市加總都對過官方數字。對不起來就停下來查，才抓到 2008 年政黨票被重複計算、2004 年雲林與台東鄉鎮資料缺漏。",
        },
        {
          what: "驗證寫成每一屆都跑的腳本，不寫死年份",
          why: "原本的檢查是各個清理腳本最後的 print，而且只對兩個寫死的日期。validate.py 對每個資料集、每一屆跑同一套：縣市有效票等於鄉鎮加總、前三名得票率不超過 100%、地圖找得到每個鄉鎮、最新一屆有 22 個縣市。第一次跑就抓到中選會多了一個公投案，以及議員資料裡新北市底下混進 11 個舊高雄市的區。",
        },
        {
          what: "資料集、政黨色、輪次集中成一份設定檔，Python 與網站讀同一份",
          why: "網站裡原本有三十幾處依資料集代號分支（圖例、提示、列表、明細面板），Python 也有三處各自寫死。改成 config/datasets.json 之後，新增同類型的資料集只改設定檔；匯出時把網站那份的 SHA-1 寫進 meta.json，網站測試比對自己那份，沒同步或被手改就失敗。",
        },
        {
          what: "地圖自己畫成 SVG，邊界自己簡化",
          why: "g0v 的鄉鎮界原始檔 20 MB，用 Douglas-Peucker 簡化後只剩 469 KB（壓縮後約 100 KB）；離島放在左側小圖，點縣市會放大到鄉鎮。不依賴外部地圖服務，也不用裝地圖套件。",
        },
        {
          what: "資料切到才載入，第一張圖在 build 時就畫好",
          why: "資料是 11 個 JSON，首屏只要縣市界（42 KB）和縣市長（約 280 KB，未壓縮），其他資料集、鄉鎮界、人口都等切過去才下載。2026-12-04 在低階手機（Galaxy A21s）量到 LCP 2,744 ms，原因是要等 JSON 到了才畫得出第一張圖；改成 build 時用同一份資料、同一套算法先算好預設的地圖與結論句，HTML 一到就看得到，頁面仍是完全靜態。",
        },
        {
          what: "把「口徑」寫在頁面上",
          why: "換黨是看當選人登記的政黨欄、無黨籍不算一個政黨、縣市合併前的縣市長與議員不比較、2026 是計票網站的快照——數字相同，口徑不同，結論會不一樣。",
        },
      ],
      tradeoffs: [
        "2026 是開票後的快照，不是中選會最終公告；雲林縣長只差 173 票、花蓮縣長只差 357 票，之後可能有重新計票",
        "鄉鎮界是 2010 年版且已簡化，之後的行政區微調沒反映；離島的位置與大小是示意",
        "地圖原本是獨立的靜態前端 App，2026-11-30 改寫成站內 React 元件（深色模式、鍵盤操作、手機抽屜），代價是首頁以外多了一包約 60 KB 的元件程式碼，只在這一頁載入",
        "設定檔只管得到「同類型」的資料集：全新的類型（既不是政黨、也不是同意／不同意）還是要寫畫法；抓取與清理因為來源各不相同，仍是每個資料集一支腳本。2028 還沒有真實資料，「新增一屆不用改程式」目前只用假資料測過",
      ],
      results: [
        "6 種選舉、縣市與 368 個鄉鎮市區都能點；每個縣市與鄉鎮有歷屆時間軸（連續執政幾屆、換黨幾次）",
        "涵蓋縣市長 8 輪、總統 8 屆、立委 9 屆、議員 8 輪、村里長 5 輪、全國性公投 23 案，從 1995 到 2026",
        "找到並修掉 7 個資料與介面的坑：舊縣市代碼造成政黨票重複計算（11.7M 票變 9.78M）、2004 年缺資料、地圖物件把兩個地方併在一起、新北蓋住台北、點縣市後被對焦外框畫成的大圓蓋住；驗證腳本第一次跑又抓到漏了一案公投、新北市混進舊高雄市的區",
        "設定檔重構前先存下輸出，重構後 9 個網站 JSON 與 6 個舊靜態站檔案逐項比對完全相同；比對時還抓到「只有無黨籍的單位」領先值算錯",
        "單元測試 72 項（狀態推導、連續執政、人口統計、鍵盤導覽）、E2E 17 項（含新北蓋住台北、大圓蓋住地圖兩個回歸測試，以及手機 320px 第一屏）",
        "正式站桌機 LCP 中位數 1.5～1.8 秒（2026-12-08，Chrome、CPU 降速 4 倍、冷啟動，兩種螢幕尺寸各 3 次）",
      ],
    },
    intro:
      "把縣市長、總統、立委、議員、村里長和全國性公投做成同一張可以點的台灣地圖：先看縣市的政黨版圖或投票率，再點進鄉鎮市區，每個地方還有歷屆時間軸。資料全部來自中央選舉委員會的開放資料。下面 4 張圖依序是整體架構、資料怎麼更新與驗證、同一份設定檔怎麼讓 Python 和網站兩邊對齊，以及點一下地圖之後發生什麼。",
    architectureCaption:
      "上面是四個資料來源。選舉資料經過非公開的 Python 專案抓取、清理、驗證，通過才匯出；人口資料由本站的另一支腳本直接整理。虛線是設定檔：同一份 datasets.json 兩邊都讀。網站上的地圖不連任何外部服務，資料都是自己的靜態檔。",
    sections: [
      {
        heading: "資料與驗證",
        headingEn: "Data & checks",
        diagram: {
          title: "資料更新：一個指令，最後一定驗證",
          caption:
            "由上往下讀：先問中選會有沒有新的屆次，有才依組別重跑。驗證的三個檢查任何一個沒過，就不會匯出、網站也不會換資料；同步腳本只接受合法的 JSON，每個資料集至少要有一屆，壞了整批不動。對應的程式：election-analysis 的 src/update.py、src/validate.py，本站的 scripts/sync-election.js。",
          chart: `flowchart TD
  C["update.py --check"] --> N{{"中選會有新的<br/>屆次或案件？"}}
  N -->|"沒有"| E["不用更新"]
  N -->|"有"| G["依組別重跑<br/>總統·立委·公投"]
  G --> P["抓取 → 清理<br/>→ 匯出 JSON"]
  P --> V{{"validate.py<br/>每一屆都驗"}}
  V --> V1["縣市有效票<br/>＝鄉鎮加總"]
  V --> V2["地圖找得到<br/>每個鄉鎮"]
  V --> V3["最新一屆<br/>22 個縣市"]
  V1 --> R{{"0 個錯誤？"}}
  V2 --> R
  V3 --> R
  R -->|"否"| FIX["查原因、修清理<br/>不硬畫"]
  FIX --> P
  R -->|"是"| SY["sync-election.js<br/>合法才換"]
  SY --> CT["網站契約測試<br/>輪次·縣市數"]`,
        },
        body: [
          "來源：中選會選舉資料庫（1994–2022，開放資料集授權為政府資料開放授權條款第 1 版）與 115 年選舉計票資訊查詢網站（2026）。頁面最下面放了指定格式的顯名聲明，並寫明非官方、結果以中選會公告為準",
          "涵蓋：縣市長（1997/98–2026）、總統（1996–2024）、立委（區域 1995–2024、不分區政黨票 2008–2024）、議員（1998–2026）、村里長（2010 五都、2014–2026）、公投（2004–2026 共 23 案）",
          "驗證：縣市層級與鄉鎮加總互相對、關鍵數字對官方；差異大的（2004 年雲林、台東）不硬畫，頁面標明只有縣市層級",
          "一鍵更新：update.py --check 拿中選會的清單比對投票日，列出還沒有的屆次；更新依資料類型分組，縣市長那組四年才動一次，要另外加 --local 才跑。第一次跑 --check 就列出 2026-11-28 多了一案公投，重跑公投那組，23 案全部通過驗證",
          "議員資料的坑：同一個縣市代碼在不同年代代表不同縣市（02_000 在 2006 年以前是舊高雄市、2010 年起是新北市），反查名稱時取了排序第一個，舊高雄市的議員被標成新北市。縣市加總與鄉鎮加總都對得上、席次總數也沒變，是「地圖找得到每個鄉鎮」這條檢查抓到的",
          "2026 有 11 個村里尚未決定（9 個同票待抽籤、2 個投開票所還沒送完），不計入統計並註明",
        ],
        links: [
          { href: "/blog/election-map-open-data-pitfalls" as Route, label: "中選會開放資料，我踩到的五個坑 →" },
          { href: "/blog/election-map-modular-2028" as Route, label: "為 2028 做準備：驗證腳本第一天就抓到兩個問題 →" },
        ],
      },
      {
        heading: "一份設定，兩邊讀",
        headingEn: "One config, two readers",
        diagram: {
          title: "一份設定檔，Python 與網站兩邊讀",
          caption:
            "Python 那份是完整的設定；匯出時去掉 Python 才用的欄位（更新組別、輪次表），網站那份由同步腳本複製進來，並把它的 SHA-1 寫進 meta.json。兩個六角形是網站端的測試：設定裡的名字清單跟程式實作不一樣、或 hash 對不上，測試就失敗。對應的程式：election-analysis 的 config/datasets.json、src/export_json.py，本站的 src/features/election-map/。",
          chart: `flowchart TD
  CFG["config/datasets.json<br/>Python 那份"] --> PY["update·validate<br/>build_site"]
  CFG --> EX["export_json.py<br/>去掉 Python 專用欄位"]
  EX --> WCFG["網站的<br/>datasets.json"]
  EX -->|"SHA-1"| META["meta.json"]
  WCFG --> PA["parties<br/>政黨色·簡稱"]
  WCFG --> DS["datasets<br/>類型·指標·畫面文字"]
  WCFG --> VO["vocab<br/>允許的名字"]
  PA --> SITE["網站<br/>地圖·面板·列表"]
  DS --> SITE
  VO --> T1{{"名字清單<br/>跟程式一樣？"}}
  SITE --> T1
  META --> T2{{"hash 跟網站<br/>那份一樣？"}}
  WCFG --> T2
  T1 -->|"否"| FAIL["測試失敗"]
  T2 -->|"否"| FAIL`,
        },
        body: [
          "改之前：網站裡有三十幾處依資料集代號分支的判斷（圖例說明、提示文字、列表表頭、明細面板要顯示哪些區塊），Python 也有三處各自寫死政黨顏色、更新組別、縣市長輪次",
          "現在 config/datasets.json 是唯一來源：政黨色與簡稱、每個資料集的類型、輪次規則、指標、畫面文字與面板欄位，以及更新組別與輪次。網站不去讀 Python 專案，由同步腳本把同一份複製進來",
          "設定檔表達不了「一筆記錄的第 6 欄是席次」這種形狀，所以取值方式、明細區塊仍是程式，設定用名字引用；名字清單（vocab）跟程式實作的不一致，測試就失敗",
          "怎麼確定沒改壞：重構前先存下輸出，重構後 9 個網站 JSON 與 6 個舊靜態站檔案逐項比對完全相同；網站端另外對每個資料集的每個指標畫一次地圖，確認每個提示文字沒有 undefined、NaN 或沒被換掉的大括號",
          "也用「假的 2028」測過：在真實的總統資料後面接一屆假資料，確認「上一屆」是資料裡的前一輪而不是寫死的年份、每個縣市都有顏色；頁面上的年份範圍與註記也改從 meta.json、notes.json 讀，官方資料到了刪掉一條註記就好",
        ],
        links: [{ href: "/blog/election-map-config-driven" as Route, label: "把「有哪些選舉、怎麼畫」搬進一份設定檔 →" }],
      },
      {
        heading: "地圖與介面",
        headingEn: "Map & UI",
        diagram: {
          title: "點一下地圖之後",
          caption:
            "使用者的選擇原樣保存、也寫進網址；畫面用的是每次渲染時推導出來的狀態，所以切到沒有那一年的資料集會退回最新一屆，切回來原本選的年份還在。資料集第一次用到才下載，載過留在記憶體，失敗的不留、再點一次會重試。對應的程式：src/features/election-map/lib/view.ts、loader.ts，src/features/election-map/components/。",
          chart: `flowchart TD
  U["點縣市、切資料集<br/>或改年份"] --> RAW["原始選擇<br/>寫進網址"]
  RAW --> DER["每次渲染時推導<br/>不合法就退回最新"]
  DER --> NEED{{"這個資料集<br/>載過了嗎？"}}
  NEED -->|"還沒"| L["fetch JSON<br/>載過留在記憶體"]
  L -->|"失敗"| RETRY["顯示錯誤<br/>再點一次重試"]
  L -->|"成功"| BM
  NEED -->|"載過"| BM["buildMap<br/>顏色·提示·圖例"]
  BM --> SVG["SVG path<br/>領先越多越深"]
  BM --> HL["一句結論<br/>各黨拿下幾個縣市"]
  BM --> PNL["明細面板<br/>歷屆時間軸"]`,
        },
        body: [
          "全部是原生 SVG：縣市界與每個縣市的鄉鎮界各自簡化成 path；多邊形的「洞」要一起存並用 fill-rule: evenodd，不然被選中的新北市疊到最上層時會把裡面的台北市蓋住",
          "顏色：政黨版圖（顏色越深，領先越多）、投票率、公投的同意率、老年人口占比；可以標出和上一屆不同黨的地方。填色用 color-mix 混網站的底色，深色模式不用另一套顏色",
          "歷屆時間軸：每個縣市與鄉鎮顯示連續執政幾屆、換黨幾次、每一屆的當選人與領先幅度",
          "無障礙：地圖元素可用鍵盤操作、有朗讀用的名稱；被點到的元素不用瀏覽器預設的對焦外框（它在 SVG 上會被畫成一個蓋住整張地圖的大圓），改成只在鍵盤操作時才顯示自己的描邊",
          "狀態用推導、不在 effect 裡補：切資料集時不合法的年份、指標在渲染時就換掉，不會多渲染一次、也不會閃一下錯的畫面。選取狀態寫進網址，分享出去打開就是同一張圖",
        ],
        links: [{ href: "/tools/election-map", label: "台灣選舉地圖 · 說明與資料出處" }, { href: "/tools/open-data", label: "台灣開放資料：地圖與統計總覽" }, { href: "/tools/water-hardness", label: "自來水硬度地圖" }, { href: "/tools/kaohsiung-accidents", label: "高雄交通事故熱點地圖" }],
      },
      {
        heading: "手機版",
        headingEn: "Mobile",
        body: [
          "第一屏就要看到地圖：標題縮小、控制列壓成四行（選舉類型、顯示內容、年份可橫向滑動、選項）",
          "明細放在底部抽屜：收合時只露出名稱與一句話（約 90 像素），點標題列展開到八成高度",
          "台北、基隆、新竹市、嘉義市和離島在手機上手指點不準，放在地圖上方的「小區塊」快速選擇列",
        ],
      },
    ],
    architectureDiagram: `flowchart TD
  CEC["中選會選舉資料庫<br/>靜態 JSON"] --> F["抓取＋清理<br/>Python"]
  CNT["2026 計票網站<br/>HTML 頁面"] --> F
  GEO["g0v 鄉鎮界<br/>20 MB"] -->|"簡化"| F
  F --> V{{"validate.py<br/>每一屆都驗"}}
  V -->|"有錯"| X["停下來查<br/>不匯出"]
  V -->|"通過"| D["匯出 JSON"]
  D --> S["sync-election.js<br/>檢查後複製"]
  RIS["戶政司<br/>村里年齡人口"] --> PP["build-election-pop.py<br/>加總到鄉鎮"]
  S --> PUB[("public/election<br/>靜態 JSON")]
  PP --> PUB
  CFG["datasets.json<br/>資料集·政黨色"] -.-> F
  CFG -.->|"同一份"| WEB
  PUB --> WEB["Next.js 頁面<br/>build 時畫第一張圖"]
  WEB --> B["瀏覽器<br/>切到才載入"]`,
    context: "整理資料的 Python 程式與驗證用的數字放在非公開的 GitHub 倉庫；網站上的地圖是它產生的靜態資料加本站的 React 元件。",
  },
} satisfies Project;
