import { AIRLINE_LINKS, CATS, CHECKED, ITEMS, SRC, verdict } from "@/features/luggage-rules/lib/rules";
import { DIR_LABEL, VERDICT } from "@/features/luggage-rules/components/marks";

// 全部物品一覽（Server Component，預設收合）：查詢器的同一份資料整張放進 HTML，搜尋引擎讀得到、沒開 JS 也看得到。
// 託運件數與重量只給各航空公司官網連結（數字依票種、航線常改，不抄）
const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";

export function LuggageAll() {
  return (
    <details className="group/all border-y border-(--border)">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 text-sm text-(--text) [&::-webkit-details-marker]:hidden">
        <span>全部 {ITEMS.length} 項一覽（去程／回程）</span>
        <span aria-hidden className="shrink-0 text-(--muted) transition-transform duration-300 ease-(--ease-ma) group-open/all:rotate-45">
          +
        </span>
      </summary>
      <div className="pb-4 space-y-6">
        {CATS.map((c) => (
          <section key={c.id} aria-label={c.zh} className="space-y-2">
            <h3 className="text-xs font-mono text-(--muted) tracking-wide">{c.zh}</h3>
            <ul className="divide-y divide-(--border)">
              {ITEMS.filter((i) => i.cat === c.id).map((it) => (
                <li key={it.id} id={`all-${it.id}`} className="py-3 space-y-1">
                  <p className="text-sm text-(--text)">{it.zh}</p>
                  {(["go", "back"] as const).map((d) => {
                    const a = it[d];
                    const v = VERDICT[verdict(a)];
                    return (
                      <p key={d} className="text-[13px] font-light text-(--muted) leading-relaxed text-pretty">
                        <span className="font-mono text-[11px]">{DIR_LABEL[d].zh}</span>{" "}
                        <span className={v.cls}>
                          {v.sym} {v.zh}
                        </span>
                        ：{a.zh}{" "}
                        <a href={SRC[a.src[0]].url} target="_blank" rel="noopener noreferrer" className={`${link} text-xs`}>
                          出處
                        </a>
                      </p>
                    );
                  })}
                </li>
              ))}
            </ul>
          </section>
        ))}
        <p className="text-xs text-(--muted) font-light">官方頁面查證日：{CHECKED}</p>
      </div>
    </details>
  );
}

export function AirlineLinks() {
  return (
    <section aria-labelledby="lr-airlines" className="space-y-3">
      <h2 id="lr-airlines" className="text-base font-normal text-(--text) tracking-wide">
        託運可以幾件、幾公斤？
      </h2>
      <p className="text-sm font-light text-(--muted) leading-relaxed text-pretty">
        要看買的票種與航線，各家也常改，所以這裡不抄數字，直接看航空公司官網：
      </p>
      <ul className="flex flex-wrap gap-2">
        {AIRLINE_LINKS.map((a) => (
          <li key={a.zh}>
            <a href={a.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center rounded-sm border border-(--border) px-3 text-sm text-(--text) hover:border-(--accent)">
              {a.zh}
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
