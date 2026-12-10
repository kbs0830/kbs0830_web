// Cloudflare Worker 進入點（原型，還沒部署）。邏輯全在 core.mjs，備份從私有 S3 bucket 讀（s3.mjs，用唯讀金鑰簽名）。
// 設定（wrangler.toml 的 [vars]＋dashboard 的 Secrets）：
//   S3_BUCKET、S3_REGION（vars）；S3_READ_KEY_ID、S3_READ_SECRET（secrets，唯讀 IAM 使用者的金鑰；寫入用的金鑰絕對不要放在 Worker 上）
import { createHandler } from "./core.mjs";
import { createS3Backup } from "./s3.mjs";

let handler;

export default {
  async fetch(request, env) {
    handler ??= createHandler({
      // 原站：照原樣往下送（Cloudflare 會走 Tunnel 到桌機；快取規則照常生效）。
      fetchOrigin: (req, signal) => fetch(req, { signal }),
      fetchBackup: createS3Backup({ bucket: env.S3_BUCKET, region: env.S3_REGION, accessKeyId: env.S3_READ_KEY_ID, secretAccessKey: env.S3_READ_SECRET }),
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
