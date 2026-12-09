"use client";

import dynamic from "next/dynamic";
import { useRef, useState, type ReactNode } from "react";
import { useVisible } from "@/features/tra/components/shared";
import type { Locale } from "@/shared/i18n/config";

// 台鐵後三個分頁的程式碼晚點才載（2026-12-03，parts/18.md §10.5-12 效能）：預設分頁是「即時誤點」，
// 交會（時空圖、路線條）、車次與車種（車種資料）、注音略號（站名略號資料）一起打包會讓首頁 JS 多 70KB。
// 分頁還沒被打開之前這裡只是一個空盒子；那個分頁一被選中（點分頁、網址 #crossing 直接開）才下載那一塊的程式碼。
// 代價：沒打開過的分頁，頁面原始碼裡沒有它的內容（Ctrl+F 找不到）；這些分頁本來就是要輸入才有結果的工具。
const Crossing = dynamic(() => import("@/features/tra/components/CrossingTool"), { ssr: false });
const Numbers = dynamic(() => import("@/features/tra/components/NumbersTool"), { ssr: false });
const Codes = dynamic(() => import("@/features/tra/components/CodesTool"), { ssr: false });

function WhenShown({ children }: { children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const visible = useVisible(box);
  const [ever, setEver] = useState(false);
  if (visible && !ever) setEver(true);
  return <div ref={box}>{ever ? children : null}</div>;
}

export const CrossingPanel = ({ locale }: { locale: Locale }) => (
  <WhenShown>
    <Crossing locale={locale} />
  </WhenShown>
);
export const NumbersPanel = ({ locale }: { locale: Locale }) => (
  <WhenShown>
    <Numbers locale={locale} />
  </WhenShown>
);
export const CodesPanel = ({ locale }: { locale: Locale }) => (
  <WhenShown>
    <Codes locale={locale} />
  </WhenShown>
);
