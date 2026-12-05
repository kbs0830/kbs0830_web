"use client";

import { useSyncExternalStore } from "react";

// /radar/live 的「彈出小視窗」（2026-12-01，新技術第四輪 B2）：Document Picture-in-Picture 開一個永遠在最上層的小視窗，
// 裡面放 <iframe src="/radar/live">，邊做別的事邊看雷達。
// 為什麼放 iframe、不把畫面搬過去：搬過去的 DOM 不在 React 的根底下（事件收不到）、requestAnimationFrame／ResizeObserver 要換成小視窗那份，
// 原分頁切到背景時 rAF 會停、畫面就不動了；iframe 是獨立的一頁，跟著小視窗自己的可見狀態跑。代價：next.config.ts 這一頁放行同網域嵌入。
// 只有桌機 Chrome／Edge 有這個 API（Android、Safari、Firefox 沒有）→ 不顯示按鈕。小視窗裡那份（iframe）也不顯示。
// 平常看不到：滑鼠移到畫面上（或用鍵盤 Tab 到）才淡入——這頁是 OBS 直播來源，直播畫面上不能多一顆按鈕。
type DocumentPip = { window: Window | null; requestWindow(o: { width: number; height: number }): Promise<Window> };
const pipApi = () => (window as unknown as { documentPictureInPicture?: DocumentPip }).documentPictureInPicture;
const subscribe = () => () => {};
const canPip = () => !!pipApi() && window.self === window.top;

export default function RadarPipButton({ bg }: { bg: string }) {
  const ok = useSyncExternalStore(subscribe, canPip, () => false);
  if (!ok) return null;

  async function open() {
    const api = pipApi();
    if (!api) return;
    if (api.window) return api.window.focus(); // 已經開著：叫到前面就好
    try {
      // 16:9。整個畫面用 svh 等比縮放（字級 100svh/54），640×360 實測標題、右欄、看板都讀得到；小視窗可以自己拉大
      const pip = await api.requestWindow({ width: 640, height: 360 });
      pip.document.title = document.title;
      const style = pip.document.createElement("style");
      style.textContent = `html,body{margin:0;height:100%;background:${bg}}iframe{display:block;width:100%;height:100%;border:0}`;
      const frame = pip.document.createElement("iframe");
      frame.src = `${location.origin}/radar/live`;
      frame.title = "即時飛機雷達 · Live Radar";
      pip.document.head.append(style);
      pip.document.body.append(frame);
    } catch {
      // 使用者關掉了權限提示、或瀏覽器不准（沒有使用者手勢）：維持原樣就好
    }
  }

  return (
    <button
      type="button"
      data-track="radar-pip"
      onClick={() => void open()}
      title="彈出成永遠在最上層的小視窗（Chrome／Edge 桌機版）"
      className="absolute right-[2.4em] top-[0.35em] z-10 rounded-full border px-[0.9em] py-[0.25em] font-mono tracking-[0.12em] opacity-0 transition-opacity duration-300 group-hover/live:opacity-100 focus-visible:opacity-100 outline-hidden focus-visible:ring-1 focus-visible:ring-current"
      style={{ fontSize: "0.75em", borderColor: "rgba(138,160,181,0.35)", color: "rgba(232,240,248,0.85)", background: "rgba(11,22,32,0.7)" }}
    >
      ⧉ 小視窗 · Pop out
    </button>
  );
}
