// @ts-check
// 寫進 logs/ 的文字一律先過這裡（2026-12-13）：金鑰、token、密碼、查詢字串不進 log。CommonJS，不要改成 ESM。
// 跟 shared/tdx/client.ts 同一個政策（只記路徑，不記查詢字串、金鑰、token、Authorization），這裡做成大家共用。
//   - redactPath：對外請求的路徑。去掉 ?查詢字串 與 #；路徑段裡「像金鑰」的長亂碼換成 :secret（Telegram /bot<token>/、有些 API 把 key 放路徑）
//   - redactText：錯誤訊息、stack。網址的查詢字串砍掉、Bearer／Basic、key=／token=／password= 這類參數遮掉
//   - 兩個都會把「環境變數裡名稱像 KEY／TOKEN／SECRET／PASSWORD 的值」原文換成 ***（就算出現在奇怪的地方也蓋掉）

const SECRET_ENV_NAME = /KEY|TOKEN|SECRET|PASSWORD|PASSWD|PASS$|AUTH|CREDENTIAL|DSN|COOKIE|SALT|PRIVATE/i;

/** @type {{ sig: string, values: string[] } | null} */
let envCache = null;

/** 環境變數裡的機密值（長度 ≥ 8 才算，太短的會誤蓋一般字）。環境變數變了（測試）就重算 */
function secretValues() {
  const names = Object.keys(process.env).filter((k) => SECRET_ENV_NAME.test(k));
  const values = names.map((k) => String(process.env[k] ?? "")).filter((v) => v.length >= 8);
  const sig = names.length + ":" + values.reduce((n, v) => n + v.length, 0);
  if (!envCache || envCache.sig !== sig) envCache = { sig, values: [...new Set(values)].sort((a, b) => b.length - a.length) };
  return envCache.values;
}

/** @param {string} s */
function maskEnvSecrets(s) {
  let out = s;
  for (const v of secretValues()) if (out.includes(v)) out = out.split(v).join("***");
  return out;
}

/**
 * 路徑段像金鑰：只有英數與 -_.~:，裡面有一段 ≥ 20 字的連續英數，而且字母、數字交錯 ≥ 3 次（亂碼的特徵）。
 * 一般網址段（currently-playing、AvailableSeatStatusList、gemini-2.5-flash:generateContent、日期 2026-12-13）不會中
 * @param {string} seg
 */
const looksSecret = (seg) => {
  if (seg.length < 20 || !/^[\w.~:-]+$/.test(seg)) return false;
  return seg.split(/[-_.~:]/).some((run) => {
    if (run.length < 20) return false;
    const flips = run.match(/[a-z][0-9]|[0-9][a-z]/gi)?.length ?? 0;
    return flips >= 3;
  });
};

/** 對外請求的路徑：去查詢字串、遮像金鑰的路徑段、最多 200 字 @param {unknown} p */
function redactPath(p) {
  let s = String(p ?? "").split(/[?#]/)[0];
  s = s
    .split("/")
    .map((seg) => {
      // Telegram 的 /bot123456:ABC... 也算
      const bare = seg.startsWith("bot") && seg.includes(":") ? seg.slice(3) : seg;
      return looksSecret(bare) ? ":secret" : seg;
    })
    .join("/");
  s = maskEnvSecrets(s);
  return s.length > 200 ? s.slice(0, 200) + "…" : s;
}

/** 錯誤訊息、stack：網址去查詢字串、遮常見的機密寫法、環境變數的值；最多 max 字 @param {unknown} text @param {number} [max] */
function redactText(text, max = 2000) {
  let s = String(text ?? "");
  s = maskEnvSecrets(s);
  // 網址：只留到路徑（查詢字串整段拿掉）
  s = s.replace(/(\bhttps?:\/\/[^\s?#"'<>]*)\?[^\s#"'<>]*/gi, "$1?…");
  s = s.replace(/\b(Bearer|Basic|token)\s+[\w.~+/=-]{8,}/gi, "$1 ***");
  s = s.replace(/\b([\w-]*(?:key|token|secret|password|passwd|pwd|signature|sig|auth|session|cookie)[\w-]*)(["']?\s*[=:]\s*["']?)[^\s&"',;]+/gi, "$1$2***");
  return s.length > max ? s.slice(0, max) + "…" : s;
}

module.exports = { redactPath, redactText, looksSecret, SECRET_ENV_NAME };
