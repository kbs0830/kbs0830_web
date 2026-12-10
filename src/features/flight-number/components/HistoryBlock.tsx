import type { DayCell, FlightHistory } from "@/features/flight-number/lib/history";
import { monthDay, nf } from "@/shared/format";

// 近 28 天在小港看板上的紀錄（2026-12-10）：一天一格（準點／延誤／取消／出現但還沒結束／沒出現／沒記錄）＋一句白話。
// 只有高雄這一端；記錄器偶爾會漏，所以不說「每天都有」、也不把「沒出現」當成「沒飛」。

const WEEK_ZH = ["一", "二", "三", "四", "五", "六", "日"];
const WEEK_EN = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const cellClass: Record<DayCell["state"], string> = {
  ontime: "bg-(--accent)",
  late: "bg-(--warn)",
  cancelled: "bg-(--warn) opacity-50",
  seen: "bg-(--muted)",
  none: "bg-(--border)",
  unrecorded: "border border-dashed border-(--border)",
};

function label(c: DayCell, en: boolean): string {
  const d = monthDay(c.date);
  switch (c.state) {
    case "ontime": return en ? `${d} on time` : `${d} 準點`;
    case "late": return en ? `${d} delayed${c.late ? ` ${c.late} min` : ""}` : `${d} 延誤${c.late ? ` ${c.late} 分` : ""}`;
    case "cancelled": return en ? `${d} cancelled` : `${d} 取消`;
    case "seen": return en ? `${d} on the board, not finished` : `${d} 在看板上（還沒結束）`;
    case "none": return en ? `${d} not on the board` : `${d} 看板上沒有`;
    default: return en ? `${d} no record` : `${d} 沒有記錄`;
  }
}

export default function HistoryBlock({ h, en }: { h: FlightHistory; en: boolean }) {
  const weekdays = h.weekdays.flatMap((on, i) => (on ? [en ? WEEK_EN[i] : `週${WEEK_ZH[i]}`] : []));
  return (
    <section aria-labelledby="fn-history" data-testid="flight-history">
      <h3 id="fn-history" className="text-[13px] text-(--muted) font-mono mb-3">
        {en ? "Last 28 days on the Kaohsiung board" : "近 28 天在小港看板上"}
      </h3>
      <p className="text-sm font-light leading-relaxed text-pretty">
        {en
          ? `Seen on ${nf.format(h.daysSeen)} of the ${nf.format(h.recordedDays)} days with a record (${monthDay(h.from)} to ${monthDay(h.to)}).`
          : `有記錄的 ${nf.format(h.recordedDays)} 天裡，有 ${nf.format(h.daysSeen)} 天出現在看板上（${monthDay(h.from)}～${monthDay(h.to)}）。`}
        {h.finished > 0 &&
          (en
            ? ` Of ${h.finished} finished: ${h.onTime} on time, ${h.late} delayed${h.cancelled ? `, ${h.cancelled} cancelled` : ""}${h.onTimePct !== null ? `; on-time rate ${h.onTimePct}%` : " (too few to give a percentage)"}${h.avgLate ? `. Delayed flights ran ${h.avgLate} min late on average` : ""}.`
            : ` 已結束的 ${h.finished} 班：準點 ${h.onTime}、延誤 ${h.late}${h.cancelled ? `、取消 ${h.cancelled}` : ""}${h.onTimePct !== null ? `；準點率 ${h.onTimePct}%` : "（班次太少，不給百分比）"}${h.avgLate ? `。延誤的平均晚 ${h.avgLate} 分鐘` : ""}。`)}
      </p>
      {weekdays.length > 0 && (
        <p className="mt-1 text-xs text-(--muted) font-light">{en ? `Days of the week it showed up: ${weekdays.join(" ")}` : `出現過的星期：${weekdays.join("、")}`}</p>
      )}
      <figure className="mt-4">
        <ul aria-hidden className="flex flex-wrap gap-[3px]">
          {h.cells.map((c) => (
            <li key={c.date} title={label(c, en)} className={`size-3 rounded-[2px] ${cellClass[c.state]}`} />
          ))}
        </ul>
        <p className="sr-only">{h.cells.filter((c) => c.state !== "none" && c.state !== "unrecorded").map((c) => label(c, en)).join(en ? "; " : "；")}</p>
        <figcaption className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-(--muted) font-light">
          <span className="font-mono">{monthDay(h.cells[0].date)}</span>
          <span className="inline-flex items-center gap-1"><i className="size-2.5 rounded-[2px] bg-(--accent)" />{en ? "on time" : "準點"}</span>
          <span className="inline-flex items-center gap-1"><i className="size-2.5 rounded-[2px] bg-(--warn)" />{en ? "delayed / cancelled" : "延誤／取消"}</span>
          <span className="inline-flex items-center gap-1"><i className="size-2.5 rounded-[2px] bg-(--border)" />{en ? "not on the board" : "看板上沒有"}</span>
          <span className="inline-flex items-center gap-1"><i className="size-2.5 rounded-[2px] border border-dashed border-(--field-border)" />{en ? "no record" : "沒有記錄"}</span>
          <span className="ml-auto font-mono">{monthDay(h.cells.at(-1)!.date)}</span>
        </figcaption>
      </figure>
      <p className="mt-2 text-[11px] text-(--muted) font-light leading-relaxed">
        {en
          ? "Only the Kaohsiung end is recorded, and the recorder occasionally misses a round, so \u201cnot on the board\u201d does not prove the flight did not operate."
          : "只有高雄這一端的紀錄，記錄偶爾會漏，所以「看板上沒有」不等於那天沒飛。準點＝晚 15 分鐘以內。"}
      </p>
    </section>
  );
}
