import type { Flight } from "@/features/airports/lib/airport-board";
import { placeEn, statusEn } from "@/features/airports/lib/airport-en";
import type { BoardAvail, BoardRow } from "@/features/flight-number/lib/lookup";

// 「今天」的即時狀態（2026-12-10）：小港、福岡兩座機場今天的看板（3 分鐘快取）裡對得到這班的列。
// 沒有就清楚說沒有、說明為什麼（機場不在這兩座裡／看板暫時抓不到／看板上今天找不到）。
// 時間是各機場自己的當地時間：小港＝台灣時間、福岡＝日本當地時間。

const tone = (f: Flight) => (f.kind === "cancelled" || f.kind === "delayed" ? "text-(--warn)" : f.kind === "active" ? "text-(--accent)" : f.kind === "done" ? "text-(--muted)" : "text-(--text)");
const BOARD_NAME = { KHH: { zh: "小港", en: "Kaohsiung" }, FUK: { zh: "福岡", en: "Fukuoka" } } as const;

export default function TodayBlock({
  rows,
  boards,
  touches,
  en,
}: {
  rows: BoardRow[];
  boards: { khh: BoardAvail; fuk: BoardAvail };
  /** 這班的表定航線有沒有到小港／福岡（沒有表定資料時兩個都 true：兩座看板都找） */
  touches: { khh: boolean; fuk: boolean };
  en: boolean;
}) {
  const down = (touches.khh && boards.khh === "down") || (touches.fuk && boards.fuk === "down");
  const watched = touches.khh || touches.fuk;
  return (
    <section aria-labelledby="fn-today" data-testid="flight-today">
      <h3 id="fn-today" className="text-[13px] text-(--muted) font-mono mb-3">
        {en ? "Today's status" : "今天的即時狀態"}
      </h3>
      {rows.length > 0 ? (
        <ul className="space-y-3">
          {rows.map(({ board, flight: f }) => {
            const other = en ? placeEn(f) : f.place;
            const here = en ? BOARD_NAME[board].en : BOARD_NAME[board].zh;
            const status = en ? statusEn(f.status) : f.status;
            return (
              <li key={`${board}${f.dir}${f.sched}`} className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm font-light border-b border-(--border) pb-3 last:border-0 last:pb-0" data-testid="flight-today-row">
                <span className="font-mono tabular-nums">
                  <span className={f.changed ? "text-(--muted) line-through decoration-(--border)" : "text-(--text)"}>{f.sched}</span>
                  {f.changed && <span className={`ml-1.5 ${f.kind === "delayed" ? "text-(--warn)" : "text-(--text)"}`}>{f.changed}</span>}
                </span>
                <span className="min-w-0">
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="text-[15px]">
                      {f.dir === "dep" ? (en ? `Departs ${here}` : `${here}出發`) : en ? `Arrives ${here}` : `抵達${here}`}
                      <span className="text-(--muted)"> · {f.dir === "dep" ? (en ? "to " : "往 ") : en ? "from " : "來自 "}{other}</span>
                    </span>
                    <span className={`shrink-0 text-right ${tone(f)}`}>{status}</span>
                  </span>
                  <span className="block text-[11px] text-(--muted) leading-relaxed">
                    {board === "KHH" ? (en ? "Taiwan time" : "台灣時間") : en ? "Japan local time" : "日本當地時間"}
                    {f.gate && (en ? ` · gate ${f.gate}` : ` · 登機門 ${f.gate}`)}
                    {f.aircraft && (en ? ` · aircraft ${f.aircraft}` : ` · 機型 ${f.aircraft}`)}
                    {!en && f.note && ` · ${f.note}`}
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
      ) : down ? (
        <p className="text-sm text-(--muted) font-light leading-relaxed">{en ? "The airport board could not be reached just now, so there is no live status. Try again in a few minutes." : "機場看板暫時抓不到，所以沒有即時狀態。幾分鐘後再試。"}</p>
      ) : watched ? (
        <p className="text-sm text-(--muted) font-light leading-relaxed">
          {en
            ? `This flight is not on today's ${[touches.khh && "Kaohsiung", touches.fuk && "Fukuoka"].filter(Boolean).join(" or ")} airport board (it may not operate today, or it has dropped off the board).`
            : `今天${[touches.khh && "小港", touches.fuk && "福岡"].filter(Boolean).join("、")}機場的看板上找不到這班（今天可能沒飛，或已經從看板上撤掉）。`}
        </p>
      ) : (
        <p className="text-sm text-(--muted) font-light leading-relaxed">
          {en
            ? "No live status: this site only follows the Kaohsiung and Fukuoka airport boards, and this flight does not touch either."
            : "沒有即時狀態：本站只接小港與福岡兩座機場的看板，這班的起降機場不在其中。"}
        </p>
      )}
    </section>
  );
}
