// Cloudflare Worker 進入點（原型，還沒部署）。邏輯全在 core.mjs，備份從私有 Azure Blob 容器讀（azure-blob.mjs，用唯讀 SAS token）。
// 設定（wrangler.toml 的 [vars]＋dashboard 的 Secrets）：
//   AZURE_ACCOUNT、AZURE_CONTAINER（vars，不是機密）；AZURE_READ_SAS（secret，容器層級、只有 Read 權限、有到期日的 SAS token；寫入用的 SAS 絕對不要放在 Worker 上）
import { createHandler } from "./core.mjs";
import { createAzureBackup } from "./azure-blob.mjs";

let handler;

export default {
  async fetch(request, env) {
    handler ??= createHandler({
      // 原站：照原樣往下送（Cloudflare 會走 Tunnel 到桌機；快取規則照常生效）。
      fetchOrigin: (req, signal) => fetch(req, { signal }),
      fetchBackup: createAzureBackup({ account: env.AZURE_ACCOUNT, container: env.AZURE_CONTAINER, sas: env.AZURE_READ_SAS }),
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
