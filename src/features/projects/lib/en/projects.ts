import type { ProjectDetail } from "@/features/projects/lib/projects";
// 每個作品的英文內容在 ./entries/<slug>.ts（2026-12-09 拆檔，腳本已刪、看 git 歷史）；下面的 Record 只決定順序。
import foodlensAdvisor from "./entries/foodlens-advisor.ts";
import ticketingSystem from "./entries/ticketing-system.ts";
import autoFollowingRobot from "./entries/auto-following-robot.ts";
import kbs0830Web from "./entries/kbs0830-web.ts";
import fr24Receiver from "./entries/fr24-receiver.ts";
import signalforge from "./entries/signalforge.ts";
import electionMap from "./entries/election-map.ts";
import yenRateAnalyzer from "./entries/yen-rate-analyzer.ts";
import expenseTracker from "./entries/expense-tracker.ts";
import lukouPailei from "./entries/lukou-pailei.ts";
import aqiClassification from "./entries/aqi-classification.ts";
import sqlAnalysis from "./entries/sql-analysis.ts";
import churnPreprocessing from "./entries/churn-preprocessing.ts";
import maBacktest from "./entries/ma-backtest.ts";
import trashCollector from "./entries/trash-collector.ts";
import school from "./entries/school.ts";
import vocationalRecords from "./entries/vocational-records.ts";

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
  signalforge: "Open the live demo (in Chinese)",
};

export const projectDetailEn: Record<string, ProjectDetail> = {
  "foodlens-advisor": foodlensAdvisor,
  "ticketing-system": ticketingSystem,
  "auto-following-robot": autoFollowingRobot,
  "kbs0830-web": kbs0830Web,
  "fr24-receiver": fr24Receiver,
  "election-map": electionMap,
  signalforge,
  "yen-rate-analyzer": yenRateAnalyzer,
  "expense-tracker": expenseTracker,
  "lukou-pailei": lukouPailei,
  "aqi-classification": aqiClassification,
  "sql-analysis": sqlAnalysis,
  "churn-preprocessing": churnPreprocessing,
  "ma-backtest": maBacktest,
  "trash-collector": trashCollector,
  school,
  "vocational-records": vocationalRecords,
};
