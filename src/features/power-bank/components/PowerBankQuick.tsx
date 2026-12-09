import { CHECKED, QUICK, SRC } from "@/features/power-bank/lib/rules";
import { MARK } from "@/features/power-bank/components/marks";

// 常見情境速查（Server Component）：一行一個答案，每行有官方出處。整張表在 HTML 裡，不用 JS、搜尋引擎讀得到
const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";

// 速查的短標籤（左欄只有 5 個全形字寬，「先問航空公司」會折行）
const QUICK_MARK = { ok: "可以帶", ask: "要注意", banned: "不能帶" } as const;
const QUICK_MARK_JA = { ok: "持込可", ask: "要注意", banned: "持込不可" } as const;

export default function PowerBankQuick({ locale = "zh-Hant" }: { locale?: "zh-Hant" | "ja" }) {
  const ja = locale === "ja";
  return (
    <section aria-labelledby="pb-quick" className="space-y-3">
      <h2 id="pb-quick" className="text-base font-normal text-(--text) tracking-wide">
        {ja ? "よくあるケース：持ち込める？" : "常見情境：能不能帶"}
      </h2>
      <ul className="divide-y divide-(--border) border-y border-(--border)">
        {QUICK.map((q) => (
          <li key={q.id} id={`q-${q.id}`} className="py-3 sm:flex sm:gap-4">
            <div className="flex items-baseline gap-3 sm:w-64 sm:shrink-0">
              <span className={`w-20 shrink-0 text-[13px] font-mono ${MARK[q.level].cls}`}>
                {MARK[q.level].sym} {ja ? QUICK_MARK_JA[q.level] : QUICK_MARK[q.level]}
              </span>
              <span className="text-sm text-(--text) min-w-0">{ja ? q.ja : q.zh}</span>
            </div>
            <p className="mt-1 sm:mt-0 text-sm font-light text-(--muted) leading-relaxed text-pretty">
              {ja ? q.ansJa : q.ansZh}{" "}
              <a href={SRC[q.src].url} target="_blank" rel="noopener noreferrer" className={`${link} text-xs`}>
                {ja ? "出典" : "出處"}
              </a>
            </p>
          </li>
        ))}
      </ul>
      <p className="text-xs text-(--muted) font-light">{ja ? `公式ページで確認した日：${CHECKED}` : `官方頁面查證日：${CHECKED}`}</p>
    </section>
  );
}
