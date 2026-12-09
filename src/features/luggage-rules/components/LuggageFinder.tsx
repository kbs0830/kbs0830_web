"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CATS, ITEMS, SRC, byId, search, verdict, type Cat, type Dir, type Item } from "@/features/luggage-rules/lib/rules";
import { DIR_LABEL, GATE, VERDICT } from "@/features/luggage-rules/components/marks";

// 台日行李規定速查：選方向（去日本／回台灣）→ 搜尋或點物品 → 結論＋三個關卡（手提、託運、入境）＋一句理由＋出處。
// 全部在瀏覽器篩選、不存輸入；選的物品與方向寫進網址（?i=…&d=back，replaceState），可以傳給同行的人。資料在 features/luggage-rules/lib/rules.ts
const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";
const chip = "min-h-11 px-3 rounded-sm border text-sm shrink-0";
const smooth = (): ScrollBehavior => (matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth");

function Card({ item, dir, onDir }: { item: Item; dir: Dir; onDir: (d: Dir) => void }) {
  const a = item[dir];
  const v = VERDICT[verdict(a)];
  const other: Dir = dir === "go" ? "back" : "go";
  const ov = VERDICT[verdict(item[other])];
  const gates = [
    { k: "cabin", zh: "手提", g: a.cabin },
    { k: "hold", zh: "託運", g: a.hold },
    { k: "entry", zh: DIR_LABEL[dir].entry, g: a.entry },
  ] as const;
  return (
    <div className="border border-(--border) rounded-sm p-4 sm:p-5 space-y-4" data-testid="luggage-card">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-base text-(--text) font-normal">{item.zh}</h3>
        <span className="shrink-0 text-[11px] font-mono text-(--muted) tracking-wide">
          {DIR_LABEL[dir].zh}・{DIR_LABEL[dir].sub}
        </span>
      </div>
      <p className={`text-xl sm:text-2xl font-serif ${v.cls}`} data-testid="luggage-verdict">
        <span aria-hidden>{v.sym} </span>
        {v.zh}
      </p>
      {/* 三個關卡：一眼看到卡在哪一關 */}
      <ol className="grid grid-cols-3 gap-2" aria-label="手提、託運、入境三個關卡">
        {gates.map((x) => (
          <li key={x.k} className="rounded-sm bg-(--surface) px-2 py-2 text-center">
            <span className="block text-[11px] text-(--muted) font-mono tracking-wide">{x.zh}</span>
            <span className={`block text-sm ${GATE[x.g].cls}`}>
              <span aria-hidden>{GATE[x.g].sym} </span>
              {GATE[x.g].zh}
            </span>
          </li>
        ))}
      </ol>
      <p className="text-sm font-light text-(--text) leading-relaxed text-pretty">{a.zh}</p>
      <p className="text-xs font-light text-(--muted) leading-relaxed">
        出處：
        {a.src.map((s, i) => (
          <span key={s}>
            {i > 0 && "、"}
            <a href={SRC[s].url} target="_blank" rel="noopener noreferrer" className={link}>
              {SRC[s].zh}
            </a>
            {SRC[s].published && `（${SRC[s].published}）`}
          </span>
        ))}
      </p>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm font-light">
        <button type="button" onClick={() => onDir(other)} className={`${link} min-h-11`}>
          {DIR_LABEL[other].zh}呢？<span className={`ml-1 ${ov.cls}`}>{ov.sym} {ov.zh}</span>
        </button>
        {item.more && (
          <Link href={item.more} className={`${link} min-h-11 inline-flex items-center`}>
            {item.more === "/tools/power-bank" ? "算行動電源幾 Wh" : item.more === "/tools/taiwan-customs" ? "回台灣免稅額怎麼算" : "日本入境懶人包"}
          </Link>
        )}
      </div>
    </div>
  );
}

export default function LuggageFinder() {
  const p = useSearchParams();
  const [dir, setDir] = useState<Dir>(() => (p.get("d") === "back" ? "back" : "go"));
  const [sel, setSel] = useState<string | null>(() => byId(p.get("i"))?.id ?? null);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<Cat | "all">("all");
  const cardRef = useRef<HTMLDivElement>(null);

  const sync = (next: { dir?: Dir; sel?: string | null }) => {
    const d = next.dir ?? dir;
    const s = next.sel === undefined ? sel : next.sel;
    const u = new URLSearchParams();
    if (s) u.set("i", s);
    if (d === "back") u.set("d", "back");
    const str = u.toString();
    history.replaceState(null, "", str ? `?${str}` : location.pathname);
  };
  const changeDir = (d: Dir) => {
    setDir(d);
    sync({ dir: d });
  };
  const pick = (id: string) => {
    setSel(id);
    sync({ sel: id });
    // 手機上物品清單在結果下面，點了要把結果捲進畫面
    requestAnimationFrame(() => {
      const el = cardRef.current;
      if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ block: "start", behavior: smooth() });
    });
  };

  // 有打字就搜全部（不看分類）；沒打字才看分類
  const list = q.trim() ? search(q) : cat === "all" ? ITEMS : ITEMS.filter((i) => i.cat === cat);
  // 搜到剛好一項就直接顯示答案，不用再點
  const shown = byId(sel) ?? (q.trim() && list.length === 1 ? list[0] : undefined);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-2" role="group" aria-label="方向">
        {(["go", "back"] as const).map((d) => (
          <button
            key={d}
            type="button"
            aria-pressed={dir === d}
            onClick={() => changeDir(d)}
            className={`min-h-14 rounded-sm border px-3 py-2 text-left ${dir === d ? "border-(--accent) bg-(--accent-light) text-(--accent)" : "border-(--border) text-(--muted)"}`}
          >
            <span className="block text-base">{DIR_LABEL[d].zh}</span>
            <span className="block text-[11px] font-mono tracking-wide">
              {DIR_LABEL[d].sub} → {DIR_LABEL[d].entry}
            </span>
          </button>
        ))}
      </div>

      <label className="block">
        <span className="sr-only">搜尋物品</span>
        <input
          type="search"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            if (sel) {
              setSel(null);
              sync({ sel: null });
            }
          }}
          placeholder="搜尋：剪刀、肉乾、芒果、打火機…"
          enterKeyHint="search"
          className="w-full min-h-11 bg-transparent border border-(--border) rounded-sm px-3 py-2 text-base text-(--text) focus:outline-hidden focus:border-(--accent)"
        />
      </label>

      {!q.trim() && (
        <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]" role="group" aria-label="分類">
          {[{ id: "all" as const, zh: "全部" }, ...CATS].map((c) => (
            <button
              key={c.id}
              type="button"
              aria-pressed={cat === c.id}
              onClick={() => setCat(c.id)}
              className={`${chip} ${cat === c.id ? "border-(--accent) text-(--accent)" : "border-(--border) text-(--muted)"}`}
            >
              {c.zh}
            </button>
          ))}
        </div>
      )}

      <div ref={cardRef} className="scroll-mt-20" aria-live="polite">
        {shown ? (
          <Card item={shown} dir={dir} onDir={changeDir} />
        ) : (
          <p className="text-sm font-light text-(--muted)">點下面的物品，看{DIR_LABEL[dir].zh}時能不能帶、要放手提還是託運。</p>
        )}
      </div>

      {list.length === 0 ? (
        <p className="text-sm font-light text-(--muted)" data-testid="luggage-empty">
          找不到「{q.trim()}」。換個說法（例：「水果刀」→「刀」），或看下面的全部一覽；沒列的東西請問航空公司。
        </p>
      ) : (
        <ul className="grid grid-cols-2 sm:grid-cols-3 gap-2" aria-label="物品">
          {list.map((it) => {
            const v = VERDICT[verdict(it[dir])];
            const on = shown?.id === it.id;
            return (
              <li key={it.id}>
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => pick(it.id)}
                  data-item={it.id}
                  className={`w-full h-full min-h-11 rounded-sm border px-3 py-2 text-left text-sm leading-snug ${on ? "border-(--accent)" : "border-(--border) hover:border-(--accent)"}`}
                >
                  <span className={`mr-1 ${v.cls}`} aria-hidden>
                    {v.sym}
                  </span>
                  <span className="sr-only">{v.zh}：</span>
                  <span className="text-(--text)">{it.zh}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
