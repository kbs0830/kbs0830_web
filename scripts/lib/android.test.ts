import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { afterAll, describe, expect, it } from "vitest";

// keepAwake（2026-12-01「測試手機要關螢幕，不然烙印」；2026-12-02「量測過程不要關，量完才關，不然我要一直解鎖」）：
// 預設結束時不動螢幕、不動 stay_on、不放計時；加 --screen-off 的那一支不管怎麼結束，都要把 stay_on 設回 0、關螢幕、砍掉手機上的備用計時。
// exit handler 要在真的 process 結束時才跑，所以每種情況開一個子 process，用假的 shell 把送給手機的指令記到檔案裡。
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "kbs-keepawake-"));
const child = path.join(dir, "child.mjs");
fs.writeFileSync(
  child,
  `import fs from "node:fs";
import { keepAwake } from ${JSON.stringify(pathToFileURL(path.join(import.meta.dirname, "android.mjs")).href)};
const [log, mode] = process.argv.slice(2);
const shell = (cmd) => { fs.appendFileSync(log, cmd + "\\n"); return ""; };
const release = keepAwake(shell, { maxMinutes: 1, screenOff: mode !== "default" });
fs.appendFileSync(log, "-- running\\n");
if (mode === "throw") throw new Error("boom");
if (mode === "exit") process.exit(2);
if (mode === "early") { release(); release(); }
if (mode === "async") await new Promise((r) => setTimeout(r, 30));
`,
);

function run(mode: string) {
  const log = path.join(dir, `${mode}.log`);
  fs.rmSync(log, { force: true }); // 同一種情況跑兩次（第一個測試也跑 normal）不要接在舊的後面
  try {
    execFileSync(process.execPath, [child, log, mode], { stdio: "ignore" });
  } catch {} // throw／exit 的情況 exit code 不是 0，照樣看 log
  return fs.readFileSync(log, "utf8").trim().split("\n");
}

afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

describe("keepAwake：測試機的螢幕", () => {
  const KILL = 'for p in $(pgrep -f "^sh -c sleep [0-9]+; [s]ettings put global stay_on_while_plugged_in 0"); do c=$(pgrep -P $p); kill $p; [ -n "$c" ] && kill $c; done; true';
  const OFF = "settings put global stay_on_while_plugged_in 0; input keyevent KEYCODE_SLEEP";
  const timer = (min: number) => `nohup sh -c 'sleep ${min * 60}; ${OFF}' </dev/null >/dev/null 2>&1 &`;

  it("開始時：先砍上一次留下的計時、放新的計時（maxMinutes 後自己關），再設 stay_on=7、叫醒螢幕", () => {
    const lines = run("normal");
    expect(lines.slice(0, lines.indexOf("-- running"))).toEqual([KILL, timer(1), "settings put global stay_on_while_plugged_in 7", "input keyevent KEYCODE_WAKEUP"]);
  });

  it.each(["normal", "throw", "exit", "async", "early"])("%s：結束時 stay_on 設回 0、關螢幕、砍掉計時，而且只做一次", (mode) => {
    const lines = run(mode);
    const after = lines.slice(lines.indexOf("-- running") + 1);
    expect(after).toEqual([KILL, OFF]);
  });

  it("預設（連續量測的每一支）：不放計時、結束時不關螢幕、不動 stay_on", () => {
    const lines = run("default");
    expect(lines.slice(0, lines.indexOf("-- running"))).toEqual([KILL, "settings put global stay_on_while_plugged_in 7", "input keyevent KEYCODE_WAKEUP"]);
    expect(lines.slice(lines.indexOf("-- running") + 1)).toEqual([]);
  });
});
