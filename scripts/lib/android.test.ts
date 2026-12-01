import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { afterAll, describe, expect, it } from "vitest";

// keepAwake（2026-12-01 使用者：「測試手機要關螢幕，不然烙印」）：測試腳本不管怎麼結束，都要把 stay_on 設回 0、關螢幕、砍掉手機上的備用計時。
// exit handler 要在真的 process 結束時才跑，所以每種情況開一個子 process，用假的 shell 把送給手機的指令記到檔案裡。
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "kbs-keepawake-"));
const child = path.join(dir, "child.mjs");
fs.writeFileSync(
  child,
  `import fs from "node:fs";
import { keepAwake } from ${JSON.stringify(pathToFileURL(path.join(import.meta.dirname, "android.mjs")).href)};
const [log, mode] = process.argv.slice(2);
const shell = (cmd) => { fs.appendFileSync(log, cmd + "\\n"); return cmd.startsWith("nohup") ? "4242\\n" : ""; };
const release = keepAwake(shell, { maxMinutes: 1 });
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
  it("開始時：先放手機上的備用計時（maxMinutes 後自己關），再設 stay_on=7、叫醒螢幕", () => {
    const [timer, stay, wake] = run("normal");
    expect(timer).toMatch(/^nohup sh -c 'sleep 60; settings put global stay_on_while_plugged_in 0; input keyevent KEYCODE_SLEEP' <\/dev\/null >\/dev\/null 2>&1 & echo \$!$/);
    expect(stay).toBe("settings put global stay_on_while_plugged_in 7");
    expect(wake).toBe("input keyevent KEYCODE_WAKEUP");
  });

  it.each(["normal", "throw", "exit", "async", "early"])("%s：結束時 stay_on 設回 0、關螢幕、砍掉計時，而且只做一次", (mode) => {
    const lines = run(mode);
    const after = lines.slice(lines.indexOf("-- running") + 1);
    expect(after).toEqual(["settings put global stay_on_while_plugged_in 0; input keyevent KEYCODE_SLEEP", 'c=$(pgrep -P 4242); kill 4242; [ -n "$c" ] && kill $c; true']);
  });
});
