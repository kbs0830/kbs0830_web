// 全部手機量測做完、確定不會再用了才跑（2026-12-02）：stay_on 設回 0、關螢幕（AMOLED 一直亮會烙印）。
// 其他腳本預設結束不關螢幕（A21s 有鎖定密碼，關了就要人解鎖）；最後一支也可以直接加 --screen-off。
// 用法：node scripts/phone-done.mjs [--serial <adb 裝置>] [--model SM-A217F]
import { pickDevice } from "./lib/android.mjs";
import { arg, flag } from "./lib/cli.mjs";

const dev = pickDevice({ serial: arg("serial"), model: arg("model", flag("serial") ? undefined : "SM-A217F") });
dev.shell("settings put global stay_on_while_plugged_in 0; input keyevent KEYCODE_SLEEP");
console.log("已把 stay_on 設回 0、關掉螢幕。");
