// 機場航班看板的英文版對照（2026-12-02，待辦「英文版全部翻譯：工具頁 B 組」，台灣⇄福岡直飛頁用）。
// features/airports/lib/airport-board.ts 解析出來的 status 是中文（「已起飛」「延誤」…），機場名稱也是中文；這裡換成英文，不動原本的解析（中文頁跟 /airports 照舊）。
// 沒對到的狀態原樣回（畫面會標 lang="zh-Hant"），所以看板多出新狀態也不會讓英文頁壞掉；board-en.test.ts 擋「解析表裡的每個狀態都有英文」。

export const STATUS_EN: Record<string, string> = {
  已抵達: "Arrived",
  行李提領中: "Baggage claim",
  已起飛: "Departed",
  延誤: "Delayed",
  來機晚到: "Inbound aircraft late",
  取消: "Cancelled",
  即將抵達: "Arriving soon",
  抵達中: "Arriving",
  報到結束: "Check-in closed",
  登機中: "Boarding",
  最後登機: "Final call",
  登機結束: "Gate closed",
  請往登機門: "Go to gate",
  報到中: "Check-in open",
  即將登機: "Boarding soon",
  準時: "On time",
  時間變更: "New time",
  時間未定: "Time to be advised",
  離站: "Departed",
  抵達: "Arrived",
  登機: "Boarding",
  延遲: "Delayed",
  "–": "–",
};

/** 台灣機場代碼 → 英文名（福岡看板上 tofrom_cd 會出現的那幾個） */
export const TW_AIRPORT_EN: Record<string, string> = {
  TPE: "Taipei (Taoyuan)",
  KHH: "Kaohsiung",
  RMQ: "Taichung",
  TSA: "Taipei (Songshan)",
  TNN: "Tainan",
};
