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
