// 命令列參數的小工具：實機檢查的幾支腳本（phone-check／phone-interact／desktop-check／desktop-interact）共用。

/** `--name 值`。沒有這個旗標、後面沒有值、或後面接的是另一個 `--旗標`，都回 fallback */
export function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  const v = i > 0 ? process.argv[i + 1] : undefined;
  return v && !v.startsWith("--") ? v : fallback;
}

/** 有沒有 `--name` 這個旗標 */
export const flag = (name) => process.argv.includes(`--${name}`);
