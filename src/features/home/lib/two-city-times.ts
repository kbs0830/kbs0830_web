import { useSyncExternalStore } from "react";

// 高雄、福岡兩地即時時刻，給連絡先底部的航線（ContactRoute）用。
// 原本在 components/sections/HeroTwoCities.tsx（2026-12-09 起首頁區塊在 features/home/components/），也畫在手機封面按鈕上方；2026-11-29 封面那行拿掉（美編建議 2：
// 首頁同一組時刻出現三次——封面、航線、頁尾），hook 搬來這裡。
// 不打 API：時間在瀏覽器算，每 15 秒檢查一次（分鐘變了才重畫）；分頁在背景時不跑。
// server 端先輸出「--:--」，hydration 後才換成真的時間，不會有時區造成的 hydration mismatch。

const fmt = (tz: string) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(Date.now());

const subscribe = (onChange: () => void) => {
  const id = setInterval(() => {
    if (!document.hidden) onChange();
  }, 15_000);
  document.addEventListener("visibilitychange", onChange);
  return () => {
    clearInterval(id);
    document.removeEventListener("visibilitychange", onChange);
  };
};

// 回傳字串（不是物件）：snapshot 要穩定，分鐘沒變就不重畫
const read = () => `${fmt("Asia/Taipei")}|${fmt("Asia/Tokyo")}`;

/** 高雄、福岡現在的時刻（"HH:MM"）。server 端是 "--:--" */
export function useTwoCityTimes(): [string, string] {
  const [kh, fk] = useSyncExternalStore(subscribe, read, () => "--:--|--:--").split("|");
  return [kh, fk];
}
