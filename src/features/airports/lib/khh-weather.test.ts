import { describe, expect, it } from "vitest";
import { crosswind, describeKhhWeather, obsAge } from "@/features/airports/lib/khh-weather";

const NOW = Date.UTC(2026, 11, 2, 2, 20); // 12/02 02:20 UTC＝台灣 10:20
const R = (body: string) => `METAR RCKH 020200Z ${body}`;

describe("crosswind", () => {
  it("東西向跑道：北風全是側風、東風沒有側風、45 度一半多", () => {
    expect(crosswind(0, 20)).toBe(20);
    expect(crosswind(90, 20)).toBe(0);
    expect(crosswind(270, 20)).toBe(0);
    expect(crosswind(45, 20)).toBe(14);
  });
});

describe("obsAge", () => {
  it("20 分鐘前、台灣時間 10:00", () => expect(obsAge(R("x"), NOW)).toEqual({ ageMin: 20, hm: "10:00" }));
  it("沒有時間欄位 → null", () => expect(obsAge("METAR RCKH", NOW)).toBeNull());
  it("跨月：日期比今天大就當上個月", () => {
    const r = obsAge("METAR RCKH 302300Z 00000KT", Date.UTC(2026, 11, 1, 0, 30));
    expect(r?.ageMin).toBe(90);
  });
});

describe("describeKhhWeather", () => {
  it("好天氣：ok、不說保證", () => {
    const w = describeKhhWeather(R("20004KT 9999 FEW020 SCT045 23/15 Q1021 NOSIG"), NOW);
    expect(w.impact).toBe("ok");
    expect(w.sentence).toContain("能見度 10 公里以上");
    expect(w.sentence).toContain("最低的雲在 2,000 呎");
    expect(w.impactText).toContain("以航空公司公告為準");
    expect(w.impactText).not.toMatch(/一定|保證|不能飛了/);
  });
  it("側風偏大：watch，說可能延誤、不代表不能飛", () => {
    const w = describeKhhWeather(R("36018G22KT 9999 FEW020 20/10 Q1015"), NOW);
    expect(w.impact).toBe("watch");
    expect(w.crosswindKt).toBe(22);
    expect(w.impactText).toContain("不代表不能飛");
  });
  it("雷雨＋強風：warn，提醒去看氣象署、電報不寫颱風", () => {
    const w = describeKhhWeather(R("09030G45KT 2000 +TSRA BKN008CB 26/25 Q0990"), NOW);
    expect(w.impact).toBe("warn");
    expect(w.impactText).toContain("中央氣象署");
    expect(w.impactText).toContain("由航空公司與機場決定");
  });
  it("大霧：能見度不到 1 公里 → warn", () => {
    expect(describeKhhWeather(R("00000KT 0300 FG VV001 12/12 Q1020"), NOW).impact).toBe("warn");
  });
  it("BECMG／TEMPO 之後（預報）不算現在", () => {
    expect(describeKhhWeather(R("20004KT 9999 FEW020 23/15 Q1021 TEMPO 3000 +TSRA BKN005CB"), NOW).impact).toBe("ok");
  });
  it("英文版沒有漢字", () => {
    const w = describeKhhWeather(R("09030G45KT 2000 +TSRA BKN008CB 26/25 Q0990"), NOW, "en");
    expect(`${w.sentence}${w.impactText}${w.parts.join("")}`).not.toMatch(/\p{Script=Han}/u);
  });
});
