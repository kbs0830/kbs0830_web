import { dayOf, fromDay, spanOf } from "@/features/koyo/lib/status";
import type { MD, Phenomenon, Station } from "@/features/koyo/lib/data";

// 時間軸圖：秋（10～12 月）一條，銀杏、楓葉各一列。淺色＝期間（紅（黃）葉日→落葉日），
// 深色＝本站粗估「最好看」的幾天，直線＝使用者選的日期。每一列上面有文字寫出日期，所以圖只是輔助（aria-hidden）。
// Server／Client 都能用（沒有 state）。顏色只用強調色一種：銀杏＝實心色塊、楓葉＝斜線紋路，不靠顏色也分得出。

const fmt = ([m, d]: MD) => `${m}/${d}`;

interface Strip {
  id: string;
  title: string;
  from: MD;
  to: MD;
  kinds: Phenomenon[];
}

const STRIPS: Strip[] = [{ id: "autumn", title: "秋天 · 10～12 月", from: [10, 1], to: [12, 31], kinds: ["ichou", "kaede"] }];

const HATCH = "repeating-linear-gradient(135deg, var(--accent) 0 2px, transparent 2px 5px)";

const NAME: Record<Phenomenon, string> = { sakura: "櫻花", ichou: "銀杏", kaede: "楓葉" };

function describe(s: Station, kind: Phenomenon): string {
  const sp = spanOf(s, kind);
  if (!sp) return "氣象廳沒有這個地點的資料";
  if (kind === "sakura") return `開花 ${fmt(fromDay(sp.start))} → 滿開 ${fmt(fromDay(sp.end))}`;
  const label = kind === "ichou" ? "黃葉" : "紅葉";
  const alt = sp.alt ? `（觀測品種：${sp.alt}）` : "";
  return sp.end > sp.start ? `${label} ${fmt(fromDay(sp.start))} → 落葉 ${fmt(fromDay(sp.end))}${alt}` : `${label} ${fmt(fromDay(sp.start))}（沒有落葉日資料）${alt}`;
}

export default function Timeline({ station, day }: { station: Station; day: number | null }) {
  return (
    <div className="space-y-6" data-testid="sk-timeline">
      {STRIPS.map((strip) => {
        const a = dayOf(strip.from);
        const z = dayOf(strip.to);
        const pct = (d: number) => Math.min(100, Math.max(0, ((d - a) / (z - a)) * 100));
        const months: number[] = [];
        for (let m = strip.from[0]; m <= strip.to[0]; m++) months.push(m);
        const mark = day !== null && day >= a && day <= z ? pct(day) : null;
        return (
          <section key={strip.id} aria-label={strip.title} data-strip={strip.id}>
            <h3 className="text-[11px] text-(--muted) font-mono tracking-[0.2em]">{strip.title}</h3>
            <div className="relative mt-2">
              {/* 月份刻度 */}
              <div aria-hidden className="relative h-4 border-b border-(--border) text-[10px] font-mono text-(--muted)">
                {months.map((m) => (
                  <span key={m} className="absolute top-0 border-l border-(--border) pl-1 leading-4" style={{ left: `${pct(dayOf([m, 1]))}%`, height: "100%" }}>
                    {m}月
                  </span>
                ))}
              </div>
              <div className="space-y-3 pt-2">
                {strip.kinds.map((kind) => {
                  const sp = spanOf(station, kind);
                  return (
                    <div key={kind} data-kind={kind}>
                      <p className="text-sm font-light text-(--text)">
                        <span aria-hidden className={`mr-1.5 inline-block h-2.5 w-4 translate-y-px rounded-sm border border-(--accent) ${kind === "kaede" ? "" : "bg-(--accent)"}`} style={kind === "kaede" ? { backgroundImage: HATCH } : undefined} />
                        <span className="font-normal">{NAME[kind]}</span>
                        <span className="ml-2 text-(--muted) tabular-nums">{describe(station, kind)}</span>
                      </p>
                      <div aria-hidden className="relative mt-1.5 h-3 rounded-sm bg-(--surface)">
                        {sp && (
                          <>
                            <span className="absolute inset-y-0 min-w-1.5 rounded-sm border border-(--accent) bg-(--accent-light)" style={{ left: `${pct(sp.start)}%`, width: `${Math.max(pct(sp.end) - pct(sp.start), 0)}%` }} />
                            <span className="absolute inset-y-0 min-w-1.5 rounded-sm bg-(--accent)" style={{ ...(kind === "kaede" ? { backgroundColor: "var(--accent-light)", backgroundImage: HATCH } : {}), left: `${pct(sp.best[0])}%`, width: `${Math.max(pct(sp.best[1]) - pct(sp.best[0]), 0)}%` }} />
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
              {mark !== null && (
                <div aria-hidden className="pointer-events-none absolute inset-y-0" style={{ left: `${mark}%` }} data-testid="sk-dateline">
                  <span className="absolute inset-y-0 w-px bg-(--text)" />
                </div>
              )}
            </div>
          </section>
        );
      })}
      <p className="text-xs font-light text-(--muted) leading-relaxed text-pretty">
        <span aria-hidden className="mr-1 inline-block h-2 w-4 translate-y-px rounded-sm border border-(--accent) bg-(--accent-light)" />淺色＝期間（葉子從變色到落葉）。
        <span aria-hidden className="mr-1 ml-2 inline-block h-2 w-4 translate-y-px rounded-sm bg-(--accent)" />深色＝最好看的幾天（本站粗估）。銀杏是實心、楓葉是斜線。
        <span aria-hidden className="mr-1 ml-2 inline-block h-3 w-px translate-y-0.5 bg-(--text)" />直線＝你選的日期。
      </p>
    </div>
  );
}
