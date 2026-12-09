// @ts-check
// scripts/versions.js 的純邏輯（2026-12-09）：版本差幾級、解析 winget upgrade 的輸出、npm 別名。

/** "1.2.3"（可帶 v、預發布字尾）→ [1,2,3]；解析不了回 null @param {string} v */
function parse(v) {
  const m = /^v?(\d+)\.(\d+)\.(\d+)/.exec(String(v).trim());
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

/**
 * 目前版本跟最新版差幾級
 * @param {string} cur @param {string} latest
 * @returns {"same" | "patch" | "minor" | "major" | "ahead" | "?"}
 */
function diffLevel(cur, latest) {
  const a = parse(cur);
  const b = parse(latest);
  if (!a || !b) return "?";
  for (let i = 0; i < 3; i++) {
    if (a[i] < b[i]) return /** @type {const} */ (["major", "minor", "patch"])[i];
    if (a[i] > b[i]) return "ahead";
  }
  return "same";
}

/**
 * package.json 的版本寫法 → 真正的套件名（處理 `npm:typescript@^7` 這種別名）
 * @param {string} name @param {string} spec
 */
function realName(name, spec) {
  const m = /^npm:(@?[^@]+)@/.exec(spec);
  return m ? m[1] : name;
}

/**
 * `winget upgrade` 的輸出 → [{name, id, version, available}]。
 * 表頭是中文（顯示寬度跟字元數對不起來），所以不照欄位位置切，從右邊往左抓：來源、可用、版本、識別碼（沒有空白），剩下的是名稱
 * @param {string} text
 */
function parseWinget(text) {
  const out = [];
  // winget 的轉圈圈動畫用 \r 覆寫同一行，所以 \r 也當換行切
  for (const line of text.split(/\r\n|\r|\n/)) {
    const m = /^(.+?)\s+(\S+)\s+(<\s\S+|\S+)\s+(\S+)\s+(winget|msstore)$/.exec(line.trim());
    if (!m || /^-+$/.test(m[2])) continue;
    out.push({ name: m[1].trim(), id: m[2], version: m[3], available: m[4] });
  }
  return out;
}

module.exports = { parse, diffLevel, realName, parseWinget };
