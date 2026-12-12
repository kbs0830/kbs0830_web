import CollapsePanel from "@/shared/ui/CollapsePanel";
import { BULKY_STEPS, CATEGORIES, CHECKED, NEW_RULES_FROM, RULES_EFFECTIVE_UNTIL, SRC, SUNSET_TO_MIDNIGHT, WARD_DAYS, type Category } from "@/features/fukuoka-garbage/data/rules";

// 福岡垃圾怎麼丟：Server Component（沒有互動，不需要 client）。分類卡＋粗大ごみ步驟＋「查品項」導向＋新制預告。
const link = "underline underline-offset-4 decoration-(--border) hover:text-(--accent) hover:decoration-(--accent)";

function Card({ c }: { c: Category }) {
  return (
    <li className="flex flex-col rounded-sm border border-(--border) bg-(--surface) p-4" data-testid={`fg-card-${c.id}`}>
      <p className="font-mono text-[11px] tracking-wide text-(--muted)">{c.ja}</p>
      <h3 className="mt-0.5 text-lg font-normal text-(--text)">{c.zh}</h3>
      <p className="mt-2 text-sm font-light leading-relaxed text-(--text) text-pretty">{c.line}</p>
      <dl className="mt-3 space-y-2 border-t border-(--border) pt-3 text-sm">
        {(
          [
            ["頻率", c.freq],
            ["時間", c.time],
            ["袋子", c.bag],
          ] as const
        ).map(([k, v]) => (
          <div key={k} className="flex gap-3">
            <dt className="w-9 shrink-0 text-xs font-light text-(--muted)">{k}</dt>
            <dd className="min-w-0 font-light leading-relaxed text-(--text) text-pretty">{v}</dd>
          </div>
        ))}
      </dl>
      <ul className="mt-3 space-y-1.5 border-t border-(--border) pt-3 text-xs font-light leading-relaxed text-(--muted)">
        {c.notes.map((n) => (
          <li key={n} className="flex gap-2 text-pretty">
            <span aria-hidden className="mt-[0.55em] size-1 shrink-0 rounded-full bg-(--accent) opacity-60" />
            <span>{n}</span>
          </li>
        ))}
      </ul>
      <a href={c.src.url} target="_blank" rel="noopener noreferrer" className={`mt-auto inline-flex min-h-11 items-center pt-3 text-xs text-(--muted) ${link}`}>
        官方頁面：{c.src.label.split("（")[0]}
      </a>
    </li>
  );
}

