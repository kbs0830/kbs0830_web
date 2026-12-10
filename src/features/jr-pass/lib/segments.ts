// JR Pass 划算計算機的區段與單買票價：直接從 /tools/japan-intercity 的資料取（同一批官方查詢，不另抄一份）。
// 這支 import 整份 japan-intercity.ts，只給 server（頁面、測試）用；client 元件從 props 拿算好的 SEGMENTS。
// 不收的：新宿→河口湖（富士急段 JR Pass 不能用）、新宿→箱根（小田急）、近鐵——不是 JR，比較沒有意義
import { CHECKED, ROUTES, SRC } from "@/features/japan-intercity/lib/japan-intercity";
import type { Area, Segment } from "@/features/jr-pass/lib/calc";
import type { SegId } from "@/features/jr-pass/lib/passes";

export const FARE_CHECKED = CHECKED;
export const FARE_SRC = SRC.mydia;

const IDS = [
  "tokyo-shin-osaka",
  "tokyo-kyoto",
  "tokyo-nagoya",
  "tokyo-sendai",
  "tokyo-karuizawa",
  "tokyo-kanazawa",
  "nagoya-takayama",
  "osaka-kyoto",
  "osaka-kobe",
  "osaka-nara",
  "kyoto-nara",
  "shin-osaka-hiroshima",
  "hakata-hiroshima",
  "hakata-kumamoto",
  "hakata-nagasaki",
  "hakata-yufuin",
  "hakata-kagoshima",
  "sapporo-otaru",
  "sapporo-asahikawa",
  "sapporo-hakodate",
] as const satisfies readonly SegId[];

/** 計算機分組：博多→廣島放九州（從福岡出發的人找得到），新大阪→廣島放關西 */
const AREA_OF: Record<string, Area> = { "shin-osaka-hiroshima": "kansai", "hakata-hiroshima": "kyushu" };

/** 新幹線車名裡的「」拿掉、多個車名用／分隔，畫面短一點 */
const trainName = (s: string) => s.replaceAll("」「", "／").replace(/[「」]/g, " ").replace(/\s+/g, " ").trim();

function fromRoutes(): Segment[] {
  return IDS.map((id) => {
    const r = ROUTES.find((x) => x.id === id);
    // 大阪→奈良、京都→奈良第一個走法是近鐵：取 JR 的那個
    const o = r?.options.find((x) => x.kind !== "private");
    if (!r || !o?.fare) throw new Error(`japan-intercity 沒有 ${id} 的 JR 票價`);
    return { id, from: r.from, to: r.to, area: AREA_OF[id] ?? r.area, yen: o.fare.yen, train: trainName(o.name) };
  });
}

export const SEGMENTS: Segment[] = [
  ...fromRoutes(),
  // 東京→博多：japan-intercity 頁面「搭車前知道」那段同一次查詢（のぞみ 約 4 小時 57 分～5 小時、指定席 23,810，JR 西日本マイ・ダイヤ 2026-12-08）
  { id: "tokyo-hakata", from: "東京", to: "博多", area: "east", yen: 23810, train: "東海道・山陽新幹線 のぞみ" },
];

export const AREA_LABEL: Record<Area, string> = { east: "東京・中部", kansai: "關西・廣島", kyushu: "九州", hokkaido: "北海道" };
