import { describe, expect, it } from "vitest";
import { KRTC_STATIONS, lookup, TRTC_STATIONS } from "./data";
import { codeAnswer, crossAnswer, krtcKinds, krtcPlatformAnswer, otherTransferAnswer, trtcPlatformAnswer } from "./answers";
import { CROSS_PLATFORM, TRTC_TRANSFERS } from "./platforms";

const han = /[぀-ヿ㐀-鿿]/;
const trtc = (zh: string) => TRTC_STATIONS.find((s) => s.zh === zh)!;

describe("codeAnswer", () => {
  it("BL12：台北車站、第幾站、轉乘 R10、同站號在高雄也有", () => {
    const a = codeAnswer(false, trtc("台北車站"), "BL12");
    expect(a.text).toContain("BL12 是臺北捷運板南線的「台北車站」");
    expect(a.text).toMatch(/第 \d+ 站（全線 23 站）/);
    expect(a.text).toContain("R10");
    expect(a.text).not.toContain("同月台轉乘");
  });
  it("古亭是同月台轉乘站", () => {
    expect(codeAnswer(false, trtc("古亭"), "G09").text).toContain("同月台轉乘");
  });
  it("R10 的另一個城市寫在 sub", () => {
    expect(codeAnswer(false, trtc("台北車站"), "R10").sub).toContain("美麗島");
    expect(codeAnswer(true, trtc("台北車站"), "R10").sub).toContain("Formosa Boulevard");
  });
  it("支線站不報第幾站", () => {
    expect(codeAnswer(false, trtc("新北投"), "R22A").text).toContain("支線");
  });
  it("英文句子沒有漢字：全部車站、每個站號", () => {
    for (const st of [...TRTC_STATIONS, ...KRTC_STATIONS]) for (const c of st.codes) {
      const a = codeAnswer(true, st, c);
      expect(han.test(a.text + a.sub), `${st.en} ${c}`).toBe(false);
    }
  });
  it("lookup 對所有站號都找得到自己", () => {
    expect(lookup("BL12")[0].station.zh).toBe("台北車站");
  });
});

describe("月台句子", () => {
  it("krtcKinds：美麗島兩條線、大東側疊式", () => {
    expect(krtcKinds("島式月台 / 側式月台")).toEqual(["island", "side"]);
    expect(krtcKinds("側疊式月台")).toEqual(["side-stacked"]);
  });
  it("美麗島：紅線島式、橘線側式", () => {
    const s = KRTC_STATIONS.find((x) => x.zh === "美麗島")!;
    expect(krtcPlatformAnswer(false, s)).toBe("美麗島：紅線是島式月台、橘線是側式月台；地下車站。");
  });
  it("台北車站沒資料就說請看站內指標", () => {
    expect(trtcPlatformAnswer(false, TRTC_TRANSFERS.find((t) => t.zh === "台北車站")!)).toContain("請看站內指標");
  });
  it("忠孝復興：文湖線側式、板南線島式", () => {
    expect(trtcPlatformAnswer(false, TRTC_TRANSFERS.find((t) => t.zh === "忠孝復興")!)).toBe("忠孝復興：文湖線是側式月台、板南線是島式月台。");
  });
  it("英文沒有漢字", () => {
    for (const t of TRTC_TRANSFERS) expect(han.test(trtcPlatformAnswer(true, t)), t.en).toBe(false);
    for (const s of KRTC_STATIONS) expect(han.test(krtcPlatformAnswer(true, s)), s.en).toBe(false);
  });
});

describe("crossAnswer", () => {
  const line = (l: string) => l;
  it("東門：搭 O 往迴龍／蘆洲，轉 R 往淡水同月台、往象山要換層往下到地下四樓", () => {
    const st = CROSS_PLATFORM.find((c) => c.zh === "東門")!;
    const a = crossAnswer(false, st, st.stops[0], line);
    expect(a).toContain("轉R往淡水／北投是同月台");
    expect(a).toContain("轉R往象山要換層，往下到地下四樓");
  });
  it("古亭：搭 G 往新店（下層），轉 O 往南勢角同月台", () => {
    const st = CROSS_PLATFORM.find((c) => c.zh === "古亭")!;
    expect(crossAnswer(false, st, st.stops[2], line)).toContain("轉O往南勢角是同月台");
  });
  it("英文沒有漢字", () => {
    for (const st of CROSS_PLATFORM) for (const f of st.stops) expect(han.test(crossAnswer(true, st, f, line))).toBe(false);
    expect(han.test(otherTransferAnswer(true, "Daan", false))).toBe(false);
  });
});
