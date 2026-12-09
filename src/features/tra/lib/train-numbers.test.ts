import { describe, expect, it } from "vitest";
import { readTrainNumber, TRAIN_NUMBER_RULES } from "./train-numbers";

describe("台鐵車次解讀", () => {
  it("自強號：西幹線、東幹線、南迴線", () => {
    expect(readTrainNumber("111")).toMatchObject({ cls: "tze", scope: "西幹線專用", direction: { kind: "odd" } });
    expect(readTrainNumber("278")).toMatchObject({ cls: "tze", direction: { kind: "even" } });
    expect(readTrainNumber("205")).toMatchObject({ scope: "東幹線專用" });
    expect(readTrainNumber("322")).toMatchObject({ scope: "南迴線專用" });
    expect(readTrainNumber("385")).toMatchObject({ scope: "西幹線接南迴線，往花東" });
  });
  it("莒光號", () => {
    expect(readTrainNumber("511")).toMatchObject({ cls: "chu", scope: "西幹線專用" });
    expect(readTrainNumber("716")).toMatchObject({ cls: "chu", scope: "南迴線專用" });
    expect(readTrainNumber("593")).toMatchObject({ cls: "chu" });
  });
  it("區間車、區間快車（來源有實例：1006、1038、3005 是區間快，3132 是區間車）", () => {
    expect(readTrainNumber("1006")).toMatchObject({ cls: "fast-local" });
    expect(readTrainNumber("1038")).toMatchObject({ cls: "fast-local" });
    expect(readTrainNumber("3005")).toMatchObject({ cls: "fast-local" });
    expect(readTrainNumber("3132")).toMatchObject({ cls: "local", scope: "南部（斗六—嘉義—屏東間）" });
    expect(readTrainNumber("1006")).toMatchObject({ notes: expect.arrayContaining([expect.stringContaining("例外")]) });
  });
  it("千位 5＝加班車，後三碼照 3 位數看（5208 ＝ 普悠瑪首航，208 在東幹線自強號段）", () => {
    expect(readTrainNumber("5208")).toMatchObject({ cls: "extra", scope: expect.stringContaining("東幹線專用") });
  });
  it("1～2 位數是觀光、團體、商務專車", () => {
    expect(readTrainNumber("68")).toMatchObject({ cls: "special", scope: "莒光等級" });
    expect(readTrainNumber("3")).toMatchObject({ cls: "special", scope: "環島線" });
    expect(readTrainNumber("45")).toMatchObject({ cls: "special", scope: null });
  });
  it("原則沒有的號段不亂猜", () => {
    expect(readTrainNumber("6001")).toMatchObject({ cls: "unknown" });
    expect(readTrainNumber("850")).toMatchObject({ cls: "unknown" });
    expect(readTrainNumber("420")).toMatchObject({ cls: "unknown" });
    expect(readTrainNumber("411")).toMatchObject({ cls: "tze" });
  });
  it("輸入處理：次、全形數字、空白、錯誤", () => {
    expect(readTrainNumber(" 408次 ")).toMatchObject({ number: 408 });
    expect(readTrainNumber("１１１")).toMatchObject({ number: 111 });
    expect(readTrainNumber("")).toEqual({ error: "empty" });
    expect(readTrainNumber("abc")).toEqual({ error: "format" });
    expect(readTrainNumber("12345")).toEqual({ error: "format" });
    expect(readTrainNumber("0")).toEqual({ error: "range" });
  });
  it("英文版沒有漢字", () => {
    for (const n of ["111", "511", "1006", "3132", "5208", "68", "6001", "420", "593"]) {
      const r = readTrainNumber(n, true);
      if ("error" in r) throw new Error(n);
      expect(JSON.stringify([r.title, r.scope, r.direction.en, r.notes])).not.toMatch(/\p{Script=Han}/u);
    }
    for (const r of TRAIN_NUMBER_RULES) expect(r.en).not.toMatch(/\p{Script=Han}/u);
  });
});
