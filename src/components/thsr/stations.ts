import { STATIONS } from "@/lib/thsr/timetable";
import type { DiagramStation } from "@/components/transport/RouteStrip";
import type { PickStation } from "@/components/transport/StationPicker";
import type { TsStation } from "@/components/transport/TimeSpaceChart";

// 高鐵 12 站轉成交通共用元件要的格式（2026-12-03）。英文的三字母代碼給站點條、時空圖用（390px 每站只有 28px 寬）。
export const CODE = ["NAG", "TPE", "BAQ", "TAY", "HSC", "MLI", "TCH", "CHH", "YUL", "CYI", "TNN", "ZUY"] as const;
// 常見別名：舊名、簡稱、台／臺（StationPicker 會把臺換成台再比）
const ALIAS: Record<number, string[]> = { 1: ["Taipei Main", "北車"], 6: ["烏日", "Wuri"], 10: ["沙崙", "Shalun"], 11: ["新左營", "高雄", "Kaohsiung"] };

export const pickStations = (en: boolean): PickStation[] =>
  STATIONS.map((s, i) => ({ value: i, name: en ? s.en : s.zh, sub: en ? CODE[i] : s.en, keys: [s.zh, s.en, CODE[i], ...(ALIAS[i] ?? [])] }));

export const diagramStations = (en: boolean): DiagramStation[] => STATIONS.map((s, i) => ({ name: en ? s.en : s.zh, short: en ? CODE[i] : s.zh }));

export const codeLegend = STATIONS.map((s, i) => `${CODE[i]} ${s.en}`).join(" · ");

export const tsStations = (en: boolean, chainage: readonly number[]): TsStation[] => STATIONS.map((s, i) => ({ short: en ? CODE[i] : s.zh, pos: chainage[i] }));
