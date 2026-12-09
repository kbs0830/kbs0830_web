import type { Metadata } from "next";
import { withShare } from "@/shared/site/share-meta";
import TraView from "@/features/tra/components/TraView";
import { OWNER_NAME } from "@/shared/site/site";

// 台鐵小工具（2026-12-02 合併；12-03 改交通共用版型）：頁面本體在 features/tra/components/TraView.tsx（中英共用），這裡只剩 metadata。
// 分頁 key＝live／crossing／numbers／codes（網址 #codes 直接開那一頁；舊的 #trains 轉到 #numbers/type）
export const metadata: Metadata = withShare({
  title: `台鐵即時誤點、交會查詢、車次怎麼看、注音略號、車種辨識 · Taiwan Railway Guide — ${OWNER_NAME}`,
  description: "台鐵小工具：看全線與單班車、各車站的即時誤點（交通部 TDX，每 3 分鐘更新）；輸入車次，看這班車沿途幾點幾分在哪裡跟哪些列車交會、被誰超車（依每日時刻表推算）；輸入車次看是自強號、莒光號還是區間車與順逆行；查車站的注音電報略號（臺北ㄊㄞ、臺中ㄊㄓ）；回答幾個問題辨識普悠瑪、太魯閣、EMU3000、推拉式自強號與區間快車。附出處。",
  alternates: { canonical: "/tools/tra" },
});

export default function TraPage() {
  return <TraView />;
}
