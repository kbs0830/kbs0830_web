"use client";

import Modal from "@/shared/ui/Modal";

// 取代 window.confirm（2026-12-10）：原生 confirm 會擋住整個分頁、樣式沒辦法跟網站一致，自動化測試也要另外處理 dialog 事件。
// 底層是 <Modal>（原生 <dialog>）：Esc、點外面＝取消，焦點先落在「取消」（要動手的那顆不是預設）。
export default function ConfirmModal({
  open,
  message,
  confirmLabel,
  cancelLabel = "取消",
  onConfirm,
  onCancel,
}: {
  open: boolean;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const btn = "inline-flex min-h-11 items-center rounded border border-(--border) px-4 text-sm hover:bg-(--surface)";
  return (
    <Modal open={open} onClose={onCancel} label={message} className="w-[calc(100%-3rem)] max-w-sm">
      <div className="rounded-sm border border-(--border) bg-(--bg) p-6">
        <p className="mb-5 text-sm text-(--text)">{message}</p>
        <div className="flex justify-end gap-3">
          <button type="button" className={`${btn} text-(--muted)`} onClick={onCancel}>
            {cancelLabel}
          </button>
          <button type="button" className={`${btn} text-(--warn)`} onClick={onConfirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </Modal>
  );
}
