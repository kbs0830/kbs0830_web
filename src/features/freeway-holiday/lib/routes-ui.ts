// 熱度格左邊標的地名（2026-12-14）：名稱要剛好是 sections.json 某段的起點或終點，找不到就不標。
export const LANDMARKS: Record<string, string[]> = {
  "1": ["台北", "新竹", "台中", "嘉義", "台南系統", "高雄"],
  "3": ["南港", "鶯歌系統", "新竹系統", "快官", "斗六", "燕巢系統"],
  "5": ["石碇", "頭城", "宜蘭"],
  "1h": ["堤頂", "環北"],
};

/** 地名 → 在行車順序裡的第幾段（那段的終點是這個地名；行車方向反過來時用起點） */
export function landmarkRows(code: string, sections: readonly [string, string, string, number][]): { name: string; idx: number }[] {
  const out: { name: string; idx: number }[] = [];
  for (const name of LANDMARKS[code] ?? []) {
    const idx = sections.findIndex((s) => s[2] === name);
    const j = idx >= 0 ? idx : sections.findIndex((s) => s[1] === name);
    if (j >= 0) out.push({ name, idx: j });
  }
  return out.toSorted((a, b) => a.idx - b.idx);
}

const WEEK = ["日", "一", "二", "三", "四", "五", "六"];
/** "2026-02-18" → "2/18（三）" */
export function dateText(d: string): string {
  const [, m, day] = d.split("-").map(Number);
  return `${m}/${day}（${WEEK[new Date(`${d}T00:00:00Z`).getUTCDay()]}）`;
}

/**
 * 路段名稱：起訖開頭一樣時只寫一次（2026-12-14，「湖口→湖口服務區」看起來像重複）。
 * "湖口"→"湖口服務區" ⇒ "湖口（交流道→服務區）"、"仁德系統"→"仁德服務區" ⇒ "仁德（系統→服務區）"；其他照舊 "A→B"
 */
export function sectionName(from: string, to: string): string {
  let n = 0;
  while (n < from.length && n < to.length && from[n] === to[n]) n++;
  if (n < 2) return `${from}→${to}`;
  const a = from.slice(n) || "交流道";
  const b = to.slice(n) || "交流道";
  return `${from.slice(0, n)}（${a}→${b}）`;
}

/**
 * 熱度格的色階（2026-12-14，比 /tools/freeway 的 LEVEL_FILL 拉開對比）：順暢幾乎是底色，越慢 --accent 越濃，
 * 最慢一級再往 --text 混（淺色模式更深、深色模式更亮），一眼看得到最塞的格子。只用 --accent 深淺，不用紅黃綠。
 */
export const HEAT_FILL: Record<number, string> = {
  1: "color-mix(in oklab, var(--muted) 12%, var(--bg))",
  2: "color-mix(in oklab, var(--accent) 22%, var(--bg))",
  3: "color-mix(in oklab, var(--accent) 48%, var(--bg))",
  4: "color-mix(in oklab, var(--accent) 80%, var(--bg))",
  5: "color-mix(in oklab, var(--accent) 72%, var(--text))",
};

export const HEAT_TEXT: Record<number, string> = { 1: "順暢", 2: "車多", 3: "車多緩慢", 4: "壅塞", 5: "嚴重壅塞" };
