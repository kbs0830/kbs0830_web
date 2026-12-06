import type { ReactNode } from "react";

// 一句話的說明泡泡（TODO O2，2026-11-26）：給新手看不懂的數字、縮寫用，例如雷達的「在線率」「架次」。
// 原生 Popover API＋CSS Anchor Positioning，零 JS：
//   - 點「?」打開、點旁邊或按 Esc 關（popover="auto" 的 light dismiss），鍵盤 Tab 得到、讀屏會唸 aria-label
//   - 支援 anchor positioning 的瀏覽器：泡泡貼在「?」上方，碰到視窗邊緣自己翻到下方（globals.css .hint-pop）
//   - 不支援的瀏覽器：退回瀏覽器預設的置中彈出，一樣看得到內容
// 2026-11-28（TODO Q7）：「?」加 interestfor、泡泡改 popover="hint"——滑鼠移上去、鍵盤 focus、手機長按就自動打開（Chromium 142+，不用寫 JS）；
// 保留 popoverTarget，所以不支援 interestfor 的瀏覽器（還有手機點一下）一樣點得開。popover="hint" 也有 Esc、點旁邊關閉。
// id 由呼叫端給（同一頁要唯一），Server Component 不能用 useId 以外的方式保證唯一。
// 2026-12-03（全站 UI/UX 健檢包 A）：圓圈 14→16px、問號 9→11px（手機 12px，globals.css 的最小字級）；
// 外觀不擴大太多免得搶了旁邊數字的視覺，點擊範圍靠 ::before 往四周擴（原本 26px）。
// 2026-12-07（U5）：往四周各擴 14px（44×44）會蓋到上面那格的數字（Tiles 的數字在「?」正上方 4px），改成左右 10px、上下 6px（連框共 34×30）：
// ≥24px（次要觸控目標），也不蓋到數字與旁邊的字
// React 的型別還不認得 interestfor 這個屬性，用展開傳進去
const interest = (id: string) => ({ interestfor: id }) as Record<string, string>;

// lang="en"：英文頁（2026-12-01 雙語版）的按鈕念「About: …」
export default function Hint({ id, label, children, lang }: { id: string; label: string; children: ReactNode; lang?: "en" | "ja" }) {
  const popId = `hint-${id}`;
  return (
    <>
      <button
        type="button"
        popoverTarget={popId}
        {...interest(popId)}
        aria-label={lang === "en" ? `About: ${label}` : lang === "ja" ? `説明：${label}` : `說明：${label}`}
        className="hint-trigger relative inline-grid place-items-center size-4 ml-1 align-[-2px] rounded-full border border-(--border) text-[11px] leading-none text-(--muted) hover:text-(--accent) hover:border-(--accent) transition-colors cursor-help before:absolute before:-inset-x-2.5 before:-inset-y-1.5 before:content-['']"
      >
        ?
      </button>
      <span popover="hint" id={popId} className="hint-pop">
        {children}
      </span>
    </>
  );
}
