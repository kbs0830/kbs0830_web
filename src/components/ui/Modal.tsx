"use client";

import { useEffect, useRef, type ReactNode } from "react";

// 原生 <dialog> + showModal()：focus 鎖在對話框內、Esc 關閉、背景遮罩（::backdrop）
// 都由瀏覽器處理，取代原本 framer AnimatePresence + 手刻遮罩/Escape 監聽。
// 進出場動畫在 globals.css 的 dialog.modal（@starting-style + allow-discrete）。
export default function Modal({
  open,
  onClose,
  label,
  className = "",
  children,
}: {
  open: boolean;
  onClose: () => void;
  label: string;
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-label={label}
      className={`modal ${className}`}
      // 點外面就關（2026-11-30）：交給瀏覽器的 closedby="any"（light dismiss），會觸發 close 事件 → onClose。
      // 原生版會看「按下」跟「放開」是不是都在外面；自己用 onClick 判斷的話，在輸入框按住選字、拖到外面才放開，
      // click 的 target 會變成兩者共同的祖先（dialog 本身），對話框就被關掉了（Ctrl+K 的搜尋框實測會這樣）
      closedby="any"
      onClose={onClose}
      // 不支援 closedby 的瀏覽器才自己判斷：dialog 本身沒有 padding，點到 dialog 元素本身 = 點到外面的遮罩
      onClick={(e) => {
        if (e.target === e.currentTarget && !("closedBy" in e.currentTarget)) onClose();
      }}
    >
      {children}
    </dialog>
  );
}
