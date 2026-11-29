// 一次性小工具：授權讓網站讀你頻道的 YouTube Analytics（觀看時間、流量來源、點閱率），refresh token 直接寫進 .env.local。
//
// 事前（只做一次）：
//   1. Google Cloud 主控台 → 同一個專案 → 啟用「YouTube Analytics API」
//   2. 「Google 驗證平台」（OAuth 同意畫面）：使用者類型選「外部」，填 App 名稱、你的信箱；範圍不用加；
//      測試使用者加你自己的 Gmail；最後按「發布應用程式」（⚠️ 留在「測試中」的話 refresh token 7 天就失效）。
//      發布後會顯示「Google 尚未驗證這個應用程式」，只有你自己用，按「進階 → 前往…」即可。
//   3. 憑證 → 建立憑證 → OAuth 用戶端 ID → 應用程式類型選「電腦版應用程式」→ 把用戶端 ID 和密鑰填進 .env.local：
//        YOUTUBE_OAUTH_CLIENT_ID=…   YOUTUBE_OAUTH_CLIENT_SECRET=…
//
// 用法（在桌機上跑，因為授權完 Google 會導回這台的 127.0.0.1）：
//   node scripts/youtube-auth.js
//     → 印出授權網址；用你的 Google 帳號（頻道擁有者）打開、按同意，頁面顯示「授權完成」就好，token 已寫進 .env.local（不會印出來）
//   瀏覽器不在這台電腦（例如從筆電遠端）時，授權完會跳到打不開的 http://127.0.0.1:53682/?code=…，
//     把那整串網址複製下來：node scripts/youtube-auth.js "<那整串網址>"
//
// 只要 yt-analytics.readonly（唯讀）：這把 token 改不了頻道任何東西。

const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");

const envPath = path.join(__dirname, "..", ".env.local");
const PORT = 53682;
const REDIRECT_URI = `http://127.0.0.1:${PORT}/`;
const SCOPE = "https://www.googleapis.com/auth/yt-analytics.readonly";

function readEnv() {
  const env = {};
  if (fs.existsSync(envPath)) {
    for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z_]+)\s*=\s*"?(.*?)"?\s*$/);
      if (m) env[m[1]] = m[2];
    }
  }
  return env;
}

function writeEnvVar(key, value) {
  let lines = fs.existsSync(envPath) ? fs.readFileSync(envPath, "utf8").split(/\r?\n/) : [];
  let found = false;
  lines = lines.map((line) => {
    if (line.startsWith(`${key}=`)) {
      found = true;
      return `${key}=${value}`;
    }
    return line;
  });
  if (!found) lines.push(`${key}=${value}`);
  fs.writeFileSync(envPath, lines.filter((l, i, arr) => l !== "" || i !== arr.length - 1).join("\n") + "\n");
}

async function exchange(code, env) {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: env.YOUTUBE_OAUTH_CLIENT_ID,
      client_secret: env.YOUTUBE_OAUTH_CLIENT_SECRET,
      redirect_uri: REDIRECT_URI,
      grant_type: "authorization_code",
    }),
    signal: AbortSignal.timeout(20_000),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.refresh_token) {
    // 不印整個回應（可能含 token）
    throw new Error(`換 token 失敗：${res.status} ${body.error_description || body.error || "沒有拿到 refresh_token（是不是之前已授權過？到 myaccount.google.com/permissions 移除這個 App 再試一次）"}`);
  }
  writeEnvVar("YOUTUBE_OAUTH_REFRESH_TOKEN", body.refresh_token);
  console.log("\n✅ 授權完成：refresh token 已寫進 .env.local（沒有印在畫面上）。下一步：node scripts/lib/youtube.js");
}

const codeFrom = (arg) => {
  try {
    return new URL(arg).searchParams.get("code") || arg;
  } catch {
    return arg;
  }
};

async function main() {
  const env = readEnv();
  if (!env.YOUTUBE_OAUTH_CLIENT_ID || !env.YOUTUBE_OAUTH_CLIENT_SECRET) {
    console.error("先在 .env.local 填好 YOUTUBE_OAUTH_CLIENT_ID 和 YOUTUBE_OAUTH_CLIENT_SECRET（步驟見這支檔案開頭）。");
    process.exit(1);
  }
  if (process.argv[2]) {
    await exchange(codeFrom(process.argv[2]), env);
    return;
  }
  const authUrl =
    "https://accounts.google.com/o/oauth2/v2/auth?" +
    new URLSearchParams({
      client_id: env.YOUTUBE_OAUTH_CLIENT_ID,
      redirect_uri: REDIRECT_URI,
      response_type: "code",
      scope: SCOPE,
      access_type: "offline",
      prompt: "consent",
    });
  console.log("\n用頻道擁有者的 Google 帳號打開這個網址、按同意：\n\n" + authUrl + "\n");
  console.log("（等待授權，最多 5 分鐘。瀏覽器不在這台電腦的話：授權完把跳轉後那串 http://127.0.0.1:53682/?code=… 網址複製下來，\n 另開視窗執行 node scripts/youtube-auth.js \"<那整串網址>\"）\n");
  await new Promise((resolve, reject) => {
    const server = http
      .createServer(async (req, res) => {
        const u = new URL(req.url || "/", REDIRECT_URI);
        const code = u.searchParams.get("code");
        if (!code) {
          res.writeHead(404).end();
          return;
        }
        try {
          await exchange(code, env);
          res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" }).end("<meta charset=utf-8><p>授權完成，可以關掉這個分頁了。</p>");
          clearTimeout(timer);
          server.close();
          resolve();
        } catch (e) {
          res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" }).end("授權失敗，看終端機訊息。");
          clearTimeout(timer);
          server.close();
          reject(e);
        }
      })
      .listen(PORT, "127.0.0.1");
    const timer = setTimeout(() => {
      server.close();
      reject(new Error("等了 5 分鐘沒有授權，結束。"));
    }, 300_000);
  });
}

main().catch((e) => {
  console.error(e.message || e);
  process.exit(1);
});
