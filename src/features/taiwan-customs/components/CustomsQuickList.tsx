import { CHECKED, QUICK, SRC } from "@/features/taiwan-customs/lib/rules";
import type { Locale } from "@/shared/i18n/config";
import { MARK } from "@/features/taiwan-customs/components/marks";

// 品項速查（Server Component）：常見伴手禮一行一個答案。整張表在 HTML 裡，不用 JS、搜尋引擎讀得到
const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";
const QUICK_MARK = { ok: "可以帶", declare: "要注意", over: "超過限量", banned: "不能帶" } as const;
const QUICK_MARK_JA = { ok: "持込可", declare: "要注意", over: "上限超過", banned: "持込不可" } as const;
const QUICK_MARK_EN = { ok: "Allowed", declare: "Caution", over: "Over limit", banned: "Banned" } as const;

export default function CustomsQuickList({ locale = "zh-Hant" }: { locale?: Locale }) {
  const ja = locale === "ja";
  const en = locale === "en";
  return (
    <section aria-labelledby="customs-quick" className="space-y-3">
      <h2 id="customs-quick" className="text-base font-normal text-(--text) tracking-wide">
        {en ? "Can you bring it? Common souvenirs and everyday items" : ja ? "よくあるお土産：持ち込める？" : "常見伴手禮能不能帶"}
      </h2>
      <ul className="divide-y divide-(--border) border-y border-(--border)">
        {QUICK.map((q) => (
          <li key={q.id} id={`q-${q.id}`} className="py-3 sm:flex sm:gap-4">
            <div className="flex items-baseline gap-3 sm:w-56 sm:shrink-0">
              <span className={`${en ? "w-24" : "w-20"} shrink-0 text-[13px] font-mono ${MARK[q.level].cls}`}>
                {MARK[q.level].sym} {en ? QUICK_MARK_EN[q.level] : ja ? QUICK_MARK_JA[q.level] : QUICK_MARK[q.level]}
              </span>
              <span className="text-sm text-(--text)">{en ? q.en : ja ? q.ja : q.zh}</span>
            </div>
            <p className="mt-1 sm:mt-0 text-sm font-light text-(--muted) leading-relaxed text-pretty">
              {en ? q.ansEn : ja ? q.ansJa : q.ansZh}{" "}
              <a href={en ? (SRC[q.src].enUrl ?? SRC[q.src].url) : SRC[q.src].url} target="_blank" rel="noopener noreferrer" className={`${link} text-xs`}>
                {en ? (SRC[q.src].enUrl ? "Source" : "Source (Chinese)") : ja ? "出典" : "出處"}
              </a>
            </p>
          </li>
        ))}
      </ul>
      <p className="text-xs text-(--muted) font-light">{en ? `Checked against the official pages on ${CHECKED}` : ja ? `台湾の公式ページで確認した日：${CHECKED}` : `官方頁面查證日：${CHECKED}`}</p>
    </section>
  );
}
