import { describe, expect, it } from "vitest";
import { RENT_DEFAULTS, calcRent } from "./rent-cost";
import { toRomaji } from "@/features/kanji-jp/lib/romaji";
import { SAMPLE_TASK_XML, describeDuration, durationSeconds, parseXml, readTask } from "@/features/csp/lib/task-xml";

describe("rent-cost", () => {
  it("預設值的加總（手算：6+6+6.6+3.15+1.5+2+3.15+6.3 萬）", () => {
    const r = calcRent(RENT_DEFAULTS);
    const by = Object.fromEntries(r.lines.map((l) => [l.id, l.amount]));
    expect(by.deposit).toBe(60000);
    expect(by.key).toBe(60000);
    expect(by.agent).toBe(66000); // 60000 × 1 × 1.1
    expect(by.guarantor).toBe(31500); // (60000+3000) × 50%
    expect(by.first).toBe(31500); // 63000 × 15/30
    expect(by.next).toBe(63000);
    expect(r.total).toBe(347000);
    expect(r.monthly).toBe(63000);
    expect(r.multiple).toBeCloseTo(5.783, 2);
  });
  it("仲介手数料：0.5 個月（稅前）以內只是 info；超過 0.5 要有承諾（warn）；超過 1 個月就是違反上限（no）", () => {
    const lvl = (agent: number) => calcRent({ ...RENT_DEFAULTS, agent }).flags[0].level;
    expect(lvl(0.5)).toBe("info");
    expect(lvl(0)).toBe("info");
    expect(lvl(0.51)).toBe("warn");
    expect(lvl(1)).toBe("warn");
    expect(lvl(1.01)).toBe("no");
  });
  it("0.5 個月含稅 = 0.55 個月", () => {
    expect(calcRent({ ...RENT_DEFAULTS, rent: 100000, agent: 0.5 }).lines.find((l) => l.id === "agent")!.amount).toBe(55000);
  });
  it("入住日數：0 表示當月不收；超過當月天數會被截到整月", () => {
    const base = { ...RENT_DEFAULTS, rent: 60000, fee: 0 };
    expect(calcRent({ ...base, moveInDays: 0 }).lines.find((l) => l.id === "first")!.amount).toBe(0);
    expect(calcRent({ ...base, moveInDays: 99, daysInMonth: 30 }).lines.find((l) => l.id === "first")!.amount).toBe(60000);
  });
  it("月租 0 時倍數是 null，不會除以 0", () => {
    expect(calcRent({ ...RENT_DEFAULTS, rent: 0 }).multiple).toBeNull();
  });
});

