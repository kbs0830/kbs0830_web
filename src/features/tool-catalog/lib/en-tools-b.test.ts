import { describe, expect, it } from "vitest";
import raw from "../../../../public/accidents/kaohsiung.json";
import { AGE_EN, CAUSE_EN, KIND_EN, TOWN_EN, hasHan, splitSpot } from "@/features/kaohsiung-accidents/lib/labels-en";
import type { AccidentData } from "@/features/kaohsiung-accidents/lib/model";
import { hasEnglish } from "@/shared/i18n/config";
import { parseFuk } from "@/features/airports/lib/airport-board";
import { STATUS_EN } from "@/features/airports/lib/board-en";
import { DESTINATIONS, VOLT_LABELS, checkFrequency, checkPlug, checkVoltage, destShort, type HzLabel, type Plug } from "@/features/plug-check/lib/plug-check";
import { holidayNameEn, holidaysOfYear, longWeekends, MAX_YEAR, MIN_YEAR } from "@/features/jp-holidays/lib/jp-holidays";
import { N5_KANJI, makeQuiz } from "@/features/kanji-jp/lib/kanji-n5";
import { decodeMetar, METAR_EXAMPLE, METAR_STATIONS, stationName } from "@/features/metar/lib/metar";
import { SQUAWKS, parseSquawk } from "@/features/metar/lib/squawk";
import { TOOL_EN } from "@/shared/registry/tool-en";
import { TOOL_EN_B, bankEn } from "@/shared/registry/tool-en-b";

// 小工具英文版 B 組（2026-12-02）：英文版的畫面文字不能漏出漢字。這裡檢查「資料驅動」的那些——
// 判斷邏輯、對照表、資料裡的標籤；頁面上寫死的英文由 e2e/i18n.spec.ts 掃整頁。

describe("工具登記", () => {
  it("B 組 8 個工具都有英文名稱、說明、英文網址", () => {
    expect(Object.keys(TOOL_EN_B)).toHaveLength(8); // 2026-12-10 power-cost 併進 vram（vram 在 A 組）
    for (const [href, info] of Object.entries(TOOL_EN_B)) {
      expect(TOOL_EN[href], href).toBe(info);
      expect(hasEnglish(href), href).toBe(true);
      expect(hasHan(info.name + info.desc), href).toBe(false);
    }
  });
  it("銀行名稱都有英文", () => {
    for (const name of ["台灣銀行", "玉山銀行", "兆豐銀行", "永豐銀行", "華南銀行（只有即期）"]) expect(hasHan(bankEn(name).name), name).toBe(false);
    expect(bankEn("華南銀行（只有即期）").note).toBe("spot rate only");
  });
});

describe("高雄交通事故：英文標籤", () => {
  const d = raw as unknown as AccidentData;
  it("資料裡的肇因、車種、年齡、行政區都有英文", () => {
    const causes = new Set<string>();
    for (const cls of ["A1", "A2"] as const) for (const k of Object.keys(d.causes[cls])) causes.add(k);
    for (const list of Object.values(d.hotspots)) for (const s of list) causes.add(s.cause);
    for (const c of causes) expect(CAUSE_EN[c], `肇因：${c}`).toBeTruthy();
    for (const m of [d.involve, d.firstKind]) for (const cls of ["A1", "A2"] as const) for (const k of Object.keys(m[cls])) expect(KIND_EN[k], `車種：${k}`).toBeTruthy();
    for (const l of d.ages.A1.labels) expect(AGE_EN[l], `年齡：${l}`).toBeTruthy();
    for (const t of d.geo.towns) expect(TOWN_EN[t.n], `行政區：${t.n}`).toBeTruthy();
  });
  it("英文名稱沒有漢字", () => {
    for (const v of [...Object.values(CAUSE_EN), ...Object.values(KIND_EN), ...Object.values(AGE_EN), ...Object.values(TOWN_EN)]) expect(hasHan(v), v).toBe(false);
  });
  it("熱點名稱拆成行政區（英文）＋路名（原文）", () => {
    expect(splitSpot("左營區博愛二路 / 裕誠路")).toEqual({ town: "Zuoying", road: "博愛二路 / 裕誠路" });
    expect(splitSpot("某某路")).toEqual({ town: null, road: "某某路" });
    for (const list of Object.values(d.hotspots)) for (const s of list) expect(splitSpot(s.name).town, s.name).not.toBeNull();
  });
});

describe("台灣⇄福岡：航班狀態英文", () => {
  it("看板解析表裡的每個狀態都有英文", () => {
    const remarks2 = ["Arrived", "Baggage Available", "Departed", "Delayed", "Late Aircraft Arrival", "Cancelled", "Arrive Soon", "Arriving", "Check in Close", "Now Boarding", "Final Call", "Gate Closed", "Go To Gate", "Check in", "Boarding Soon", "On Time", "New Time", "To Be Advised"];
    for (const r2 of remarks2) {
      const [f] = parseFuk({
        a: { deparv_div: "A", intdom_div: "I", airline_2cd: "BR", flt_num_no: "0106", appointed_time: "1200", tofrom_cd: "TPE", tofrom_name: "台北", remarks2: r2 },
      });
      expect(STATUS_EN[f.status], `${r2} → ${f.status}`).toBeTruthy();
      expect(hasHan(STATUS_EN[f.status])).toBe(false);
    }
  });
});