export default function GarbageGuide() {
  const bulky = CATEGORIES.find((c) => c.id === "bulky")!;
  return (
    <div className="space-y-10">
      <section aria-labelledby="fg-now-h" className="space-y-4" data-testid="fg-now">
        <div className="rounded-sm border border-(--accent) bg-(--accent-light) p-4">
          <h2 id="fg-now-h" className="text-sm font-normal text-(--text)">
            今晚怎麼丟
          </h2>
          <p className="mt-1.5 text-sm font-light leading-relaxed text-(--text) text-pretty">
            收集日當天，日落後到 24 時前拿出去，用福岡市指定袋。可燃每週 2 次，不可燃、空瓶與寶特瓶各每月 1 次；大型垃圾要先預約。
          </p>
        </div>
        <div data-testid="fg-wards">
          <h3 className="text-sm font-normal text-(--text)">我這區星期幾收？</h3>
          <p className="mt-1 text-xs font-light leading-relaxed text-(--muted) text-pretty">收集日依區、町名而定，這頁不編；點你住的區，在官方表格找你的町名那一行。</p>
          <ul className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4">
            {WARD_DAYS.map((w) => (
              <li key={w.ja}>
                <a href={w.url} target="_blank" rel="noopener noreferrer" className="flex min-h-11 items-center justify-center rounded-sm border border-(--border) bg-(--surface) px-2 text-sm text-(--text) hover:border-(--accent) hover:text-(--accent)">
                  {w.zh}
                </a>
              </li>
            ))}
          </ul>
        </div>
        <div data-testid="fg-notice">
          <p className="text-xs font-light leading-relaxed text-(--muted) text-pretty">
            這頁寫的是到 {RULES_EFFECTIVE_UNTIL.replaceAll("-", "/")} 為止的規則；{NEW_RULES_FROM.replaceAll("-", "/")} 起新增「プラスチック」分別。
          </p>
          <CollapsePanel title="2027 新制預告" hint="現行 4 分別會變 5 分別，細節官方還沒寫">
            <p className="text-sm font-light leading-relaxed text-(--text) text-pretty">
              福岡市預告 {NEW_RULES_FROM.replaceAll("-", "/")} 起新增「プラスチック」分別，現行 4 分別會變成 5 分別。新制的品項範圍、收集頻率、指定袋，我讀到的官方頁面沒寫，到時請看官方新版規則。
            </p>
            <a href={SRC.plastic.url} target="_blank" rel="noopener noreferrer" className={`mt-1 inline-flex min-h-11 items-center text-xs text-(--text) ${link}`}>
              官方預告頁
            </a>
          </CollapsePanel>
        </div>
      </section>

      <section aria-labelledby="fg-cats-h" className="space-y-4">
        <div>
          <h2 id="fg-cats-h" className="text-sm font-normal tracking-wide text-(--text)">
            四個分類
          </h2>
          <p className="mt-1 text-xs font-light leading-relaxed text-(--muted) text-pretty">
            共同規則：{SUNSET_TO_MIDNIGHT}；用福岡市指定袋，口綁緊。袋子官網頁面沒寫顏色，所以認袋子上印的分類名稱。
          </p>
        </div>
        <ul className="grid gap-4 sm:grid-cols-2" data-testid="fg-cards">
          {CATEGORIES.map((c) => (
            <Card key={c.id} c={c} />
          ))}
        </ul>
      </section>

      <section aria-labelledby="fg-bulky-h" className="space-y-4" data-testid="fg-bulky">
        <div>
          <p className="font-mono text-[11px] tracking-wide text-(--muted)">{bulky.ja}</p>
          <h2 id="fg-bulky-h" className="mt-0.5 text-lg font-normal text-(--text)">
            {bulky.zh}：怎麼預約
          </h2>
          <p className="mt-1 text-sm font-light leading-relaxed text-(--text) text-pretty">{bulky.line}</p>
        </div>
        <ol className="space-y-0">
          {BULKY_STEPS.map((s, i) => (
            <li key={s.title} className="flex gap-3">
              <div className="flex flex-col items-center">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full border border-(--accent) font-mono text-xs tabular-nums text-(--accent)">{i + 1}</span>
                {i < BULKY_STEPS.length - 1 && <span aria-hidden className="w-px flex-1 bg-(--border)" />}
              </div>
              <div className="min-w-0 pb-5">
                <h3 className="text-sm font-normal text-(--text)">{s.title}</h3>
                <p className="mt-0.5 text-sm font-light leading-relaxed text-(--muted) text-pretty">{s.body}</p>
              </div>
            </li>
          ))}
        </ol>
        <a href={bulky.src.url} target="_blank" rel="noopener noreferrer" className={`inline-flex min-h-11 items-center text-xs text-(--muted) ${link}`}>
          官方頁面：粗大ごみ
        </a>
      </section>

      <section aria-labelledby="fg-find-h" className="rounded-sm border border-(--border) bg-(--surface) p-4" data-testid="fg-find">
        <h2 id="fg-find-h" className="text-sm font-normal tracking-wide text-(--text)">
          查某樣東西怎麼丟
        </h2>
        <p className="mt-1.5 text-sm font-light leading-relaxed text-(--muted) text-pretty">這頁不做品項查詢：官方的品項明細只放在 PDF，沒有開放再利用，我不自己編分類。查品項請用官方這兩個：</p>
        <ul className="mt-2 divide-y divide-(--border) border-y border-(--border)">
          <li>
            <a href={SRC.download.url} target="_blank" rel="noopener noreferrer" className="flex min-h-11 flex-col justify-center py-2 text-sm text-(--text) hover:text-(--accent)">
              家庭垃圾規則手冊（ルールブック）下載
              <span className="text-xs font-light text-(--muted)">有中文版 PDF，品項一覽都在裡面</span>
            </a>
          </li>
          <li>
            <a href={SRC.ai.url} target="_blank" rel="noopener noreferrer" className="flex min-h-11 flex-col justify-center py-2 text-sm text-(--text) hover:text-(--accent)">
              官方 AI「ごみしるべ」（LINE）
              <span className="text-xs font-light text-(--muted)">輸入物品名稱或傳照片，會判斷分類</span>
            </a>
          </li>
        </ul>
        <p className="mt-2 text-xs font-light text-(--muted)">官方頁面查證日：{CHECKED}</p>
      </section>
    </div>
  );
}
