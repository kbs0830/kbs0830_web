// 高雄交通事故頁的英文版標籤（2026-12-02，待辦「英文版全部翻譯：工具頁 B 組」）。
// 資料檔（public/accidents/kaohsiung.json）的肇因、車種、年齡、行政區都是警政署的中文字串，不改資料檔，在畫面上用這份對照換成英文。
// 沒對到的（以後資料多出新的肇因）原樣顯示，並由畫面包上 lang="zh-Hant"（e2e/i18n.spec.ts 的漢字檢查會跳過），所以不會因為漏翻而讓頁面壞掉；
// features/kaohsiung-accidents/lib/labels-en.test.ts 會擋「現有資料裡有哪個標籤沒翻」。

export const CAUSE_EN: Record<string, string> = {
  不明原因肇事: "Cause unknown",
  其他不當駕車行為: "Other improper driving",
  其他引起事故之違規或不當行為: "Other violations or improper conduct causing the crash",
  右轉彎未依規定: "Improper right turn",
  左轉彎未依規定: "Improper left turn",
  在路上工作未設適當標識: "Roadwork without proper signs",
  尚未發現肇事因素: "No cause found yet",
  "恍神、緊張、心不在焉分心駕駛": "Distracted driving (zoning out, nervous, inattentive)",
  搶越行人穿越道: "Overtaking at a pedestrian crossing",
  "有號誌路口，轉彎車未讓直行車先行": "Turning vehicle did not yield to through traffic at a signalized junction",
  未依規定減速: "Failure to slow down as required",
  "未依規定行走行人穿越道、地下道、天橋而穿越道路": "Crossing the road away from the crosswalk, underpass or footbridge",
  未依規定讓車: "Failure to yield as required",
  未保持行車安全距離: "Following too closely",
  未保持行車安全間隔: "Not keeping a safe side distance",
  未注意車前狀態: "Not watching the road ahead",
  橫越道路不慎: "Careless road crossing",
  "無號誌路口，支線道未讓幹線道先行": "Side road did not yield to the main road at an unsignalized junction",
  "相關跡證不足且無具體影像紀錄，當事人各執一詞，經分析後無法釐清肇事原因": "Not enough evidence or footage, the parties' accounts conflict and the cause could not be determined",
  "肇事逃逸未查獲，無法查明肇因": "Hit-and-run, driver not found, cause undetermined",
  起步時未注意安全: "Not checking for safety when pulling away",
  "起步未注意其他車(人)安全": "Not checking for other vehicles or people when pulling away",
  車輛未依規定暫停讓行人先行: "Vehicle did not stop for a pedestrian as required",
  違反號誌管制或指揮: "Disobeying a signal or traffic control",
  "違反遵行方向標誌(線)": "Violating a required-direction sign or marking",
  "酒醉(後)駕駛": "Drunk driving",
  "酒醉(後)駕駛失控": "Drunk driving, lost control",
  闖紅燈直行: "Running a red light (going straight)",
  變換車道或方向不當: "Improper lane or direction change",
  迴轉未依規定: "Improper U-turn",
  逆向行駛: "Wrong-way driving",
};

export const KIND_EN: Record<string, string> = {
  大客車: "Bus or coach",
  大貨車: "Heavy truck",
  小客車: "Car",
  小貨車: "Light truck or van",
  慢車: "Slow vehicle (bicycle, e-bike…)",
  曳引車: "Tractor unit",
  半聯結車: "Semi-trailer",
  機車: "Motorcycle or scooter",
  行人: "Pedestrian",
  未填: "Not recorded",
};

export const AGE_EN: Record<string, string> = { "未滿 18": "Under 18", "18–24": "18–24", "25–44": "25–44", "45–64": "45–64", "65 以上": "65 and over" };

/** 行政區（資料裡是「左營區」）→ 英文（不含 District） */
export const TOWN_EN: Record<string, string> = {
  旗山區: "Qishan", 鼓山區: "Gushan", 永安區: "Yong'an", 鹽埕區: "Yancheng", 前鎮區: "Qianzhen", 燕巢區: "Yanchao", 大樹區: "Dashu", 岡山區: "Gangshan", 鳳山區: "Fengshan",
  大寮區: "Daliao", 大社區: "Dashe", 阿蓮區: "Alian", 美濃區: "Meinong", 左營區: "Zuoying", 內門區: "Neimen", 仁武區: "Renwu", 梓官區: "Ziguan", 苓雅區: "Lingya",
  路竹區: "Luzhu", 甲仙區: "Jiaxian", 那瑪夏區: "Namasia", 三民區: "Sanmin", 小港區: "Siaogang", 楠梓區: "Nanzi", 茂林區: "Maolin", 鳥松區: "Niaosong", 六龜區: "Liugui",
  彌陀區: "Mituo", 桃源區: "Taoyuan", 新興區: "Xinxing", 湖內區: "Hunei", 橋頭區: "Qiaotou", 旗津區: "Cijin", 前金區: "Cianjin", 田寮區: "Tianliao", 杉林區: "Shanlin",
  林園區: "Linyuan", 茄萣區: "Qieding",
};

/** 熱點名稱「左營區博愛二路 / 裕誠路」→ 行政區（英文）＋路名（原文，畫面上標 lang="zh-Hant"） */
export function splitSpot(name: string): { town: string | null; road: string } {
  const m = /^(.{2,3}區)(.*)$/.exec(name);
  if (!m || !TOWN_EN[m[1]]) return { town: null, road: name };
  return { town: TOWN_EN[m[1]], road: m[2].trim() };
}

const HAN = /\p{Script=Han}/u;
/** 這串字裡有沒有漢字（畫面用來決定要不要標 lang="zh-Hant"） */
export const hasHan = (s: string) => HAN.test(s);
