import { AUTUMN, dayOf, fromDay, KIND_LABEL, RELEVANT_DAYS, spanOf, statusOf, verdictOf } from "@/features/koyo/lib/status";
import type { MD, Station } from "@/features/koyo/lib/data";

// 「今天」的一句話結論（2026-12-10，結論先行包）：櫻花頁、紅葉頁第一屏用。
// 跟 status.ts 同一份平年日、同一套判斷，只是把「你去的日期」換成今天；全部是平年粗估，不是今年的預測。
// 純函式（不讀時間）：今天的日期由呼叫端（useTodayMd）傳進來，單元測試可以指定任何一天。

const md = ([m, d]: MD) => `${m}/${d}`;

/** 從 year 年的 today 到下一個 target（月, 日）還有幾天：當天是 0，已過就算明年（用真實年份的 UTC 日期相減，閏年、跨年都對；不用 365 取餘數） */
export function daysUntilMd(today: MD, year: number, target: MD): number {
  const t0 = Date.UTC(year, today[0] - 1, today[1]);
  let t1 = Date.UTC(year, target[0] - 1, target[1]);
  if (t1 < t0) t1 = Date.UTC(year + 1, target[0] - 1, target[1]);
  return Math.round((t1 - t0) / 86_400_000);
}

/** 櫻花：「今天（12/10）福岡的櫻花：還沒開花，離平年開花日還有 102 天」；離花季太遠就改寫成「還不是賞櫻季」 */
export function sakuraToday(s: Station, today: MD, year: number): string {
  const day = dayOf(today);
  const st = statusOf(s, "sakura", day);
  const sp = spanOf(s, "sakura");
  if (!st || !sp) return `今天（${md(today)}）${s.zh}沒有櫻花平年日資料`;
  if (st.gap <= RELEVANT_DAYS) return `今天（${md(today)}）${s.zh}的櫻花：${st.text}`;
  // 下一次「建議的賞花日」（滿開前 3 天）還有幾天（2026-12-12：改用真實日期相減，並把那天的日期寫出來，讓人能自己核對）
  const start = fromDay(sp.best[0]);
  const n = daysUntilMd(today, year, start);
  const b = s.sakura!.bloom;
  const f = s.sakura!.full;
  return `今天（${md(today)}）還不是賞櫻季：${s.zh}平年 ${md(b)} 開花、${md(f)} 滿開，約 ${n} 天後（${md(start)}）進入建議的賞花日。`;
}

/** 紅葉：先講離今天最近的現象（銀杏或楓葉），第二個現象放 rest；都太遠就講下一個什麼時候開始 */
export function koyoToday(s: Station, today: MD): { lead: string; rest: { label: string; text: string }[] } {
  const v = verdictOf(s, dayOf(today), AUTUMN);
  const date = md(today);
  const first = v.items[0];
  if (!first) {
    if (!v.next) return { lead: `今天（${date}）${s.zh}沒有紅葉平年日資料`, rest: [] };
    return { lead: `今天（${date}）不是${s.zh}的紅葉季：最近的是${KIND_LABEL[v.next.kind]}，平年 ${md(v.next.at)} 開始，約 ${v.next.inDays} 天後。`, rest: [] };
  }
  const rest = v.items.slice(1).map((it) => ({ label: KIND_LABEL[it.kind], text: it.text }));
  // 日期附近只有銀杏、這個站有楓葉資料：補一列楓葉離多遠，不讓人以為只有銀杏沒有紅葉（2026-12-12）
  if (first.kind === "ichou" && s.kaede?.color) {
    const k = statusOf(s, "kaede", dayOf(today));
    if (k) rest.unshift({ label: KIND_LABEL.kaede, text: k.text });
  }
  return { lead: `今天（${date}）${s.zh}的${KIND_LABEL[first.kind]}：${first.text}`, rest };
}

/** 還沒選日期時的預設答案（2026-12-10，Meta AI 第二版實測：判定區空白）：這個站的平年日一句話，不需要日期 */
export function sakuraNormal(s: Station): string {
  const sp = spanOf(s, "sakura");
  if (!sp) return `${s.zh}沒有櫻花平年日資料`;
  return `${s.zh}的櫻花平年 ${md(s.sakura!.bloom)} 開花、${md(s.sakura!.full)} 滿開，建議安排 ${md(fromDay(sp.best[0]))}～${md(fromDay(sp.best[1]))}。選一個日期，看那天大約幾分開。`;
}

/** 紅葉：每個有資料的現象一列「銀杏黃葉：平年 11/23 變黃、12/3 落葉，最好看 11/23～11/27」 */
export function autumnNormal(s: Station): { label: string; text: string }[] {
  return AUTUMN.flatMap((kind) => {
    const sp = spanOf(s, kind);
    if (!sp) return [];
    const color = kind === "ichou" ? "變黃" : "變紅";
    const best = `最好看 ${md(fromDay(sp.best[0]))}～${md(fromDay(sp.best[1]))}`;
    const text = sp.end > sp.start ? `平年 ${md(fromDay(sp.start))} ${color}、${md(fromDay(sp.end))} 落葉，${best}` : `平年 ${md(fromDay(sp.start))} ${color}，${best}`;
    return [{ label: KIND_LABEL[kind], text }];
  });
}
