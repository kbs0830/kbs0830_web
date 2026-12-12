import type { Flight } from "@/features/airports/lib/airport-board";
import { summarizeBoard, type BoardSummary } from "@/features/typhoon-flights/lib/board";
import { isCwaActive, typhoonHazards, type CountyHazards } from "@/features/typhoon-flights/lib/cwa";
import type { TyphoonInfo } from "@/features/typhoon-flights/lib/types";

// 頁面的資料包與「一句話結論」。不做預測：只描述「現在」——有沒有追蹤中的颱風、小港看板現在寫什麼。

export interface Feed<T> {
  /** 這次有沒有拿到資料（沒設授權碼、連不到、格式錯都是 false） */
  ok: boolean;
  /** 資料時間（ms）；沒拿到過是 null */
  at: number | null;
  /** 最近一次重抓失敗、現在給的是舊資料 */
  stale: boolean;
  value: T;
}

export interface PageData {
  now: number;
  jma: Feed<TyphoonInfo[]>;
  /** status：no-key＝沒設 CWA_API_KEY（台灣警報資料待接） */
  cwa: { status: "no-key" | "ok" | "failed"; at: number | null; stale: boolean; typhoons: TyphoonInfo[]; counties: CountyHazards[] };
  board: Feed<Flight[]>;
}

export type Tone = "calm" | "watch" | "alert" | "unknown";

export interface Verdict {
  tone: Tone;
  title: string;
  /** 補充句，一句一行 */
  lines: string[];
  /** 現在活動中的颱風（兩個來源合起來；氣象署已結束的不算） */
  active: TyphoonInfo[];
  /** 氣象署對高雄市發布的颱風警報（沒有就空陣列） */
  khhWarnings: string[];
  board: BoardSummary | null;
}

export function activeTyphoons(d: PageData): TyphoonInfo[] {
  return [...(d.jma.ok ? d.jma.value : []), ...d.cwa.typhoons.filter((t) => isCwaActive(t, d.now))];
}

export const khhWarningsOf = (counties: CountyHazards[]): string[] =>
  counties.filter((c) => c.county === "高雄市").flatMap((c) => typhoonHazards(c).map((h) => `${h.phenomena}${h.significance}`));

const typhoonName = (t: TyphoonInfo) => (t.kind === "typhoon" ? `${t.number ? `${t.number} 號` : ""}${t.name}` : `熱帶低氣壓${t.name !== "熱帶低氣壓" ? ` ${t.name}` : ""}`);

export function buildVerdict(d: PageData): Verdict {
  const board = d.board.ok ? summarizeBoard(d.board.value) : null;
  const active = activeTyphoons(d);
  const khhWarnings = d.cwa.status === "ok" ? khhWarningsOf(d.cwa.counties) : [];
  const typhoonKnown = d.jma.ok || d.cwa.status === "ok";
  const lines: string[] = [];

  // 颱風那一句
  if (khhWarnings.length) lines.push(`氣象署對高雄市發布了「${khhWarnings.join("、")}」。`);
  if (active.length) {
    lines.push(`目前追蹤中：${active.map((t) => `${typhoonName(t)}${t.distanceKm !== null ? `（中心離小港約 ${t.distanceKm.toLocaleString("en-US")} 公里）` : ""}`).join("、")}。`);
  } else if (typhoonKnown) {
    lines.push(d.cwa.status === "ok" ? "日本氣象廳與台灣氣象署都沒有追蹤中的颱風。" : "日本氣象廳目前沒有追蹤中的颱風。");
  } else {
    lines.push("兩個颱風資料來源暫時都讀不到，這裡不判斷有沒有颱風。");
  }

  // 福岡那一句
  if (board) {
    const f = board.fuk;
    lines.push(
      f.total === 0
        ? "小港看板今天沒有福岡航班。"
        : `福岡航線今天 ${f.total} 班：${f.cancelled ? `取消 ${f.cancelled} 班` : "沒有取消"}、${f.delayed ? `延誤 ${f.delayed} 班` : "沒有延誤"}。`,
    );
  }

  if (!board) {
    return { tone: "unknown", title: "小港機場看板暫時讀不到", lines: [...lines, "颱風資訊照常顯示，航班數字等看板恢復再看；現在就要確認請直接看高雄機場官網。"], active, khhWarnings, board };
  }

  const delayedText = board.delayed ? `、延誤 ${board.delayed} 班` : "";
  if (board.level === "heavy") {
    return { tone: "alert", title: `小港今天已取消 ${board.cancelled} 班（${board.cancelledPct}%）${delayedText}`, lines, active, khhWarnings, board };
  }
  if (khhWarnings.length) {
    return { tone: "alert", title: `氣象署已對高雄市發布颱風警報，小港目前取消 ${board.cancelled} 班`, lines, active, khhWarnings, board };
  }
  if (active.length) {
    return {
      tone: "watch",
      title: board.cancelled ? `有颱風在活動，小港今天已取消 ${board.cancelled} 班${delayedText}` : `有颱風在活動，小港目前航班還照常${delayedText}`,
      lines,
      active,
      khhWarnings,
      board,
    };
  }
  if (!typhoonKnown) {
    return { tone: "unknown", title: `小港今天取消 ${board.cancelled} 班${delayedText}（共 ${board.total} 班）`, lines, active, khhWarnings, board };
  }
  if (board.level === "some") {
    lines.push("沒有颱風的日子也會有零星取消與延誤，看板不一定寫原因；這不代表停飛。");
    return { tone: "calm", title: `現在沒有颱風，小港今天取消 ${board.cancelled} 班${delayedText}（共 ${board.total} 班）`, lines, active, khhWarnings, board };
  }
  return { tone: "calm", title: `現在沒有颱風，小港航班照常（今天 ${board.total} 班，沒有取消）`, lines, active, khhWarnings, board };
}
