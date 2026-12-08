import { BarChart } from "@/components/ui/StatCharts";

/**
 * 雷達「一天的節奏」：每小時最多同時收到幾架（近 7 天平均）。/radar、雷達站作品頁、首頁作品卡共用（2026-11-30 合併；12-02 首頁卡也改用）。
 * en：英文首頁的作品卡；sparse：框比較窄時，下面的時刻只標 0／12／23
 */
export default function RadarHourly({
  hours,
  height,
  en = false,
  sparse = false,
  showMax = false,
}: {
  hours: (number | null)[];
  height?: string;
  en?: boolean;
  sparse?: boolean;
  /** 標出最高的那個小時（2026-12-08，/radar 用；12-07 的右上角「最多 N 架」改成貼在那根柱子上，連哪個小時一起標） */
  showMax?: boolean;
}) {
  const top = Math.max(0, ...hours.map((v) => v ?? 0));
  const peakHour = hours.findIndex((v) => (v ?? 0) === top);
  const hourLabel = (h: number) => (en ? `${h}:00` : `${h} 時`);
  return (
    <BarChart
      label={en ? "Peak aircraft tracked at once, by hour (7-day average)" : "每小時最多同時收到幾架飛機（近 7 天平均）"}
      height={height}
      peak={showMax && top > 0 ? { index: peakHour, text: en ? `Peak ${hourLabel(peakHour)} · ${top}` : `尖峰 ${hourLabel(peakHour)} · ${top} 架` } : undefined}
      bars={hours.map((v, h) => ({
        key: String(h),
        value: v ?? 0,
        title:
          v == null
            ? en ? `${hourLabel(h)}: no data yet` : `${hourLabel(h)}：還沒有資料`
            : en ? `${hourLabel(h)}: up to ${v} at once on average` : `${hourLabel(h)}：平均最多同時 ${v} 架`,
      }))}
      caption={
        <>
          {(sparse ? [0, 12, 23] : [0, 6, 12, 18, 23]).map((h) => (
            <span key={h}>{hourLabel(h)}</span>
          ))}
        </>
      }
    />
  );
}
