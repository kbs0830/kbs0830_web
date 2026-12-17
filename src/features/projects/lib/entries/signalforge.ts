// 作品「signalforge」（2026-12-17 新增；使用者：「去讀 https://traffic.kbs0830.com，他是我新的專案，放進去吧」）
// 素材唯讀自本機 SignalForge 資料夾：README.md、docs/PLAN.md（§1、§9.12、§11）、docs/TECH-VERSIONS.md、docs/ISSUES-LOG.md、docs/lab/sumo-validation.md。
// 數字只抄那幾份寫過的，下面各處註解標出處；負面結果照寫（改善後整體平均等待 20／20 組比現況長、智慧配時沒減少現況交織衝突、simple_cross 與 SUMO 仍差很多）。
// ⚠️ 隱私：Pi 與使用者家裡的 FR24 雷達共存＝在使用者家。不寫 Pi 位置、不寫「與雷達同一台／同地點」，只寫 Raspberry Pi；
//    不放後台（Cloudflare Access）網址；頁面可見內容不寫中文本名、學號、組員姓名。
// ⚠️ 時相順序與左轉綠燈 15 秒是模型假設、右轉箭頭是專題設計（不是現場現況）：頁面上要照寫，不能寫成「還原現場」。
import type { Route } from "next";
import type { Project } from "../projects.ts";

