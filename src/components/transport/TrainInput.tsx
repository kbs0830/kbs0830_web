"use client";

import { fieldLabel } from "@/components/transport/ChoiceGroup";

// 車次輸入（2026-12-03，parts/18.md §10.3）：只收數字、最多 maxLength 位；hint 是呼叫端依目前輸入算出的即時提示
// （格式不對、找不到、今天沒開、建議車次），打字當下就顯示，不用送出。chips：常用或建議的車次，點了直接填入。
export default function TrainInput({
  id,
  label,
  value,
  onChange,
  hint,
  hintTone = "muted",
  chips = [],
  chipsLabel,
  maxLength = 4,
  describedBy,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  hint?: string;
  hintTone?: "muted" | "warn";
  chips?: readonly { value: string; label?: string }[];
  chipsLabel?: string;
  maxLength?: number;
  /** 結果區的 id（螢幕閱讀器讀完輸入框接著讀結果） */
  describedBy?: string;
}) {
  const hintId = `${id}-hint`;
  return (
    <div>
      <label htmlFor={id} className={fieldLabel}>
        {label}
      </label>
      <input
        id={id}
        inputMode="numeric"
        enterKeyHint="search"
        autoComplete="off"
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, maxLength))}
        onFocus={(e) => {
          const el = e.currentTarget;
          setTimeout(() => el.scrollIntoView({ block: "nearest" }), 300);
        }}
        aria-describedby={[hint ? hintId : "", describedBy ?? ""].filter(Boolean).join(" ") || undefined}
        aria-invalid={hintTone === "warn" || undefined}
        className="min-h-12 w-full rounded-sm border border-(--field-border) bg-transparent px-4 py-2 font-mono text-2xl tracking-[0.2em] text-(--text) focus:border-(--accent) focus:outline-hidden"
      />
      {hint && (
        <p id={hintId} className={`mt-1.5 text-xs font-light leading-relaxed ${hintTone === "warn" ? "text-(--warn)" : "text-(--muted)"}`}>
          {hint}
        </p>
      )}
      {chips.length > 0 && (
        <div role="group" aria-label={chipsLabel} className="mt-2 flex flex-wrap gap-1.5">
          {chips.map((c) => (
            <button
              key={c.value}
              type="button"
              aria-pressed={value === c.value}
              data-track="train-chip"
              onClick={() => onChange(c.value)}
              className={`min-h-11 min-w-14 rounded-sm border px-3 text-sm transition-colors ${
                value === c.value ? "border-(--accent) text-(--accent) bg-(--accent-light)" : "border-(--border) text-(--muted) hover:text-(--accent)"
              }`}
            >
              <span className="font-mono">{c.value}</span>
              {c.label && <span className="ml-1.5 text-xs font-light">{c.label}</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
