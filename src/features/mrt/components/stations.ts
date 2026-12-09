import type { PickStation } from "@/shared/transport/StationPicker";
import { ALL_STATIONS, formatCode, lineOf, parseCode, SYSTEMS, type Station, type SystemId } from "@/features/mrt/lib/data";

// 選站器用的清單（2026-12-03）：一個站號一列（轉乘站出現兩次，點哪個就是哪條線），可用站號、中文、英文搜尋。
export interface Entry {
  st: Station;
  code: string;
}
export const ENTRIES: Entry[] = ALL_STATIONS.flatMap((st) => st.codes.map((code) => ({ st, code })));
export const entryKey = (e: Entry) => `${e.st.system}-${e.code}`;
export const entryOfKey = (key: string): number => ENTRIES.findIndex((e) => entryKey(e) === key);

const SYS_SHORT: Record<SystemId, { zh: string; en: string }> = { trtc: { zh: "台北", en: "Taipei" }, krtc: { zh: "高雄", en: "Kaohsiung" }, klrt: { zh: "高雄輕軌", en: "Kaohsiung LRT" } };
export const sysShort = (s: SystemId, en: boolean) => (en ? SYS_SHORT[s].en : SYS_SHORT[s].zh);

const padded = (code: string) => {
  const p = parseCode(code);
  return p ? `${p.prefix}${String(p.n).padStart(2, "0")}${p.suffix}` : code;
};

export function codePickList(en: boolean): PickStation[] {
  return ENTRIES.map((e, i) => {
    const c = formatCode(e.st.system, e.code);
    const line = lineOf(e.st.system, e.code);
    return {
      value: i,
      name: `${c} ${en ? e.st.en : e.st.zh}`,
      sub: `${sysShort(e.st.system, en)}${en ? " · " : "・"}${en ? line?.en : line?.zh}${en ? "" : `・${e.st.en}`}`,
      // 高雄不補零（R3），但有人會打 R03：兩種寫法都能找到
      keys: [c, e.code, padded(e.code), e.st.zh, e.st.en, SYSTEMS[e.st.system].zh],
    };
  });
}

/** 站名顯示（lang 規則：英文頁用英文名，中文頁用中文名） */
export const stName = (st: Station, en: boolean) => (en ? st.en : st.zh);
