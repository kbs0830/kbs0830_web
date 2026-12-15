import { codeAt, prefecture } from "@/shared/japan-map/prefectures";
import { LEVEL_LABEL, REGIONS, type Level } from "@/features/japan-visited/lib/model";

// 用清單標記 47 縣：地圖上的小縣（東京、大阪、香川；手機方塊地圖每格約 35px）不好點時的後備，每顆按鈕 44×44px。
// 照八地方分組；收在 <details> 裡，預設收合（地圖還是主角）。

const SHORT: Record<Level, string> = { 3: "住", 2: "玩", 1: "路", 0: "—" };
const ORDER = [3, 2, 1, 0] as const;

export default function VisitedList({ visits, readOnly, onSet }: { visits: readonly Level[]; readOnly: boolean; onSet: (code: string, lv: Level) => void }) {
  return (
    <details className="mt-6 border-y border-(--border)" data-testid="visited-list">
      <summary className="flex min-h-11 cursor-pointer items-center text-sm font-light text-(--text) hover:text-(--accent)">用清單標記 47 縣（地圖上的小縣比較好點）</summary>
      <div className="pb-4">
        {!readOnly && <p className="mb-2 text-xs font-light text-(--muted)">住＝住過、玩＝玩過、路＝路過、—＝沒去過。</p>}
        {REGIONS.map((r) => (
          <div key={r.key} className="mt-3">
            <h3 className="mb-1 text-xs font-light tracking-wider text-(--muted)">{r.zh}</h3>
            <ul className="divide-y divide-(--border)">
              {r.idx.map((i) => {
                const code = codeAt(i);
                const zh = prefecture(code).zh;
                const lv = visits[i] ?? 0;
                return (
                  <li key={code} className="flex items-center justify-between gap-2 py-1">
                    <span className="text-sm font-light text-(--text)">{zh}</span>
                    {readOnly ? (
                      <span className="text-sm font-light text-(--muted)">{LEVEL_LABEL[lv]}</span>
                    ) : (
                      <span role="group" aria-label={zh} className="flex gap-1">
                        {ORDER.map((k) => (
                          <button
                            key={k}
                            type="button"
                            aria-pressed={lv === k}
                            aria-label={`${zh}：${LEVEL_LABEL[k]}`}
                            onClick={() => onSet(code, k)}
                            className={`h-11 w-11 rounded-sm border text-sm transition-colors ${lv === k ? "border-(--accent) bg-(--accent-light) text-(--accent)" : "border-(--border) text-(--muted) hover:border-(--accent)"}`}
                          >
                            {SHORT[k]}
                          </button>
                        ))}
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </details>
  );
}