export default {
  slug: "signalforge",
  icon: "🚦",
  title: "SignalForge: Edge-Computing Smart Traffic Signals",
  titleJa: "SignalForge 信号鍛造場",
  titleZh: "SignalForge 訊號鍛造場（邊緣運算智慧號誌）",
  description:
    "A smart traffic-signal system written entirely in Rust, modelled on the Zhongzheng Road interchange in Kaohsiung. A Raspberry Pi simulates the traffic and reports queues over CoAP on DTLS 1.3; a desktop controller times the greens and pushes the result to a WASM dashboard that anyone can open live. The same simulation core runs fixed-vs-adaptive timing experiments. Group final project for the IoT Systems Design and Practice course.",
  descriptionZh:
    "全部用 Rust 寫的智慧紅綠燈，以高雄中正路交流道為模型。樹莓派模擬車流並用 CoAP over DTLS 1.3 上報排隊，桌機的控制器決定綠燈秒數，結果即時推到任何人都能開的 WASM 儀表板；同一套模擬核心也拿來跑「固定配時 vs 智慧配時」對照實驗。「智聯網系統設計與應用實務」小組期末專題。",
  tags: ["Rust", "WebAssembly", "Raspberry Pi", "IoT", "Cloudflare"],
  github: "https://github.com/kbs0830/SignalForge",
  // 出處：README 目前狀態（PLAN §9.12：5 個事先固定的種子 × 2 情境 × 2 配置 ＝ 20 組）
  highlight: "Adaptive timing beat fixed timing in 20 of 20 runs, yet the redesigned layout waited longer than today's in 20 of 20",
  highlightZh: "智慧配時 20／20 組平均等待都比固定配時短；但「改善後」整體平均等待 20／20 組都比現況長",
  status: "課程專題",
  period: { zh: "2026/12", en: "December 2026" }, // README：2026-12-15 上線、12-17 程式與文件定稿、12-22 報告
  thumb: "/image/projects/icons/signalforge.jpg",
  image: "/image/projects/cover/signalforge.webp",
  imageAlt: "SignalForge 線上展示的首頁截圖：中正路交流道的即時俯視地圖、右側控制面板、底下的排隊與等待數字",
  isPersonal: false,
  live: { href: "https://traffic.kbs0830.com" as Route, label: "開啟線上展示 · Open the live demo" },
  detail: {
    caseStudy: {
      problem:
        "課程要求以物聯網的網路層技術為主軸，做出一個感知、傳輸、應用三層都有的系統。我們選了紅綠燈：路口的排隊每秒都在變，固定配時的綠燈秒數不看現場，用邊緣運算的方式讓控制器看著排隊決定綠燈，是個說得清楚的題目。另外，成果要讓老師與任何人用手機開網址就看得到，不只是一份報告。",
      role: "「智聯網系統設計與應用實務」小組期末專題，與組員共同完成。",
      decisions: [
        {
          what: "感知、運算、前端全部用 Rust，型別共用一份",
          why: "Pi 上的模擬器、桌機的控制器、瀏覽器裡的 WASM 前端用同一種語言，模擬核心與通訊的資料型別只寫一次，三邊不會各讀各的格式。",
        },
        {
          what: "Pi 到桌機走 CoAP over DTLS 1.3＋CBOR，沒有降級路徑",
          why: "課程以網路層為主軸，所以裝置段選 IoT 的標準協定 CoAP，加密用 DTLS 1.3，沒有金鑰就直接不啟動、不留明文後備。一般情況的排隊上報 CBOR 是 188 位元組，同一筆 JSON 是 981 位元組（本機測試量到，不是 Pi 實機）。",
        },
        {
          what: "瀏覽器端用 SSE 單向推播，不用 WebSocket、MQTT",
          why: "號誌狀態是伺服器往瀏覽器單向推，SSE 就夠，斷線會自動重連；對外走 Cloudflare Tunnel，邊緣自動提供 HTTP/3。",
        },
        {
          what: "放行單位從「來向」改成「動線（來向→去向）」，加左轉專用時相與右轉箭頭",
          why: "只用來向分時相時，左轉與直行的衝突看不出來。改成動線之後，現況是 3 個時相、改善後是 4 個；沒有需求的時相（例如沒有左轉車）整個跳過。通訊格式因此升到 PROTO_VER 3。",
        },
        {
          what: "實驗用固定種子、種子事先固定、多種子重跑",
          why: "問題紀錄 #5：單一種子的「平面側車道上國道」等待從 81.85 秒降到 32.85 秒，看起來改善很大，其實是離群值。之後一律用事先固定的 5 個連續種子（20261222–20261226）重跑，只寫多種子的結果。",
        },
      ],
      tradeoffs: [
        "改善後（標誌標線）的整體平均等待 20／20 組都比現況長，尖峰固定配時 36.4 → 45.8 秒、智慧配時 28.7 → 34.2 秒（PLAN §9.12）。多一個時相、固定週期從 87 秒變 121 秒是推測的原因，沒有另做實驗隔離",
        "智慧配時沒有減少現況的交織衝突（尖峰 71.0 次對固定的 70.6 次、離峰 32.8 對 31.0 次）；交織衝突是改善後（標誌標線）才歸零的",
        "時相順序與左轉綠燈 15 秒是模型假設，右轉箭頭是本專題的設計，都不是高雄現場現況；也沒有用實測車流校準，所以數字用來比較「配時方法」，不能當成現場的預測",
        "路口實驗室的 simple_cross 與 SUMO 對照仍差很多（延滯 60.6 秒對 SUMO 的 37.2 秒），原因還沒查出來，沒有為了接近而調參數",
        "手機行動網路實測、實際拔網路線的斷線測試還沒做（README、PLAN §11 的「尚未」清單）",
      ],
      results: [
        // 出處：README／PLAN §9.12，20 組＝2 情境 × 2 配置 × 5 種子；各組減少 17–45%
        "20 組對照實驗：智慧配時的平均等待 20／20 組都比固定配時短，各組短 17–45%；救護車平均通過 2.2–3.0 秒（智慧）對固定的 32.0（現況）與 47.0（改善後）秒，固定配時不給救護車優先，是對照組",
        "改善後（標誌標線）讓交織衝突 10／10 組歸零，下匝道右轉的等待明顯下降（例：西側下匝道右轉，尖峰固定 54.5 → 20.5 秒）；但這一項同時包含右轉箭頭、分流時相、右轉匯入間隔 3 秒 → 2 秒三個改動，沒有逐項隔離",
        "一小時之後，固定配時的排隊在尖峰現況持續累積（結束佇列 60.2 → 107.8 台）、智慧配時穩定；200% 車流過載 10 分鐘後，智慧配時 10／10 回得到平常，固定配時只有 4／10",
        "樹莓派實機測過離線判定（停掉服務後 5.8 秒判定感知離線、重新啟動後 1.8 秒恢復在線）與自動重連；封包擷取確認線上只有 DTLS 1.3（PLAN §1）",
        "2026-12-15 上線在 traffic.kbs0830.com，任何人用手機開網址就看得到路口動畫，也能自己按按鈕叫救護車、切情境；2026-12-17 起程式與文件定稿，12-22 報告",
      ],
    },
    intro:
      "高雄中正路交流道（兩個路口加連接段）的智慧號誌系統，感知層、運算層、前端全部用 Rust 寫。Raspberry Pi 模擬路口車流並上報各車道的排隊，桌機依排隊長度動態決定綠燈秒數，同時處理救護車優先與行人時相，結果即時推到網頁儀表板。同一套模擬核心另外跑「固定配時 vs 智慧配時」對照實驗，同一顆亂數種子、結果可重現。「智聯網系統設計與應用實務」小組期末專題，下面照實寫了做到的、沒做到的，以及實驗裡對我們不利的結果。",
    architectureCaption:
      "對應課程說的三層：Raspberry Pi 是感知層；網路層是 Pi 到桌機的 CoAP over DTLS 1.3、桌機到瀏覽器的 HTTP 與 SSE、對外的 Cloudflare Tunnel（QUIC，邊緣提供 HTTP/3）；應用層是號誌狀態機、配時演算法、對照實驗與儀表板。實線是資料方向。",
    sections: [
      {
        heading: "架構與通訊",
        headingEn: "Architecture and protocols",
        body: [
          "感知層：Raspberry Pi 上跑 Rust 車流模擬器（交叉編譯成 aarch64 musl 的靜態執行檔），模擬兩個路口各來向各車道的排隊與動線、行人按鈕、救護車事件，並回報健康狀態",
          "運算層：桌機的 Axum＋Tokio 控制器收 CoAP、跑號誌狀態機與動態配時、批次實驗引擎，資料存 SQLite（WAL），實驗分析用 DuckDB，匯出 Parquet 與 CSV；HTTP API 與 SSE 推播同一個行程",
          "展示層：Leptos 寫的 WASM 儀表板（Canvas 2D、requestAnimationFrame，不用 JS 圖表庫），包含路口動畫、倒數、排隊走勢與控制按鈕；所有觀眾共用同一個路口，操作有冷卻時間",
          "下行也走同一筆 CoAP 回應：目前放行的動線集合、目標情境、reset 指令與倍速（1×、2×、4×、8×，Pi 與控制器真的每 1000/k 毫秒走一步，不是只有動畫加速）",
          "對外走專用的 Cloudflare Tunnel；開機自動啟動靠桌機的兩個排程工作。版本以 Cargo.lock 為準，查證紀錄在專案的 TECH-VERSIONS.md",
        ],
      },
      {
        heading: "號誌與配時",
        headingEn: "Signal logic",
        body: [
          "號誌狀態機用 enum＋match，編譯期窮舉檢查；放行單位是動線，同一時相內的動線不衝突",
          "動態配時：綠燈秒數依關鍵車道的排隊長度計算，沒有需求的時相整個跳過、對向塞車提前切換、本向清空提早結束",
          "救護車優先：黃燈 3 秒、全紅 1 秒的安全過渡後給救護車方向綠燈，結束後補償被中斷的方向",
          "時相表是模型假設：現況 3 個時相、改善後 4 個，固定週期 87／121 秒；時相順序與左轉綠燈 15 秒是我們假設的，右轉箭頭是專題的設計，不是高雄現場現況",
        ],
      },
      {
        heading: "對照實驗：結果與限制",
        headingEn: "Experiments: results and limits",
        part: "result",
        body: [
          "設計：2 個情境（尖峰不對稱、離峰均衡）× 2 種配置（現況、改善後）× 5 個事先固定的種子，共 20 組，每組 600 秒、救護車每 120 秒一台、沒有調任何參數；原始結果存在專案的 docs/experiments，彙整數字由腳本算出",
          "對我們有利的：智慧配時的平均等待 20／20 組都比固定短（尖峰現況 −21%、尖峰改善後 −25%、離峰現況 −38%、離峰改善後 −36%，用 5 種子平均算）；改善後讓交織衝突 10／10 組歸零；過載後智慧配時 10／10 回得來、固定配時 4／10",
          "對我們不利的：改善後的整體平均等待 20／20 組都比現況長，p90、最大等待、未駛離也都較大，改善後尖峰的連接段滿載也增加；智慧配時沒有減少現況的交織衝突；智慧配時下左轉車自己的等待在 8 格裡有 6 格比固定長（推測是沒需求時 left 整個被跳過，沒有為了縮小它去調參數）",
          "單項沒有優勢：西側下匝道直行平面道路在尖峰改善後，智慧與固定幾乎一樣（39.1 對 39.1 秒）；尖峰現況的中正一路東行，智慧較慢（32.7 對 28.1 秒）",
          "只有 5 個種子，各格沒另外算標準差，只列最小到最大；模型沒有用實測車流校準，所以這是「配時方法與配置」的相對比較，不是現場成效",
        ],
      },
      {
        heading: "路口實驗室與 SUMO 對照",
        headingEn: "Intersection lab and SUMO check",
        body: [
          "路口實驗室（儀表板的 #/lab）：模板路口、機車與自行車、各國設計的比較，用同一套模擬核心",
          "用 Eclipse SUMO 1.29.0 把實驗室的 9 個路口以相同幾何、車道、轉向、號誌時相與流量重建，比較延滯、通過量與最大排隊；原則是兩邊差很多就寫差很多、不為了接近而調參數，SUMO 也不是真值，只是另一個獨立實作的模型",
          "結果：模型與 SUMO 在號誌路口接近；圓環進口修掉一個讓行的錯誤後，延滯從 31.8 秒變 12.7 秒（SUMO 15.3 秒）；但 simple_cross 是 60.6 秒對 SUMO 的 37.2 秒，差距沒改善、仍未解決",
        ],
      },
      {
        heading: "開發中踩過的問題",
        headingEn: "Problems along the way",
        body: [
          "智慧配時連跑 6.5 小時後塞死（問題紀錄 #26）：三個時相都擠時，每個時相只拿到最短綠燈，一輪放行量剛好等於到達量、佇列永遠退不掉。600 秒的實驗從空路口開始、看不到這個壞狀態，所以另外加了一小時與過載後恢復的測試",
          "桌機編譯吃滿 CPU 時，同一台上的控制器 CoAP 回應逾時、Pi 反覆重連（#39）：編譯期間記了 1,583 筆上報失敗、重新握手 47 次，編譯結束後幾乎消失；之後編譯一律用低優先權，報告當天不在展示機上編譯",
          "文件與流程：公開的 health 不能顯示憑證指紋（#13）、後台的 POST 要防跨站請求偽造（#9）；機密（DTLS 金鑰、管理 token、Tunnel 憑證）不進 repo，用環境變數或 Cloudflare 後台設定",
        ],
        links: [{ href: "https://github.com/kbs0830/SignalForge" as Route, label: "完整的問題紀錄與實驗原始結果在 GitHub →" }],
      },
      {
        heading: "還沒做的",
        headingEn: "Not done yet",
        body: [
          "demo 影片與正式簡報（組員製作中）、寄出影片與簡報（12-21 前）",
          "手機行動網路實測、實際拔網路線的斷線測試、Pi 實機上的 OpenTelemetry trace、OTLP 後端實機接收",
          "simple_cross 與 SUMO 的差距",
        ],
      },
    ],
    context: "「智聯網系統設計與應用實務」小組期末專題，與組員共同完成；截圖來自線上展示，數字取自專案的 README、docs/PLAN.md §9.12 與 docs/lab/sumo-validation.md。",
    architectureDiagram: `flowchart TD
  PI["Raspberry Pi<br/>車流模擬器"] -->|"CoAP·DTLS 1.3<br/>CBOR 排隊上報"| CT["桌機控制器<br/>Axum·Tokio"]
  CT -->|"同一筆回應<br/>放行動線·倍速"| PI
  CT --> SM["號誌狀態機<br/>動態配時"]
  CT --> DB[("SQLite·DuckDB<br/>Parquet·CSV")]
  CT --> EX["實驗引擎<br/>固定種子"]
  CT -->|"HTTP API·SSE"| TU["Cloudflare Tunnel<br/>QUIC·HTTP/3"]
  TU --> WEB["WASM 儀表板<br/>traffic.kbs0830.com"]
  WEB -->|"控制按鈕<br/>有冷卻"| CT`,
  },
} satisfies Project;