describe("romaji", () => {
  const ok = (s: string) => {
    const r = toRomaji(s);
    if (!r.ok) throw new Error(r.error);
    return r;
  };
  it("基本：やまだ たろう", () => {
    const r = ok("やまだ たろう");
    expect(r.passport).toBe("YAMADA TARO");
    expect(r.hepburn).toBe("Yamada Tarō");
    expect(r.kunrei).toBe("Yamada Tarô");
  });
  it("外務省的例子：撥音在 B、M、P 前寫 M", () => {
    expect(ok("なんば").passport).toBe("NAMBA");
    expect(ok("ほんま").passport).toBe("HOMMA");
    expect(ok("さんぺい").passport).toBe("SAMPEI");
    expect(ok("ほんだ").passport).toBe("HONDA");
  });
  it("外務省的例子：促音重複子音、ち 前面寫 T", () => {
    expect(ok("はっとり").passport).toBe("HATTORI");
    expect(ok("きっかわ").passport).toBe("KIKKAWA");
    expect(ok("はっちょう").passport).toBe("HATCHO");
    expect(ok("ほっち").passport).toBe("HOTCHI");
  });
  it("外務省的例子：長音不寫（伊藤 ITO、大野 ONO）；標準ヘボン用 macron、訓令式用 circumflex", () => {
    expect(ok("いとう").passport).toBe("ITO");
    expect(ok("おおの").passport).toBe("ONO");
    expect(ok("ゆうき").passport).toBe("YUKI");
    expect(ok("いとう").hepburn).toBe("Itō");
    expect(ok("おおの").hepburn).toBe("Ōno");
    expect(ok("いとう").kunrei).toBe("Itô");
  });
  it("い 接 い 不是長音；えい 也不是", () => {
    expect(ok("みいな").hepburn).toBe("Miina");
    expect(ok("けいこ").hepburn).toBe("Keiko");
  });
  it("訓令式的不同寫法", () => {
    expect(ok("しんじ").kunrei).toBe("Sinzi");
    expect(ok("ちふゆ").kunrei).toBe("Tihuyu");
    expect(ok("しゅんいち").kunrei).toBe("Syun'iti");
    expect(ok("しんじ").hepburn).toBe("Shinji");
    expect(ok("しゅんいち").passport).toBe("SHUNICHI");
  });
  it("ん 後面接母音：標準ヘボン、訓令式加撇號", () => {
    expect(ok("かんいち").hepburn).toBe("Kan'ichi");
    expect(ok("かんいち").passport).toBe("KANICHI");
  });
  it("片假名、長音符號", () => {
    expect(ok("タロウ").passport).toBe("TARO");
    const r = ok("ルーシー");
    expect(r.passport).toBe("RUSHI");
    expect(r.hepburn).toBe("Rūshī");
  });
  it("姓名用空白或「・」分開，每個詞各自首字大寫", () => {
    expect(ok("やまだ・はなこ").hepburn).toBe("Yamada Hanako");
  });
  it("錯誤：空白、漢字、不是假名、孤立的っ、開頭的ー", () => {
    expect(toRomaji("  ").ok).toBe(false);
    const k = toRomaji("山田");
    expect(k.ok).toBe(false);
    expect(!k.ok && k.error).toContain("漢字");
    expect(toRomaji("abc").ok).toBe(false);
    expect(toRomaji("あっ").ok).toBe(false);
    expect(toRomaji("っあ").ok).toBe(false);
    expect(toRomaji("ーあ").ok).toBe(false);
    expect(toRomaji("ゃ").ok).toBe(false);
  });
});

describe("task-xml：XML 解析", () => {
  it("解析元素、屬性、文字、實體、註解", () => {
    const r = parseXml(`<?xml version="1.0"?><!-- c --><A x="1" y='2'><B>a &amp; b &lt;c&gt;</B><C/></A>`);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.root.attrs).toEqual({ x: "1", y: "2" });
    expect(r.root.children[0].text).toBe("a & b <c>");
    expect(r.root.children[1].name).toBe("C");
  });
  it("錯誤：標籤對不上、被截斷、不是 XML", () => {
    expect(parseXml("<Task><a></Task>").ok).toBe(false);
    expect(parseXml("<Task><a>").ok).toBe(false);
    expect(parseXml("hello").ok).toBe(false);
    expect(parseXml("").ok).toBe(false);
  });
  it("時間長度", () => {
    expect(describeDuration("PT72H")).toBe("72 小時");
    expect(describeDuration("PT0S")).toBe("0 秒");
    expect(describeDuration("P1DT12H")).toBe("1 天 12 小時");
    expect(describeDuration("PT30S")).toBe("30 秒");
    expect(describeDuration("hello")).toBeNull();
    expect(describeDuration("P")).toBeNull();
    expect(durationSeconds("PT72H")).toBe(259200);
    expect(durationSeconds("P1D")).toBe(86400);
    expect(durationSeconds("P1M")).toBeNull();
  });
});

