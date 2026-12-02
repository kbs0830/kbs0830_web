import type { Metadata } from "next";
import ThsrNumbersView from "@/components/thsr/ThsrNumbersView";
import { withShare } from "@/lib/site/share-meta";
import { OWNER_NAME } from "@/lib/site/site";

// 2026-12-02：高鐵車次編號的秘密。對照時刻表驗證過的規律（單數南下、四位數是限定星期的班次…），不是官方規則。
export const metadata: Metadata = withShare({
  title: `高鐵車次編號的秘密：單數南下、百位數代表什麼？ · THSR Train Numbers — ${OWNER_NAME}`,
  description: "輸入高鐵車次，看方向、停哪幾站、哪幾天行駛；列出對照時刻表驗證過的編號規律（單數南下雙數北上、四位數是限定星期的班次、8 開頭停滿 12 站），標明依哪一版時刻表觀察。",
  alternates: { canonical: "/tools/thsr-train-numbers" },
});

export default function Page() {
  return <ThsrNumbersView />;
}
