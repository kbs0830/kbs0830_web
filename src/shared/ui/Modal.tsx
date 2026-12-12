"use client";

import { useEffect, useEffectEvent, useRef, type ReactNode, type RefObject } from "react";
import { afterPaint } from "@/shared/client/after-paint";

// 原生 <dialog> + showModal()：focus 鎖在對話框內、Esc 關閉、背景遮罩（::backdrop）
// 都由瀏覽器處理，取代原本 framer AnimatePresence + 手刻遮罩/Escape 監聽。
// 進出場動畫在 globals.css 的 dialog.modal（@starting-style + allow-discrete）。
//
// 宣告式打開（2026-12-01，新技術第五輪 B1）：給 id 之後，<button command="show-modal" commandfor={id}> 不用 JS 就能打開。
// 在 A21s 這種慢手機上，JS 還沒載完（還沒水合）就按也打得開；水合後 React 的狀態要跟上，所以：
//   1. 水合時發現對話框已經開著（水合前被按鈕打開）→ 呼叫 onOpen 把狀態設成開
//   2. 水合後按鈕觸發的 command 事件（瀏覽器打開前會先發給 dialog）→ 同樣呼叫 onOpen
// 而且第 1 種情況下 open 還是 false 的那一次，不能照「open=false 就 close()」把它關掉。
//
// paintFirst：打開、關閉都等「這一格畫出來」才真的 showModal()／close()（2026-12-12，手機 INP；目前只有 QuickJump 開）：
// showModal() 讓對話框以外整頁變 inert、close() 再解除，兩次都是整頁重算樣式（首頁 1174 個元素、文章頁 4000 個）。
// 原本這段就在點擊的同一個 task 裡，正式站量（390px、CPU ×4）：搜尋鈕 312ms、Ctrl+K 312ms、點外面關 336ms，
// 訪客回報的搜尋鈕 624ms、點外面關 448ms 也是它。現在：
//   - 水合後的 command 按鈕：取消瀏覽器的同步打開（command 事件可以 preventDefault），改成通知 React，畫完下一格才 showModal()
//   - Esc、點外面（closedby="any"）：取消 cancel 事件、先加 data-closing 讓退場動畫這一格就開始（globals.css 的 dialog.modal），畫完才 close()
// 重算本身還是要做，但不再擋住按下去的那一格。水合前（沒有監聽器）照舊由瀏覽器同步打開。
// 為什麼不是預設：子元件的 effect 比父元件先跑，原本「父元件在 open 的 effect 裡 focus 對話框裡的東西」（TerminalMode）
// 會變成 focus 一個還沒打開的對話框（失敗），之後 showModal() 改 focus 第一個可聚焦元素。要開的話先確認焦點寫法。
type Pending = (() => void) | null;

function schedule(pending: RefObject<Pending>, fn: () => void) {
  pending.current?.();
  pending.current = afterPaint(() => {
    pending.current = null;
    fn();
  });
}

function cancelPending(pending: RefObject<Pending>) {
  pending.current?.();
  pending.current = null;
}

/**
 * 畫完這一格才 showModal()。在那之前就按了鍵（Ctrl+K 之後馬上打字），那一鍵當場打開：
 * keydown 裡焦點換到輸入框，這一鍵的字會跟著進輸入框，不會掉字
 */
function openSoon(pending: RefObject<Pending>, dialog: HTMLDialogElement) {
  const open = () => {
    if (!dialog.open) dialog.showModal();
  };
  const onKey = () => {
    cancelPending(pending);
    open();
  };
  cancelPending(pending);
  window.addEventListener("keydown", onKey, { capture: true });
  const cancel = afterPaint(() => {
    pending.current = null;
    window.removeEventListener("keydown", onKey, { capture: true });
    open();
  });
  pending.current = () => {
    cancel();
    window.removeEventListener("keydown", onKey, { capture: true });
  };
}

/** 退場動畫先開始（data-closing：只改對話框自己的樣式，很便宜），畫完這一格才 close()（整頁解除 inert） */
function closeSoon(pending: RefObject<Pending>, dialog: HTMLDialogElement) {
  dialog.setAttribute("data-closing", "");
  schedule(pending, () => {
    dialog.close();
    dialog.removeAttribute("data-closing");
  });
}

export default function Modal({
  open,
  onClose,
  onOpen,
  id,
  label,
  className = "",
  paintFirst = false,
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
  /** 先畫這一格、下一個 task 才 showModal()／close()（見上面）；焦點交給 showModal() 找第一個可聚焦元素 */
  paintFirst?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  // 水合前就被原生打開、React 狀態還沒跟上的這段期間
  const openedNatively = useRef(false);
  // 排好、還沒執行的 showModal()／close()（新的一個會取消舊的）
  const pending = useRef<Pending>(null);
  /** 有 onOpen 才接手 command 按鈕（不然取消了瀏覽器的打開，就沒人打開了） */
  const notifyOpen = useEffectEvent(() => {
    if (!onOpen) return false;
    onOpen();
    return true;
  });
  const deferred = useEffectEvent(() => paintFirst);

  // 要寫在下面那個 effect 前面：同一次 commit 的 effect 照宣告順序跑，這裡先把 openedNatively 設好
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const onCommand = (e: Event) => {
      if ((e as Event & { command?: string }).command !== "show-modal") return;
      if (deferred() && !dialog.open) {
        if (notifyOpen()) e.preventDefault();
      } else notifyOpen();
    };
    // Esc、點外面：瀏覽器先發 cancel（有使用者操作時可以取消）。取消不了的（例：沒有使用者操作）照舊同步關
    const onCancel = (e: Event) => {
      if (!deferred() || !e.cancelable) return;
      e.preventDefault();
      closeSoon(pending, dialog);
    };
    dialog.addEventListener("command", onCommand);
    dialog.addEventListener("cancel", onCancel);
    if (dialog.open) {
      openedNatively.current = true;
      notifyOpen();
    }
    return () => {
      dialog.removeEventListener("command", onCommand);
      dialog.removeEventListener("cancel", onCancel);
      cancelPending(pending);
    };
  }, []);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open) {
      openedNatively.current = false;
      cancelPending(pending); // 關到一半又打開：不關了
      dialog.removeAttribute("data-closing");
      if (dialog.open) return;
      if (paintFirst) openSoon(pending, dialog);
      else dialog.showModal();
    } else if (dialog.open && !openedNatively.current) {
      if (paintFirst) closeSoon(pending, dialog);
      else dialog.close();
    } else cancelPending(pending); // 還沒 showModal 就又關掉
  }, [open, paintFirst]);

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
      onClose={(e) => {
        openedNatively.current = false;
        e.currentTarget.removeAttribute("data-closing");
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
