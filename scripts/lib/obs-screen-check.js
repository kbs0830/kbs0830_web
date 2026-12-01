// obs-watch 的「畫面是不是錯誤頁」判斷（2026-12-02）。純邏輯；CommonJS，不要改成 ESM。
// 為什麼：只盯網站狀態會漏掉「OBS 的瀏覽器來源自己卡在錯誤頁」（Cloudflare 502／Chrome 連不上），
// 所以每 2 分鐘從 OBS 抓一張小圖看畫面本身。雷達直播頁是深藍底，錯誤頁是大片白／淺灰底，亮度差很多。
"use strict";
const zlib = require("node:zlib");

/**
 * 門檻怎麼定的（2026-12-02，用 Playwright 在 1280×720 截的實際畫面量）：
 *   正常雷達畫面：平均亮度約 30／255、淺色像素（亮度 > 180）約 0.8%（只有標題、文字、地圖線條）
 *   Chrome 連不上／空白錯誤頁：白底，淺色像素 100%
 *   Cloudflare 502 頁（照它的版面仿製：白底＋淺灰區塊＋深灰字，沒抓到真的那頁）：淺色像素約 99%
 * 判定錯誤頁＝淺色像素比例 ≥ 40%。正常畫面（0.8%）跟錯誤頁（約 99%）差很多，取中間偏正常的一側，
 * 讓「雷達之後改成淺色主題的某一塊面板」也不會誤判，又夠抓到「半個畫面是白的」的載入中間狀態。
 * 數值在 obs-screen-check.test.ts 用實際樣本釘住；改版面（例如直播頁換成淺色底）就要重量。
 */
const LIGHT_LUMA = 180;
const ERROR_LIGHT_RATIO = 0.4;

const PNG_SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/** 解 PNG（8 位元、非交錯、灰階／RGB／RGBA／灰階+alpha／調色盤）；OBS 的 GetSourceScreenshot 回的就是這種。回傳 { width, height, rgb: Uint8Array } */
function decodePng(buf) {
  if (buf.length < 8 || !buf.subarray(0, 8).equals(PNG_SIG)) throw new Error("不是 PNG");
  let pos = 8, width = 0, height = 0, depth = 0, colorType = 0, interlace = 0;
  let palette = null;
  const idat = [];
  while (pos + 8 <= buf.length) {
    const len = buf.readUInt32BE(pos);
    const type = buf.toString("latin1", pos + 4, pos + 8);
    const body = buf.subarray(pos + 8, pos + 8 + len);
    if (type === "IHDR") {
      width = body.readUInt32BE(0); height = body.readUInt32BE(4); depth = body[8]; colorType = body[9]; interlace = body[12];
    } else if (type === "PLTE") palette = body;
    else if (type === "IDAT") idat.push(body);
    else if (type === "IEND") break;
    pos += 12 + len;
  }
  if (depth !== 8 || interlace !== 0) throw new Error(`不支援的 PNG（depth ${depth}, interlace ${interlace}）`);
  const channels = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[colorType];
  if (!channels || !width || !height) throw new Error(`不支援的 PNG colorType ${colorType}`);
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const stride = width * channels;
  if (raw.length < (stride + 1) * height) throw new Error("PNG 資料不完整");
  const cur = new Uint8Array(height * stride);
  for (let y = 0; y < height; y++) {
    const f = raw[y * (stride + 1)];
    const src = y * (stride + 1) + 1, dst = y * stride;
    for (let x = 0; x < stride; x++) {
      const a = x >= channels ? cur[dst + x - channels] : 0;
      const b = y > 0 ? cur[dst - stride + x] : 0;
      const c = x >= channels && y > 0 ? cur[dst - stride + x - channels] : 0;
      let v = raw[src + x];
      if (f === 1) v += a;
      else if (f === 2) v += b;
      else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) {
        const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
        v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      cur[dst + x] = v & 255;
    }
  }
  // 轉成 RGB；有 alpha 的當成疊在黑底上（OBS 透明處＝黑）
  const rgb = new Uint8Array(width * height * 3);
  for (let i = 0; i < width * height; i++) {
    const s = i * channels;
    let r, g, b, a = 255;
    if (colorType === 0) r = g = b = cur[s];
    else if (colorType === 4) { r = g = b = cur[s]; a = cur[s + 1]; }
    else if (colorType === 3) { const k = cur[s] * 3; r = palette[k]; g = palette[k + 1]; b = palette[k + 2]; }
    else { r = cur[s]; g = cur[s + 1]; b = cur[s + 2]; if (colorType === 6) a = cur[s + 3]; }
    rgb[i * 3] = (r * a) / 255; rgb[i * 3 + 1] = (g * a) / 255; rgb[i * 3 + 2] = (b * a) / 255;
  }
  return { width, height, rgb };
}

/** 平均亮度（0–255）與淺色像素比例（0–1） */
function frameStats({ width, height, rgb }) {
  let sum = 0, light = 0;
  const n = width * height;
  for (let i = 0; i < n; i++) {
    const l = 0.2126 * rgb[i * 3] + 0.7152 * rgb[i * 3 + 1] + 0.0722 * rgb[i * 3 + 2];
    sum += l;
    if (l > LIGHT_LUMA) light++;
  }
  return { meanLuma: sum / n, lightRatio: light / n };
}

/** PNG 位元組 → 是不是錯誤頁（decode 失敗就丟例外，呼叫端當「這次看不出來」） */
function analyzePng(buf) {
  const stats = frameStats(decodePng(buf));
  return { ...stats, isError: stats.lightRatio >= ERROR_LIGHT_RATIO };
}

/**
 * 畫面檢查的狀態機：每次檢查呼叫 observe(isError)，回 "ok"｜"refresh"｜"alert"。
 * 錯誤頁 → 刷新（最多連續 maxRefresh 次）；刷了 maxRefresh 次還是錯誤頁 → "alert"（只在剛達到時回一次，之後回 "wait"）；
 * 一旦畫面正常就全部歸零。呼叫端在回 "refresh" 之後把下次檢查提前（見 obs-watch.js）。
 */
function createScreenTracker({ maxRefresh = 3 } = {}) {
  let refreshes = 0;
  let alerted = false;
  return {
    observe(isError) {
      if (!isError) { refreshes = 0; alerted = false; return "ok"; }
      if (refreshes < maxRefresh) { refreshes++; return "refresh"; }
      if (!alerted) { alerted = true; return "alert"; }
      return "wait";
    },
    get refreshes() { return refreshes; },
  };
}

module.exports = { decodePng, frameStats, analyzePng, createScreenTracker, LIGHT_LUMA, ERROR_LIGHT_RATIO };
