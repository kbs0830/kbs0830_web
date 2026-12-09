// 作品「fr24-receiver」（2026-12-09 從 projects.ts 拆出來，一個作品一個檔；順序、篩選在 ../projects.ts）
import type { Project } from "../projects.ts";

export default {
  // 2026-11-20／21 實際除錯與上線的紀錄（後台完成紀錄、kbs-integrations 技能的雷達章節）。
  // ⚠️ 接收器在使用者家：不寫位置、雷達代碼、涵蓋範圍、離機場多近（「收得到地面滑行的飛機」也不寫，那等於說住在機場旁）
  slug: "fr24-receiver",
  thumb: "/image/projects/icons/fr24-receiver.jpg",
  icon: "📡",
  title: "Home ADS-B Receiver",
  titleJa: "自宅レーダー",
  titleZh: "自架 FR24 雷達站",
  description:
    "A self-hosted ADS-B receiver (Raspberry Pi + SDR dongle) that decodes the 1090 MHz broadcasts aircraft send out and feeds Flightradar24. Its live status shows on this site, and a 24/7 YouTube live stream draws the aircraft on a map around Kaohsiung — with no receiver marker, no range rings.",
  descriptionZh:
    "樹莓派＋SDR 電視棒，自己接收飛機在 1090 MHz 廣播的 ADS-B 訊號，解碼後分享給 Flightradar24。即時狀態（現在幾架、今天幾架、航空公司）接到本站；另外做成 YouTube 24 小時直播，在高雄周邊地圖上畫出飛機即時位置，但不標接收器、不畫距離圈。",
  tags: ["Raspberry Pi", "ADS-B", "SDR", "Node.js", "PowerShell"],
  highlight: "Decoded messages: 0 → 6,663 in 41 minutes after tuning the gain",
  highlightZh: "調整增益後，解碼從一則都沒有 → 41 分鐘 6,663 則",
  status: "完成",
  period: { zh: "2026/11 起", en: "Since November 2026" }, // 2026-11-20／21 除錯上線
  relatedPosts: ["diy-adsb-receiver-raspberry-pi-rtl-sdr", "raspberry-pi-radar-keeps-disappearing", "radar-live-stream-delayed-positions", "radar-live-phone-viewers", "radar-ai-daily-report-numbers-by-code"],
  // 2026-11-25 圖：/radar 的每小時分布、近 30 天、航空公司（真實資料；頁面本來就公開，沒有位置）
  image: "/image/projects/cover/fr24-receiver.webp",
  isPersonal: true,
  live: { href: "/radar", label: "看即時狀態 · Live Status" },
  detail: {
    // 2026-12-09 擴寫成完整案例（照 kbs0830-web 的格式：多張圖、每張對應真的程式）。
    // 每張圖對應：scripts/lib/radar.js（輪詢與彙總）、radar-live.js（直播座標）、radar-flights.js（每一架次 CSV）、radar-health.js（SSH 健康檢查）、
    // scripts/watchdog.ps1 的雷達段、src/features/radar/components/RadarLiveScreen.tsx。數字出處：data/radar.json（totals、每日在線率）、部落格 diy-adsb-receiver-*。
    // ⚠️ 圖與文字都不畫接收器、不寫位置／行政區／離機場多遠／涵蓋範圍或最遠距離／雷達代碼（kbs-integrations 技能的隱私清單）
    caseStudy: {
      problem: "飛機會持續用 1090 MHz 廣播自己的位置、高度跟航班代碼（ADS-B）。想在家自己接收這些訊號、分享給 Flightradar24，並把即時狀態接到網站上——但接收器在自己家，網站不能透露它的位置。",
      decisions: [
        {
          what: "Pi24 映像＋DVB-T 電視棒",
          why: "樹莓派加一支電視棒當 SDR 接收器，Flightradar24 的 fr24feed 內建 dump1090 解碼，成本低、資料直接分享出去。",
        },
        {
          what: "網站只在區網讀兩份 JSON、只存彙總",
          why: "狀態資料裡的 Flightradar24 分享金鑰跟內網 IP 不存也不出去；網站每 2 秒讀一次，只留現在／今天／最多同時幾架、航空公司、機型跟在線率。",
        },
        {
          what: "統計頁只放數字；地圖只在直播畫面，而且不以接收器為中心",
          why: "把收到的飛機位置畫出來，圓心就是接收器。所以 /radar 只放數字；直播畫面的地圖固定在高雄周邊、不畫距離圈、不標接收器、不算涵蓋範圍，位置粗化到約 100 公尺。全站唯一回座標的 API 對外延遲 5 分鐘，直播畫面帶金鑰才拿得到即時位置。",
        },
        {
          what: "每一架次的完整紀錄只給站長，研究版用欄位白名單",
          why: "2026-12-03 起每小時匯出每一架次的 CSV（首次／最後時間、高度範圍、機型、對上的時刻表班號）。但起降地、最低高度、飛機識別碼、逐點航跡都可能推回接收器的位置，所以完整版只在站長後台；學校帳號登入才能下載的研究版只留白名單欄位、時間只到分鐘；有座標的航跡點檔只給站長、只留 30 天。",
        },
        {
          what: "異常也納入監控",
          why: "離線超過 15 分鐘，或白天 2 小時一架都沒收到，就寄信通知；接收器回報 shutdown 也算離線。樹莓派本身的溫度、供電、記憶卡每 15 分鐘用 SSH 讀一次，放在站長後台；每週、每月報表也有一段雷達統計。",
        },
      ],
      tradeoffs: [
        "統計頁沒有航跡地圖，地圖只在直播畫面；直播能做到即時，是用「接收器在哪不說、不畫距離圈、公開的座標 API 延遲 5 分鐘」換來的",
        "樹莓派 3 用一般的 micro-USB 電源時會供電不足，系統記錄到低電壓警告後整台斷線，要換成官方電源",
        "接收器放在家裡、走 Wi-Fi，偶爾會斷線，在線率不會是 100%。單次讀取失敗、30 秒內恢復的仍算在線，代價是真的斷線時畫面晚 30 秒才改成離線；換到的是直播畫面不會一直閃「接收器暫時離線」",
      ],
      results: [
        "剛架好時每分鐘約 100 萬個疑似訊號一則都解不出來；查出是增益開到最大、雜訊蓋過訊號，設成 40 後 41 分鐘解出 6,663 則訊息、21 架飛機",
        "位置解碼 1,021 次、0 次失敗",
        "2026-11-21～12-09 共 19 天，累計收到 2,919 架次（每天不重複的飛機加總，同一架隔天再來算第二次），最多同時 7 架；12-02～12-08 每天的在線率 99.5～99.9%",
        "即時狀態、每小時分布、近 30 天、航空公司跟機型統計都接到網站的 /radar，也有公開 API 與 MCP 工具",
        "做成 YouTube 24 小時直播畫面：每 2 秒讀一次接收器、canvas 畫地圖與飛機；沒有飛機時輪播小港時刻表、METAR 天氣電報與近三天統計",
      ],
    },
    intro:
      "家裡自己架的航空雷達。飛機會一直用 1090 MHz 廣播自己的位置、高度和航班代碼（ADS-B），樹莓派接一支 SDR 電視棒就收得到，解碼後即時分享給 Flightradar24。飛行紀錄頁記的是我自己搭過的航班，這台收的是從頭上飛過的。下面 4 張圖依序是整體架構、一次讀取的資料分給誰（每一份留下哪些欄位）、出事時怎麼被發現，以及直播畫面怎麼畫——圖裡不畫接收器的位置，也沒有任何距離或涵蓋範圍。",
    architectureCaption:
      "實線是資料的方向，虛線是定時的檢查。網站伺服器只在區網讀接收器，讀到的東西分成三份：只有數字的統計、只留 20 分鐘的直播位置、只給站長的每一架次紀錄。三份留下的欄位不一樣，下一張圖有細節。",
    sections: [
      {
        heading: "架設",
        headingEn: "Setup",
        body: [
          "樹莓派（Flightradar24 的 Pi24 系統）＋ DVB-T 電視棒當 SDR 接收器",
          "fr24feed 負責解碼（dump1090）並把資料送到 Flightradar24",
          "區網內開放兩份 JSON：接收器狀態、目前收到的飛機清單——本站就是從這裡讀資料",
        ],
      },
      {
        heading: "除錯：從一則都收不到開始",
        headingEn: "Troubleshooting",
        body: [
          "剛架好時：連得上 Flightradar24、接收器也在跑，但每分鐘約 100 萬個疑似訊號一則都解不出來，雜訊 -31 dBFS",
          "原因是增益沒設、預設開到最大，雜訊把飛機訊號蓋掉；設成 --gain 40 後雜訊降到 -37 dBFS",
          "重開後 41 分鐘解出 6,663 則訊息、21 架飛機，位置解碼 1,021 次、0 次失敗",
          "改設定重啟時，軟體卡在「關到一半」半小時：Flightradar24 那邊照樣顯示已連線，網頁上的重啟按鈕也沒反應，只能拔電重開——後來把這種狀況加進自動監控",
        ],
      },
      {
        heading: "接到網站",
        headingEn: "On this site",
        diagram: {
          title: "一次讀取，資料分給誰",
          caption:
            "由上往下讀：接收器的兩份 JSON 進來，先只挑需要的欄位，分享金鑰與內網 IP 在這一步就丟掉。之後分成三條路，每條留下的欄位不同：公開統計只有數字；直播位置粗化、換掉識別碼，公開版延遲 5 分鐘；每一架次的紀錄只給站長，研究版再用白名單挑欄位。對應的程式：scripts/lib/radar.js、radar-live.js、radar-flights.js。",
          chart: `flowchart TD
  M["monitor.json<br/>接收器狀態"] --> PICK["只挑需要的欄位"]
  AC["aircraft.json<br/>收到的飛機"] --> PICK
  PICK -.->|"丟掉"| DROP["分享金鑰<br/>內網 IP"]
  PICK --> AGG["彙總<br/>applySample"]
  AGG --> PUB["幾架·航空公司<br/>機型·在線率"]
  PUB --> P1["/radar 統計頁<br/>公開 API·MCP"]
  PICK --> LIVE["直播位置<br/>粗化約 100 公尺<br/>識別碼換 HMAC"]
  LIVE --> K{{"帶直播金鑰？"}}
  K -->|"沒有"| D5["只給 5 分鐘<br/>以前的位置"]
  K -->|"有"| D0["即時<br/>只給直播畫面"]
  PICK --> REC["每一架次紀錄<br/>每小時匯出"]
  REC --> FULL["完整 CSV<br/>站長後台"]
  REC --> WL["研究版 CSV<br/>欄位白名單"]`,
        },
        body: [
          "網站的前門（scripts/server.js）每 2 秒在區網讀一次接收器的兩份 JSON；彙總寫進 radar.json，只留數字：現在／今天／最多同時幾架、每小時最多同時、航空公司、機型、在線率。/radar、公開 API 與 MCP 工具讀的都是這一份",
          "隱私：狀態資料裡的 Flightradar24 分享金鑰跟內網 IP，讀進來就丟掉，不存也不出去；統計頁不放位置、不算涵蓋範圍。「現在收到的航班」只列班號、機型、高度（四捨五入到 1,000 英尺），沒有飛機識別碼",
          "全站唯一回座標的 API 是直播畫面用的那支：座標粗化到約 100 公尺、飛機識別碼換成每次啟動重新產生金鑰的 HMAC 短碼、只留 20 分鐘；沒帶直播金鑰的請求只拿得到 5 分鐘以前的位置（2026-12-03 起），不能拿來即時追蹤",
          "每一架次紀錄（2026-12-03）：首次／最後時間、高度範圍、最高地速、機型、跟小港時刻表對上的班號，每小時整點匯出 CSV。完整版有飛機識別碼、起降地、最低高度，只在站長後台；學校帳號登入才能下載的研究版只留白名單欄位，時間只到分鐘",
          "航班號查詢（2026-12-09）：/radar 可以輸入班號，看這台雷達在記錄的 N 天中有幾天收到、最近一次是哪天。另外記一份只有「日期 → 商用航班呼號」的索引，保留 120 天、從每小時 CSV 回填 12-03 起的資料；不記時間、位置、高度，註冊號當呼號的私人機不收",
          "直播畫面：把同一份資料畫成 YouTube 24 小時直播（OBS 抓網頁），沒有飛機時輪播小港起降時刻表、機場天氣電報（另有 METAR 翻譯機小工具）與近三天統計；做法寫在部落格〈把家裡的飛機雷達做成直播畫面〉",
          "監控：離線超過 15 分鐘，或白天 2 小時一架都沒收到，就寄信通知；每週的維運週報也有一段雷達統計",
        ],
      },
      {
        heading: "硬體與穩定性",
        headingEn: "Hardware & reliability",
        diagram: {
          title: "雷達出事怎麼被發現",
          caption:
            "上半是「算不算在線」：單次讀取失敗、30 秒內恢復的不算離線，直播畫面才不會一直閃；接收器回報 shutdown（卡在關到一半）一律當離線。下半是 watchdog 每 5 分鐘看一次：離線太久或白天太安靜就寄信，同一件事在冷卻時間內只寄一封，恢復時另寄一封。右下是樹莓派本身的健康檢查，只進站長後台。對應的程式：scripts/lib/radar.js、scripts/watchdog.ps1、scripts/lib/radar-health.js。",
          chart: `flowchart TD
  POLL["前門每 2 秒<br/>讀一次接收器"] --> ST{{"讀得到、有連上<br/>不是 shutdown？"}}
  ST -->|"是"| OK["在線<br/>記下這一次"]
  ST -->|"否"| G{{"上次正常<br/>在 30 秒內？"}}
  G -->|"是"| OK2["仍算在線<br/>畫面不閃"]
  G -->|"否"| OFF["離線"]
  WD["watchdog<br/>每 5 分鐘"] --> C1{{"離線超過<br/>15 分鐘？"}}
  OFF -.-> C1
  C1 -->|"是"| M1["寄信：可能原因<br/>冷卻 24 小時"]
  WD --> C2{{"白天連續 2 小時<br/>一架都沒有？"}}
  C2 -->|"是"| M2["寄信：天線或<br/>增益可能跑掉"]
  M1 --> BACK["恢復時寄信<br/>寫斷了多久"]
  SSH["SSH 每 15 分鐘<br/>溫度·供電·記憶卡"] --> ADM["站長後台"]`,
        },
        body: [
          "硬體：Raspberry Pi 3 Model B、走 Wi-Fi、SanDisk 16 GB 記憶卡；DVB-T 電視棒接天線。Pi 3 的供電很挑：一般 micro-USB 電源會電壓不足，系統記錄到低電壓警告後整台斷線，換成官方電源後就沒有再出現。",
          "增益：fr24feed 內建的 dump1090 預設把增益開到最大，雜訊反而蓋掉飛機訊號；改成 --gain 40 之後，解碼從一則都沒有變成 41 分鐘 6,663 則。",
          "溫度：Pi 3 沒有散熱片時開機就 68–72°C（80°C 才會降頻），所以後台會追蹤 24 小時內的最高溫。",
          "「關到一半」：系統時間在開機後被網路校時往前跳，fr24feed 會自己重啟，然後卡在 shutdown 狀態；Flightradar24 那邊照樣顯示已連線，網頁的重啟按鈕也沒用。網站現在把「接收器回報 shutdown」當成離線處理，畫面與告警都會反映。",
          "斷線除錯：把記錄（journal）改存記憶卡、關掉 Wi-Fi 省電模式，下次斷線重開後還看得到上一次開機最後發生什麼；原本記錄只放記憶體，重開就沒了。",
          "後台每 15 分鐘用 SSH 進樹莓派讀一次：溫度、供電與降頻旗標（現在欠壓、開機後曾經欠壓分開記）、記憶卡錯誤數、檔案系統狀態、fr24feed 有沒有在跑，只顯示在站長後台。",
        ],
      },
      {
        heading: "直播畫面的做法",
        headingEn: "The live stream screen",
        diagram: {
          title: "直播畫面：一個畫格怎麼畫",
          caption:
            "OBS 開的是一般網頁，畫面每 2 秒向伺服器拿一次取樣，兩筆之間自己內插、資料晚到時用速度與航向推算，所以畫格是連續的。虛線是畫面自己的保險：部署後發現版本變了、或連續 40 秒拿不到資料，就自己重新載入（OBS 的瀏覽器來源不會自己重新整理）。對應的程式：src/app/(zh)/radar/live、src/features/radar/components/RadarLiveScreen.tsx、scripts/lib/radar-live.js。",
          chart: `flowchart TD
  OBS["OBS 瀏覽器來源<br/>開直播畫面"] --> API["座標 API<br/>帶金鑰＝即時"]
  API --> BUF["最近 8 分鐘<br/>的取樣"]
  BUF --> HAS{{"有飛機嗎？"}}
  HAS -->|"沒有或離線"| IDLE["地圖壓暗<br/>輪播時刻表<br/>METAR·近三天統計"]
  HAS -->|"有"| POS{{"這一刻有<br/>新資料嗎？"}}
  POS -->|"有"| LERP["兩筆之間內插"]
  POS -->|"沒有"| DR["用速度航向推算<br/>最多 75 秒"]
  LERP --> DRAW["canvas：貼上<br/>畫好的底圖<br/>再畫飛機"]
  DR --> DRAW
  API -.->|"版本變了"| RL["自己重新載入"]
  API -.->|"40 秒沒資料"| RL`,
        },
        body: [
          "資料：伺服器每 2 秒讀一次接收器的飛機清單，每架飛機記下位置、速度、航向，只留最近 20 分鐘；對外給的是「某個時間點的位置」，飛機識別碼換成每次啟動重新產生金鑰的 HMAC 縮短碼，座標粗化到約 100 公尺。",
          "畫面：整個畫面是一個 canvas。海岸線、縣市界、機場跑道、導航台這些不會動的東西只畫一次，之後每個畫格直接貼上去；飛機在兩筆取樣之間線性內插，資料沒來時用速度與航向推算。2560×1440、每秒 60 格都跟得上。",
          "底圖：海岸線用 Natural Earth 10m 資料裁出高雄周邊並簡化到約 700 個點（11 KB），縣市界取自 g0v 的 taiwan-atlas，機場與導航台是 OurAirports 的公有領域資料；不依賴外部地圖服務，直播才穩。",
          "沒有飛機時：地圖模糊壓暗，輪播小港起降時刻表、機場 METAR 天氣電報（附白話翻譯）、近三天統計；有飛機立刻切回。接收器的「離線」是看實際有沒有飛機來判斷，不只看回報的狀態，避免狀態卡住時畫面也卡在離線。",
          "OBS：直播用 OBS 的瀏覽器來源抓網頁。它不會自己重新整理，所以每次部署後畫面偵測到版本變了會自己重新載入；連續 40 秒抓不到資料也會自己重新載入。左邊的音量條走 OBS 內建的 WebSocket 讀混音器音量，因為 OBS 內嵌的瀏覽器不允許網頁讀麥克風。",
          "隱私規則：地圖固定在高雄周邊，不以接收器為中心；不畫距離圈、不標接收器、不算涵蓋範圍；掃描線的圓心放在高雄市區，只是氣氛。接收器的位置與雷達代碼，網站一律不寫。",
        ],
      },
    ],
    architectureDiagram: `flowchart TD
  A["飛機<br/>ADS-B 1090 MHz"] --> R["SDR 電視棒"]
  R --> P["樹莓派<br/>fr24feed"]
  P --> F["Flightradar24"]
  P -->|"區網 JSON"| S["網站前門<br/>每 2 秒讀一次"]
  S --> J1[("統計<br/>只有數字")]
  S --> J2[("直播位置<br/>只留 20 分鐘")]
  S --> J3[("每一架次紀錄<br/>站長限定")]
  J1 --> V["/radar 統計頁<br/>公開 API·MCP"]
  J2 --> L["直播畫面<br/>canvas"]
  L --> Y["OBS → YouTube 24H"]
  J3 --> AD["站長後台<br/>研究版 CSV"]
  P -.->|"SSH 每 15 分鐘"| H["健康檢查<br/>溫度·供電"]
  J1 -.->|"離線就寄信"| W["watchdog"]`,
  },
} satisfies Project;