describe("task-xml：解讀", () => {
  const read = (x: string) => {
    const r = readTask(x);
    if (!r.ok) throw new Error(r.error);
    return r.report;
  };
  it("範例：觸發、身分、動作、設定", () => {
    const r = read(SAMPLE_TASK_XML);
    expect(r.name).toBe("\\MyWebServer");
    expect(r.triggers).toHaveLength(2);
    expect(r.triggers[0].title).toContain("開機");
    expect(r.triggers[0].lines).toContain("延遲 30 秒 才執行");
    expect(r.triggers[1].title).toBe("每天 03:00");
    expect(r.runAs[0]).toContain("SYSTEM");
    expect(r.runAs.join()).toContain("最高權限");
    expect(r.actions[0].lines[0]).toBe("程式：node");
    expect(r.settings.join()).toContain("72 小時");
  });
  it("範例會標出：72 小時上限、電池、Command 不是絕對路徑、沒有 -ExecutionPolicy 不誤報", () => {
    const flags = read(SAMPLE_TASK_XML).flags.map((f) => f.text);
    expect(flags.some((t) => t.includes("PT72H"))).toBe(true);
    expect(flags.some((t) => t.includes("電池"))).toBe(true);
    expect(flags.some((t) => t.includes("不是絕對路徑"))).toBe(true);
    expect(flags.some((t) => t.includes("-ExecutionPolicy"))).toBe(false);
  });
  it("沒寫 ExecutionTimeLimit：預設 72 小時；PT0S 是不限時間", () => {
    const base = (settings: string) => `<Task><Settings>${settings}</Settings></Task>`;
    expect(read(base("")).flags.some((f) => f.text.includes("沒有寫 ExecutionTimeLimit"))).toBe(true);
    const zero = read(base("<ExecutionTimeLimit>PT0S</ExecutionTimeLimit>"));
    expect(zero.flags.some((f) => f.level === "info" && f.text.includes("不限時間"))).toBe(true);
    expect(zero.flags.some((f) => f.level === "warn" && f.text.includes("72"))).toBe(false);
  });
  it("RestartOnFailure 的範圍：Interval 1 分鐘～31 天、Count 1～255（微軟文件）", () => {
    const f = (iv: string, c: string) =>
      read(`<Task><Settings><RestartOnFailure><Interval>${iv}</Interval><Count>${c}</Count></RestartOnFailure></Settings></Task>`).flags.filter((x) => x.level === "no");
    expect(f("PT1M", "3")).toHaveLength(0);
    expect(f("P31D", "255")).toHaveLength(0);
    expect(f("PT30S", "3")).toHaveLength(1);
    expect(f("P32D", "3")).toHaveLength(1);
    expect(f("PT1M", "0")).toHaveLength(1);
    expect(f("PT1M", "256")).toHaveLength(1);
  });
  it("行事曆：每週、每月、每月最後一天", () => {
    const cal = (inner: string) => read(`<Task><Triggers><CalendarTrigger><StartBoundary>2026-01-01T08:00:00</StartBoundary>${inner}</CalendarTrigger></Triggers></Task>`).triggers[0].title;
    expect(cal("<ScheduleByWeek><WeeksInterval>2</WeeksInterval><DaysOfWeek><Monday/><Friday/></DaysOfWeek></ScheduleByWeek>")).toBe("每 2 週的週一、五 08:00");
    expect(cal("<ScheduleByMonth><DaysOfMonth><Day>1</Day><Day>15</Day></DaysOfMonth><Months><January/></Months></ScheduleByMonth>")).toContain("1 日、15 日");
    expect(cal("<ScheduleByMonth><DaysOfMonth><Day>Last</Day></DaysOfMonth></ScheduleByMonth>")).toContain("最後一天");
    expect(cal("<ScheduleByDay><DaysInterval>3</DaysInterval></ScheduleByDay>")).toBe("每 3 天 08:00");
  });
  it("重複：間隔比持續時間長會警告；停用的觸發", () => {
    const r = read(
      `<Task><Triggers><TimeTrigger><StartBoundary>2026-01-01T00:00:00</StartBoundary><Enabled>false</Enabled><Repetition><Interval>PT2H</Interval><Duration>PT1H</Duration></Repetition></TimeTrigger></Triggers></Task>`,
    );
    expect(r.flags.some((f) => f.text.includes("重複不會真的發生"))).toBe(true);
    expect(r.flags.some((f) => f.text.includes("所有觸發條件都停用"))).toBe(true);
    expect(r.triggers[0].disabled).toBe(true);
  });
  it("PowerShell 腳本沒有 -ExecutionPolicy 會提醒；有寫就不提醒", () => {
    const x = (args: string) => read(`<Task><Actions><Exec><Command>C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe</Command><Arguments>${args}</Arguments></Exec></Actions></Task>`).flags.some((f) => f.text.includes("-ExecutionPolicy"));
    expect(x("-File C:\\a.ps1")).toBe(true);
    expect(x("-ExecutionPolicy Bypass -File C:\\a.ps1")).toBe(false);
  });
  it("不是 Task 的 XML、壞掉的 XML 回錯誤", () => {
    expect(readTask("<Foo/>").ok).toBe(false);
    expect(readTask("<Task>").ok).toBe(false);
  });
});
