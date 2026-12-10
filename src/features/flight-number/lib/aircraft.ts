import { AIRCRAFT_CHECKED, aircraftByFlight } from "@/features/travel/lib/aircraft";
import { flightKey } from "@/features/flight-number/lib/normalize";

// 「通常機型」（2026-12-10）：站長自己維護的小筆記（features/travel/lib/aircraft.ts，2026-12-01 查 Flightradar24 近 7 天每班實際飛的機型）。
// 只有查過、八成以上同一型的班號才有；沒有就不顯示（不猜）。小港看板今天的機型（Flight.aircraft）另外在「今天」那塊顯示。

const BY_KEY = new Map(Object.entries(aircraftByFlight).map(([code, type]) => [flightKey(code), type]));
const hasHan = (s: string) => /\p{Script=Han}/u.test(s);

export function usualAircraft(key: string, en: boolean): { type: string; checked: string } | null {
  const raw = BY_KEY.get(key);
  if (!raw) return null;
  const type = en ? raw.replaceAll("／", " / ") : raw;
  if (en && hasHan(type)) return null; // 英文頁不放漢字（例：「787-9（長榮彩繪機）」）
  return { type, checked: AIRCRAFT_CHECKED };
}
