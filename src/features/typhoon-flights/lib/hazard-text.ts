import type { Hazard } from "@/features/typhoon-flights/lib/cwa";

/** 「陸上強風特報」「海上颱風警報」這樣的一句；時間（台北時間字串）原樣附上結束時間 */
export const hazardLine = (h: Hazard): string => `${h.phenomena}${h.significance}${h.end ? `（到 ${h.end.slice(5, 16)}）` : ""}`;