describe("日本祝日：英文名稱", () => {
  it("2022–2099 年每一個休假日、連假名稱都有英文", () => {
    for (let y = MIN_YEAR; y <= MAX_YEAR; y++) {
      for (const h of holidaysOfYear(y)) expect(hasHan(holidayNameEn(h.name)), `${y} ${h.name}`).toBe(false);
      for (const l of longWeekends(y)) for (const n of l.names) expect(hasHan(holidayNameEn(n)), `${y} ${n}`).toBe(false);
    }
  });
});

describe("日文漢字 N5：英文意思", () => {
  it("101 個字都有英文意思、而且彼此不一樣（測驗選項不能重複）", () => {
    expect(N5_KANJI).toHaveLength(101);
    expect(new Set(N5_KANJI.map((k) => k.en)).size).toBe(101);
    for (const k of N5_KANJI) expect(hasHan(k.en), k.ch).toBe(false);
  });
  it("英文版測驗：意思題的選項是英文、讀音題的選項是假名", () => {
    const quiz = makeQuiz(new Set(), 10, Math.random, "en");
    expect(quiz).toHaveLength(10);
    for (const q of quiz) {
      expect(new Set(q.choices).size).toBe(q.choices.length);
      if (q.kind === "meaning") for (const c of q.choices) expect(hasHan(c), c).toBe(false);
    }
  });
});

describe("METAR 英文", () => {
  const samples = [
    METAR_EXAMPLE,
    "METAR RCTP 010000Z 05005KT 3000 +TSRA BKN010CB 20/19 Q1015 TEMPO 1500 -SHRA",
    "METAR RJTT 010000Z 02005KT 0800 R34L/1200V1800U FG VV002 12/12 Q1015",
    "METAR KJFK 010000Z 18012G25KT 10SM -RA BKN015 OVC025 M02/M05 A2992 RMK AO2 SLP132",
    "METAR RCKH 010000Z 00000KT CAVOK 25/20 Q1012 NOSIG",
    "METAR RCKH 010000Z VRB03KT 5000 BR NSC 25/24 Q1012 BECMG FM0200 9999 ABCDEF",
    "SPECI RCTP 010000Z AUTO 36010KT 1/2SM +FZRA VCSH OVC001 M10/M12 A2990 NSW WS RWY05L",
  ];
  it("白話、欄位名、機場名都沒有漢字", () => {
    for (const raw of samples) {
      const r = decodeMetar(raw, "en");
      const all = [...r.summary, ...r.tokens.flatMap((t) => [t.zh, t.field]), r.stationName ?? ""].join("\n");
      expect(hasHan(all), raw).toBe(false);
    }
    for (const c of METAR_STATIONS) expect(hasHan(stationName(c, "en") ?? ""), c).toBe(false);
  });
  it("中英文解碼的欄位數、分類一樣", () => {
    for (const raw of samples) {
      const zh = decodeMetar(raw);
      const en = decodeMetar(raw, "en");
      expect(en.tokens.map((t) => t.raw)).toEqual(zh.tokens.map((t) => t.raw));
      expect(en.category).toBe(zh.category);
      expect(en.unknown).toEqual(zh.unknown);
    }
  });
  it("看不懂的欄位有標 unrecognized", () => {
    expect(decodeMetar("METAR RCKH 281800Z 20004KT 9999 ABCDEF", "en").tokens.at(-1)?.unrecognized).toBe(true);
  });
});

describe("出國電器相容：英文句子", () => {
  it("每種組合的英文判斷都沒有漢字", () => {
    for (const dest of DESTINATIONS) {
      expect(hasHan(dest.labelEn + destShort(dest, "en"))).toBe(false);
      for (const v of VOLT_LABELS) {
        expect(hasHan(v.labelEn)).toBe(false);
        expect(hasHan(checkVoltage(v.id, dest, "en").text), `${v.id} ${dest.id}`).toBe(false);
      }
      for (const hz of ["both", "50", "60"] as HzLabel[]) expect(hasHan(checkFrequency(hz, dest, "en").text)).toBe(false);
      for (const p of ["A", "B", "C", "G"] as Plug[]) expect(hasHan(checkPlug(p, dest, "en").text)).toBe(false);
    }
  });
  it("中文句子沒變", () => {
    const jp = DESTINATIONS.find((d) => d.id === "jp-west")!;
    expect(checkVoltage("110", jp).text).toContain("功率會變成約 83%");
    expect(checkPlug("A", jp).text).toBe("A 型插頭可以直接插（日本常見 A 型插座）。");
  });
});

describe("Squawk 英文", () => {
  it("每個代碼都有英文、錯誤訊息沒有漢字", () => {
    for (const s of SQUAWKS) expect(hasHan(s.nameEn + s.detailEn + s.regionEn), s.code).toBe(false);
    for (const input of ["", "12a", "123", "12345", "7800"]) {
      const r = parseSquawk(input, "en");
      if (!r.ok) expect(hasHan(r.error), input).toBe(false);
    }
  });
});
