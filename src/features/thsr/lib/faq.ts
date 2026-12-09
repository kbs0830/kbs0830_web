import type { FaqItem } from "@/shared/registry/faq-sources";
import { analyzeDay, groupStats } from "./overtaking";
import { rules } from "./numbers";
import { EFFECTIVE, SOURCE, STATIONS, TRAINS, ymdEn, ymdZh } from "./timetable";

// /tools/thsr-overtaking、/tools/thsr-train-numbers 的常見問答（2026-12-02）。數字全部從時刻表資料算。
// 放在這支而不是 tool-faq.ts：多個 session 同時改 tool-faq.ts，那邊只加兩行。
const SRC: FaqItem["source"] = { label: SOURCE.label, labelEn: SOURCE.labelEn, url: SOURCE.url };
const zhDate = ymdZh(EFFECTIVE);
const enDate = ymdEn(EFFECTIVE);

const wed = analyzeDay(TRAINS, 2);
const topSt = wed.byStation.map((n, i) => ({ i, n })).toSorted((a, b) => b.n - a.n || a.i - b.i);
const top3 = topSt.slice(0, 3);
const total = wed.byStation.reduce((a, b) => a + b, 0);
const g = Object.fromEntries(groupStats(wed.results).map((x) => [x.id, x]));
const avg = (id: "few" | "mid" | "many") => g[id].avg.toFixed(1);
const r = rules();

export const THSR_OVERTAKING_FAQ: FaqItem[] = [
  {
    q: "高鐵哪一站最常待避？",
    a: `依 ${zhDate} 起適用時刻表推算，星期三全線共 ${total} 次「晚出發的快車超過先出發的慢車」，最多的站是${top3.map((x) => `${STATIONS[x.i].zh}（${x.n} 次）`).join("、")}。這是用表定時刻算的，不是實測，實際以高鐵公告為準。`,
    qEn: "Which THSR station sees the most overtaking?",
    aEn: `From the timetable effective ${enDate}, a typical Wednesday has ${total} cases of a later-departing faster train passing an earlier one. The most are at ${top3.map((x) => `${STATIONS[x.i].en} (${x.n})`).join(", ")}. This is worked out from scheduled times, not measured, and THSRC announcements take precedence.`,
    source: SRC,
  },
  {
    q: "一班各站停的高鐵會被超車幾次？",
    a: `照 ${zhDate} 起適用時刻表，星期三停 10～12 站的班次平均每班被超過 ${avg("many")} 次，停 8～9 站的 ${avg("mid")} 次，停 5～7 站的 ${avg("few")} 次。停得越多站，越常被超過。`,
    qEn: "How many times is an all-stops THSR train overtaken?",
    aEn: `In the timetable effective ${enDate}, a typical Wednesday's trains that stop at 10 to 12 stations are passed ${avg("many")} times on average, those with 8 to 9 stops ${avg("mid")} times, and those with 5 to 7 stops ${avg("few")} times. The more stops, the more often a train is passed.`,
    source: SRC,
  },
  {
    q: "這個待避是怎麼算出來的？",
    a: "只看表定時刻：兩班同方向的車，在它們都有停的相鄰兩站，如果 A 在前一站比 B 早出發、到下一站卻比 B 晚，就算 B 超過 A。待避的站挑 A 在這段裡停靠站中「比同區間最快班次多花最久」的那一站。時刻表只有出發時間，沒有進站時間，所以停等分鐘是推算值；一班車不停的站沒有時刻，不納入比較，實際待避可能比表上多。",
    qEn: "How is the waiting worked out?",
    aEn: "Only from scheduled times. For two trains in the same direction, look at two consecutive stations where both have a time: if A leaves the first one before B but is later at the next one, B has passed A. The waiting station is the stop of A, within that stretch, that costs the most time compared with the fastest train on the same leg. The timetable lists departure times only, so waiting minutes are estimates, and stations a train skips have no time and are not compared, so real overtaking may be more than shown.",
    source: SRC,
  },
  {
    q: "這是即時的嗎？延誤會算進去嗎？",
    a: `不是。這是依 ${zhDate} 起適用的表定時刻推算，沒有即時位置也沒有延誤。連假加開班次、臨時調整另外公告，不在這份資料裡；實際以台灣高鐵公告為準。`,
    qEn: "Is it live? Are delays included?",
    aEn: `No. It is based on the scheduled timetable effective ${enDate}, with no live positions or delays. Extra holiday trains and temporary changes are announced separately and are not in this data; THSRC announcements take precedence.`,
    source: SRC,
  },
];

