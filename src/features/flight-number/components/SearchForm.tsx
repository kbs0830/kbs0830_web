import Form from "next/form";
import type { Route } from "next";

// 班號輸入框（2026-12-10）：GET 表單（?q=），不靠 JavaScript 也能查、網址可以分享；<Form> 有 JS 時改成客戶端導覽（不整頁重載）。
// 英文頁 action 是 /en/tools/flight-number。輸入框 text-base（16px）：iOS Safari 小於 16px 會自動放大頁面。
export default function SearchForm({ en = false, defaultValue = "" }: { en?: boolean; defaultValue?: string }) {
  return (
    <Form action={(en ? "/en/tools/flight-number" : "/tools/flight-number") as Route} className="flex flex-wrap items-end gap-3" role="search">
      <label className="flex flex-col gap-2 text-[11px] text-(--muted) font-mono tracking-wide">
        {en ? "Flight number" : "班號 · Flight number"}
        <input
          name="q"
          type="search"
          enterKeyHint="search"
          defaultValue={defaultValue}
          placeholder="CI110"
          maxLength={40}
          autoCapitalize="characters"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          required
          className="w-48 min-h-11 bg-transparent border border-(--field-border) rounded-sm px-3 py-2 text-base text-(--text) font-mono uppercase placeholder:normal-case focus:outline-hidden focus:border-(--accent)"
        />
      </label>
      <button type="submit" className="mb-px min-h-11 px-5 text-sm border border-(--accent) text-(--accent) rounded-sm hover:bg-(--accent-lt) transition-colors">
        {en ? "Look up" : "查詢"}
      </button>
    </Form>
  );
}
