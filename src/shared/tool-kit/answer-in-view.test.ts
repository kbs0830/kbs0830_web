import { describe, expect, it } from "vitest";
import { answerBarState, answerVisible, BAR_INSET, peekOffset, TOP_INSET } from "@/shared/tool-kit/answer-in-view";

const VH = 844;
const box = (top: number, h: number) => ({ top, bottom: top + h });

describe("answerVisible", () => {
  it("整個在畫面裡＝看得到", () => expect(answerVisible(box(200, 120), VH)).toBe(true));
  it("在導覽列後面只露一條邊＝看不到", () => expect(answerVisible(box(-300, TOP_INSET + 300 + 10), VH)).toBe(false));
  it("被底部摘要列壓住＝看不到", () => expect(answerVisible(box(VH - BAR_INSET - 10, 200), VH)).toBe(false));
  it("很矮的一行字整行露出就算", () => expect(answerVisible(box(300, 24), VH)).toBe(true));
  it("結論卡開頭捲出去、下半部還在畫面上＝看不到（結論句在開頭）", () => expect(answerVisible(box(-150, 500), VH)).toBe(false));
});

describe("answerBarState", () => {
  it("below：明細在畫面下方才浮，捲過去（在上方）不浮", () => {
    expect(answerBarState("below", box(1200, 400), null, VH)).toBe(true);
    expect(answerBarState("below", box(400, 400), null, VH)).toBe(false);
    expect(answerBarState("below", box(-900, 400), null, VH)).toBe(false);
  });
  it("away：輸入在畫面內、結論在上方捲出去了＝浮", () => {
    expect(answerBarState("away", box(-400, 300), box(100, 600), VH)).toBe(true);
  });
  it("away：結論在畫面內＝不浮", () => {
    expect(answerBarState("away", box(150, 300), box(500, 600), VH)).toBe(false);
  });
  it("away：輸入區也不在畫面內（在讀頁尾）＝不浮", () => {
    expect(answerBarState("away", box(-2000, 300), box(-1500, 600), VH)).toBe(false);
    expect(answerBarState("away", box(-2000, 300), null, VH)).toBe(false);
  });
});

describe("peekOffset", () => {
  it("細節開頭已經在畫面上半部＝不捲", () => expect(peekOffset(300, VH)).toBe(0));
  it("細節開頭在畫面下緣附近＝捲到約 1/3 高", () => expect(peekOffset(800, VH)).toBe(800 - Math.round(VH / 3)));
  it("細節開頭在導覽列後面（上方）＝往回捲", () => expect(peekOffset(-100, VH)).toBeLessThan(0));
});
