import { dayOf, KIND_LABEL, RELEVANT_DAYS, spanOf, statusOf, verdictOf, AUTUMN } from "@/features/koyo/lib/status";
import type { MD, Station } from "@/features/koyo/lib/data";

// 「今天」的一句話結論（2026-12-10，結論先行包）：櫻花頁、紅葉頁第一屏用。
// 跟 status.ts 同一份平年日、同一套判斷，只是把「你去的日期」換成今天；全部是平年粗估，不是今年的預測。
// 純函式（不讀時間）：今天的日期由呼叫端（useTodayMd）傳進來，單元測試可以指定任何一天。

const md = ([m, d]: MD) => `${m}/${d}`;
const YEAR = 365;

/** 櫻花：「今天（12/10）福岡的櫻花：還沒開花，離平年開花日還有 102 天」；離花季太遠就改寫成「還不是賞櫻季」 */
export function sakuraToday(s: Station, today: MD): string {
  const day = dayOf(today);
  const st = statusOf(s, "sakura", day);
  const sp = spanOf(s, "sakura");
  if (!st || !sp) return `今天（${md(today)}）${s.zh}沒有櫻花平年日資料`;
  if (st.gap <= RELEVANT_DAYS) return `今天（${md(today)}）${s.zh}的櫻花：${st.text}`;
  // 下一次「建議的賞花日」（滿開前 3 天）還有幾天；跨年用 365 取餘數
  const n = (sp.best[0] - day + YEAR) % YEAR;
  const b = s.sakura!.bloom;
  const f = s.sakura!.full;
  return `今天（${md(today)}）還不是賞櫻季：${s.zh}平年 ${md(b)} 開花、${md(f)} 滿開，約 ${n} 天後進入建議的賞花日。`;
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
  return {
    lead: `今天（${date}）${s.zh}的${KIND_LABEL[first.kind]}：${first.text}`,
    rest: v.items.slice(1).map((it) => ({ label: KIND_LABEL[it.kind], text: it.text })),
  };
}
