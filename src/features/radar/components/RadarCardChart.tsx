"use client";

import type { ReactNode } from "react";
import { useJson, useMediaQuery } from "@/shared/client/hooks";
import { useLocale } from "@/shared/client/use-locale";
import { nf } from "@/shared/format";
import { RadarSnapshotBody, RadarStatusLine, type RadarSnapshotData } from "@/features/radar/components/RadarSnapshot";

// 首頁作品卡「自架 FR24 雷達站」的大圖。
//   - TODO R6（2026-11-28）第一版：舊截圖上面淡入一張另外寫的小圖（現在幾架、今天幾架、長條圖）——載入時先看到舊截圖，
//     內容也跟作品頁的 RadarSnapshot 對不起來（兩份程式各寫各的）
//   - 2026-12-02（改版，使用者：「我要網站改版！」）：直接放作品頁同一份內容（RadarSnapshotBody 卡片版：狀態、四個數字、一天的節奏），
//     舊截圖不再先出現；只有抓不到資料（API 掛了、沒設雷達）才退回截圖（fallback，由 PortfolioSection 給）。
//     載入中先畫好同樣的框跟「讀取中…」，框是固定 16:9，資料到了不會版面位移
//   - 只在 640px 以上抓：手機版卡片不顯示大圖（只有左邊的小圖示），display:none 的東西不該多打一次 API
//   - 隱私同 /radar：只有數字跟時段，沒有位置（/api/radar 只回 summarize() 挑過的欄位）
//   - 英文首頁（/en）：字全換英文（e2e/i18n.spec.ts 會擋漢字）
export default function RadarCardChart({ fallback }: { fallback: ReactNode }) {
  // server 端是 null（還不知道寬度）：先畫載入中的框；手機 hydrate 後整塊拿掉（反正被 hidden 蓋住）。
  // useJson 一 mount 就抓，所以確定是寬螢幕才 mount Live
  const wide = useMediaQuery("(width >= 640px)");
  const en = useLocale() === "en";
  if (wide === false) return null;
  return wide ? <Live en={en} fallback={fallback} /> : <Frame en={en} d={null} />;
}

function Live({ en, fallback }: { en: boolean; fallback: ReactNode }) {
  const d = useJson<RadarSnapshotData>("/api/radar?hours=1");
  if (d === "error" || (d && (!d.configured || !d.hours))) return <>{fallback}</>;
  return <Frame en={en} d={d} />;
}

function Frame({ en, d }: { en: boolean; d: RadarSnapshotData | null }) {
  return (
    // 底色 --surface 跟其他卡片的封面一樣；裡面的數字格是 --bg，跟作品頁的快照同一個樣子
    // 內距 px-8 py-6：跟其他作品卡封面裡那張圓角視窗的留白差不多（左右約 38px、上下約 22px），長條圖不會貼到卡片內文
    <div aria-busy={!d} className="@container absolute inset-0 flex flex-col bg-(--surface) px-8 py-6">
      <div className="flex items-baseline justify-between gap-4">
        <RadarStatusLine d={d} en={en} />
        {/* 框窄、數字格收起來的時候（RadarSnapshotBody）至少留「今天幾架」 */}
        {d?.today ? (
          <p className="@md:hidden text-xs font-mono text-(--muted)">
            {en ? `${nf.format(d.today.unique)} today` : `今天 ${nf.format(d.today.unique)} 架`}
          </p>
        ) : null}
      </div>
      {d?.hours ? (
        <div className="enter-fade flex-1 min-h-0 flex flex-col">
          <RadarSnapshotBody d={{ ...d, hours: d.hours }} en={en} compact />
        </div>
      ) : null}
    </div>
  );
}
