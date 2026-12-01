import { describe, expect, it } from "vitest";
import { HOTELS, MEMBERSHIPS } from "./hotels";
import { AIRPORT_NAME_EN, AIRLINE_EN, CITY_NAME_EN, COUNTRY_EN, GROUP_NAME_EN, HOTEL_NAME_EN, MEMBERSHIP_EN } from "./travel-en";
import { AIRLINES, AIRPORTS } from "./flights";
import { CITIES } from "./hotels";

// 旅行資料的英文對照：每一筆都要有、沒有漢字（英文頁看得到）
const han = /\p{Script=Han}/u;
describe("travel-en", () => {
  it("飯店名單長度一致、每筆都有英文、沒有漢字", () => {
    expect(HOTEL_NAME_EN).toHaveLength(HOTELS.length);
    for (const n of HOTEL_NAME_EN) expect(n, n).not.toMatch(han);
    for (const n of HOTEL_NAME_EN) expect(n.trim()).not.toBe("");
  });
  it("會籍長度一致、沒有漢字", () => {
    expect(MEMBERSHIP_EN).toHaveLength(MEMBERSHIPS.length);
    for (const m of MEMBERSHIP_EN) expect(`${m.program} ${m.tier ?? ""}`).not.toMatch(han);
  });
  it("機場、城市、航空公司、國家都有英文", () => {
    expect(Object.keys(AIRPORT_NAME_EN).toSorted()).toEqual(Object.keys(AIRPORTS).toSorted());
    expect(Object.keys(CITY_NAME_EN).toSorted()).toEqual(Object.keys(CITIES).toSorted());
    expect(Object.keys(AIRLINE_EN).toSorted()).toEqual(Object.keys(AIRLINES).toSorted());
    for (const a of Object.values(AIRPORTS)) expect(COUNTRY_EN[a.country], a.country).toBeTruthy();
    for (const c of Object.values(CITIES)) expect(COUNTRY_EN[c.country], c.country).toBeTruthy();
    for (const v of [...Object.values(AIRPORT_NAME_EN), ...Object.values(CITY_NAME_EN), ...Object.values(AIRLINE_EN), ...Object.values(COUNTRY_EN), ...Object.values(GROUP_NAME_EN)]) expect(v).not.toMatch(han);
  });
});
