"use client";

import { useEffect, useEffectEvent, useRef, type ReactNode } from "react";

// 原生 <dialog> + showModal()：focus 鎖在對話框內、Esc 關閉、背景遮罩（::backdrop）
// 都由瀏覽器處理，取代原本 framer AnimatePresence + 手刻遮罩/Escape 監聽。
// 進出場動畫在 globals.css 的 dialog.modal（@starting-style + allow-discrete）。
//
// 宣告式打開（2026-12-01，新技術第五輪 B1）：給 id 之後，<button command="show-modal" commandfor={id}> 不用 JS 就能打開。
// 在 A21s 這種慢手機上，JS 還沒載完（還沒水合）就按也打得開；水合後 React 的狀態要跟上，所以：
//   1. 水合時發現對話框已經開著（水合前被按鈕打開）→ 呼叫 onOpen 把狀態設成開
//   2. 水合後按鈕觸發的 command 事件（瀏覽器打開前會先發給 dialog）→ 同樣呼叫 onOpen
// 而且第 1 種情況下 open 還是 false 的那一次，不能照「open=false 就 close()」把它關掉。
export default function Modal({
  open,
  onClose,
  onOpen,
  id,
  label,
  className = "",
  children,
}: {
  open: boolean;
  onClose: () => void;
  /** 被瀏覽器原生打開時（command 按鈕）通知元件把 open 設成 true */
  onOpen?: () => void;
  /** 給 <button commandfor> 指的 id，整頁唯一 */
  id?: string;
  label: string;
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  // 水合前就被原生打開、React 狀態還沒跟上的這段期間
  const openedNatively = useRef(false);
  const notifyOpen = useEffectEvent(() => onOpen?.());

  // 要寫在下面那個 effect 前面：同一次 commit 的 effect 照宣告順序跑，這裡先把 openedNatively 設好
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const onCommand = (e: Event) => {
      if ((e as Event & { command?: string }).command === "show-modal") notifyOpen();
    };
    dialog.addEventListener("command", onCommand);
    if (dialog.open) {
      openedNatively.current = true;
      notifyOpen();
    }
    return () => dialog.removeEventListener("command", onCommand);
  }, []);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open) {
      openedNatively.current = false;
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open && !openedNatively.current) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      id={id}
      aria-label={label}
      className={`modal ${className}`}
      // 點外面就關（2026-11-30）：交給瀏覽器的 closedby="any"（light dismiss），會觸發 close 事件 → onClose。
      // 原生版會看「按下」跟「放開」是不是都在外面；自己用 onClick 判斷的話，在輸入框按住選字、拖到外面才放開，
      // click 的 target 會變成兩者共同的祖先（dialog 本身），對話框就被關掉了（Ctrl+K 的搜尋框實測會這樣）
      closedby="any"
      onClose={() => {
        openedNatively.current = false;
        onClose();
      }}
      // 不支援 closedby 的瀏覽器才自己判斷：dialog 本身沒有 padding，點到 dialog 元素本身 = 點到外面的遮罩
      onClick={(e) => {
        if (e.target === e.currentTarget && !("closedBy" in e.currentTarget)) onClose();
      }}
    >
      {children}
    </dialog>
  );
}
