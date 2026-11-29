import { BarChart } from "@/components/ui/StatCharts";

/** 雷達「一天的節奏」：每小時最多同時收到幾架（近 7 天平均）。/radar 跟首頁的雷達快照共用（2026-11-30 從兩邊各寫一份合併） */
export default function RadarHourly({ hours, height }: { hours: (number | null)[]; height?: string }) {
  return (
    <BarChart
      label="每小時最多同時收到幾架飛機（近 7 天平均）"
      height={height}
      bars={hours.map((v, h) => ({
        key: String(h),
        value: v ?? 0,
        title: v == null ? `${h} 時：還沒有資料` : `${h} 時：平均最多同時 ${v} 架`,
      }))}
      caption={
        <>
          <span>0 時</span>
          <span>6 時</span>
          <span>12 時</span>
          <span>18 時</span>
          <span>23 時</span>
        </>
      }
    />
  );
}
