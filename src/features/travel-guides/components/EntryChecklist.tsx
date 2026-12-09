"use client";

import { useLocalStorage } from "@/shared/client/hooks";

// 日本入境懶人包的可勾選清單（2026-12-02）。勾選狀態存在這個瀏覽器的 localStorage（key：japan-entry-checked，id 以空格分隔），不上傳。
export interface ChecklistItem {
  id: string;
  title: string;
  detail: string;
  src: { label: string; url: string }[];
}

const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";

export default function EntryChecklist({ items, en, srcLabel, resetLabel, progress }: { items: ChecklistItem[]; en: boolean; srcLabel: string; resetLabel: string; progress: string }) {
  const [raw, setRaw] = useLocalStorage("japan-entry-checked");
  const done = new Set(raw.split(" ").filter(Boolean));
  const toggle = (id: string) => {
    const next = new Set(done);
    if (!next.delete(id)) next.add(id);
    setRaw([...next].join(" "));
  };
  const count = items.filter((i) => done.has(i.id)).length;
  return (
    <div>
      <p className="text-xs text-(--muted) font-light" aria-live="polite">
        {progress.replace("{n}", String(count)).replace("{total}", String(items.length))}
        {count > 0 && (
          <button type="button" onClick={() => setRaw("")} className="ml-3 inline-flex min-h-11 items-center px-2 text-(--accent) underline underline-offset-4">
            {resetLabel}
          </button>
        )}
      </p>
      <ol className="mt-2 space-y-3">
        {items.map((it, i) => {
          const on = done.has(it.id);
          return (
            <li key={it.id} className="border border-(--border) rounded-sm bg-(--surface)">
              <label className="flex min-h-14 cursor-pointer items-start gap-3 px-4 py-3.5 transition-colors hover:bg-(--accent-lt) has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-(--accent)">
                <input type="checkbox" checked={on} onChange={() => toggle(it.id)} className="mt-0.5 size-6 shrink-0 accent-(--accent)" />
                <span className={`text-sm font-light leading-relaxed text-pretty ${on ? "text-(--muted) line-through decoration-(--border)" : "text-(--text)"}`}>
                  <span className="font-mono text-xs text-(--muted) mr-2">{i + 1}</span>
                  {it.title}
                </span>
              </label>
              {(it.detail || it.src.length > 0) && (
                <div className="px-4 pb-3 pl-12 text-xs text-(--muted) font-light leading-relaxed space-y-1">
                  {it.detail && <p className="text-pretty">{it.detail}</p>}
                  <p>
                    {srcLabel}
                    {it.src.map((s, k) => (
                      <span key={s.url}>
                        {k > 0 && (en ? ", " : "、")}
                        <a href={s.url} target="_blank" rel="noopener noreferrer" className={`${link} inline-block py-3`}>
                          {s.label}
                        </a>
                      </span>
                    ))}
                  </p>
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