export const THSR_NUMBERS_FAQ: FaqItem[] = [
  {
    q: "高鐵南下是單數還是雙數？",
    a: `單數南下、雙數北上。對照 ${zhDate} 起適用時刻表，南下 ${r.southOdd.of} 班全是單數、北上 ${r.northEven.of} 班全是雙數。這是從時刻表觀察到的規律。`,
    qEn: "Are southbound THSR trains odd or even?",
    aEn: `Odd numbers run southbound and even numbers northbound. In the timetable effective ${enDate}, all ${r.southOdd.of} southbound trains are odd and all ${r.northEven.of} northbound trains are even. This is a pattern observed in the timetable.`,
    source: SRC,
  },
  {
    q: "高鐵車次的百位數代表什麼？",
    a: `大致對應停靠型態，但不是越大停越多。${zhDate} 起適用時刻表裡，8 開頭的班次全部停滿 12 站，1 開頭的只停 5 站，6 開頭的停 8～9 站。高鐵沒有公開完整的編號規則，要確定停哪幾站請查時刻表。`,
    qEn: "What does the hundreds digit of a THSR train number mean?",
    aEn: `It roughly follows the stopping pattern, but more is not simply more stops. In the timetable effective ${enDate}, every 8xx train stops at all 12 stations, 1xx trains stop at 5, and 6xx trains at 8 to 9. THSR has not published a full numbering rule, so check the timetable for the real stops.`,
    source: SRC,
  },
  {
    q: "四位數的高鐵車次是什麼班次？",
    a: `照 ${zhDate} 起適用時刻表，四位數的 ${r.fourDigit.total} 班全部標了「只在指定日期行駛」，三位數的 ${r.threeDigit.total} 班一班都沒標。所以四位數多半是只在特定星期行駛的班次。`,
    qEn: "What are four-digit THSR train numbers?",
    aEn: `In the timetable effective ${enDate}, all ${r.fourDigit.total} four-digit trains are marked as running only on selected days, while none of the ${r.threeDigit.total} three-digit trains is. So four-digit numbers are mostly trains that run only on certain days.`,
    source: SRC,
  },
  {
    q: "高鐵車次編號是官方規則嗎？",
    a: "不是。我查了高鐵官網與新聞，沒有找到公開的完整編號規則，所以這個工具只列「對照時刻表資料驗證過」的規律，並標明依哪一版時刻表觀察；時刻表更新後規律可能改變。",
    qEn: "Is this an official numbering rule?",
    aEn: "No. I could not find a published full numbering rule on THSRC's site or in news coverage, so this tool lists only patterns verified against the timetable data and says which edition they come from. They may change when the timetable is updated.",
    source: SRC,
  },
];

export const THSR_CROSSING_FAQ: FaqItem[] = [
  {
    q: "高鐵上怎麼知道剛剛刷過去的是哪一班車？",
    a: "在「交會查詢」輸入你搭的車次，會列出沿途跟哪些對向列車交會、約幾點幾分、在哪兩站之間，以及對方的車次、停靠站數和往哪裡。人在車上時，頁面最上面會直接列出接下來 10 分鐘的交會。依表定時刻推算，誤點時會不準，僅供參考。",
    qEn: "How do I find out which train just flashed past me on the THSR?",
    aEn: "Enter your train number under Crossings. It lists the oncoming trains you cross along the way, roughly when and between which stations, with their train number, number of stops and destination. While you are on board, the next 10 minutes are shown at the top. It is worked out from scheduled times, so it is inaccurate when trains run late; for reference only.",
    source: SRC,
  },
  {
    q: "交會的時間和位置是怎麼算的？",
    a: "用時刻表各站的出發時間，在兩個停靠站之間線性插值出每班車的位置，找兩班對向列車位置相等的時間點。我沒能取得官方各站里程，所以距離用「相鄰兩站最短行駛分鐘」估算，時間因此是約略值，停站時間也沒有建模。",
    qEn: "How are crossing times and places calculated?",
    aEn: "Each train's position between two stops is interpolated from the timetable's departure times, and the crossing is where two oncoming trains are at the same position. I could not get the official station mileage, so distance is estimated by the fastest running time between neighbouring stations; times are approximate and stop times are not modelled.",
    source: SRC,
  },
];

export const THSR_FAQ: FaqItem[] = [...THSR_OVERTAKING_FAQ, ...THSR_CROSSING_FAQ, ...THSR_NUMBERS_FAQ];
