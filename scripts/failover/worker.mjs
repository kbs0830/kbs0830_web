// Cloudflare Worker 進入點（原型，還沒部署）。邏輯全在 core.mjs，這裡只接 Cloudflare 的 fetch 與環境變數。
// 部署用 wrangler（見 wrangler.toml 與 docs/failover-design.md「上線步驟」）。
import { createHandler } from "./core.mjs";

let handler;

export default {
  async fetch(request, env) {
    // PAGES_ORIGIN：備份的 Pages 網址，例如 https://kbs0830-failover.pages.dev（wrangler.toml 的 [vars]）
    handler ??= createHandler({
      // 原站：照原樣往下送（Cloudflare 會走 Tunnel 到桌機；快取規則照常生效）。
      fetchOrigin: (req, signal) => fetch(req, { signal }),
      fetchBackup: (path) => {
        // 第二道防線：解析後的主機必須還是 Pages（core.backupPath 已把開頭斜線收成一個，這裡防未來有人改壞）
        const base = new URL(env.PAGES_ORIGIN);
        const target = new URL(path, base);
        if (target.origin !== base.origin) return Promise.resolve(new Response("bad path", { status: 400 }));
        return fetch(target, { redirect: "manual", headers: { Accept: "*/*" } });
      },
      now: () => Date.now(),
    });
    try {
      return await handler(request, env);
    } catch {
      // 這個 Worker 自己出錯：退回「當作沒有 Worker」，直接問原站（Worker 絕對不能讓正常的網站變不能用）
      return fetch(request);
    }
  },
};
