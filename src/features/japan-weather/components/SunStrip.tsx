import type { Locale } from "@/shared/i18n/config";
import { clockText, daylightText, type SunDay } from "@/features/japan-weather/lib/sun-text";

// 日出、日落、白天長度（2026-12-02）：一排三格，手機 390px 一眼看懂（圖示＋時間，小字標籤在下面）。
// 時間是日本標準時間；計算方式寫在頁面的 ToolNote。純 Server Component、圖示是內嵌 SVG（沒有圖檔請求）。

const icon = { width: 18, height: 18, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.5, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true, className: "shrink-0 text-(--muted)" } as const;

const SunriseIcon = () => (
  <svg {...icon}>
    <path d="M4 18h16M7 18a5 5 0 0 1 10 0M12 4v5M9.5 6.5 12 4l2.5 2.5" />
  </svg>
);
const SunsetIcon = () => (
  <svg {...icon}>
    <path d="M4 18h16M7 18a5 5 0 0 1 10 0M12 9V4M9.5 6.5 12 9l2.5-2.5" />
  </svg>
);
const DaylightIcon = () => (
  <svg {...icon}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4" />
  </svg>
);

/** 英文的 "4:03 pm"：am／pm 縮小一點，手機三格才排得下（320px 排不下時 pm 自己換到下一行，不會被截掉） */
function Clock({ value }: { value: string }) {
  const m = value.match(/^(\d+:\d+) (am|pm)$/);
  if (!m) return value;
  return (
    <>
      {m[1]} <span className="text-[11px] text-(--muted)">{m[2]}</span>
    </>
  );
}

const LABELS = {
  "zh-Hant": { rise: "日出", set: "日落", day: "白天" },
  ja: { rise: "日の出", set: "日の入り", day: "昼の長さ" },
  en: { rise: "Sunrise", set: "Sunset", day: "Daylight" },
} as const;

export default function SunStrip({ sun, locale }: { sun: SunDay; locale: Locale }) {
  const l = LABELS[locale];
  const cells = [
    { key: "rise", icon: <SunriseIcon />, value: <Clock value={clockText(sun.sunrise, locale)} />, label: l.rise },
    { key: "set", icon: <SunsetIcon />, value: <Clock value={clockText(sun.sunset, locale)} />, label: l.set },
    { key: "day", icon: <DaylightIcon />, value: daylightText(sun.daylight, locale), label: l.day },
  ];
  return (
    <dl className="grid grid-cols-[1fr_1fr_1.3fr] gap-px overflow-hidden rounded-sm border border-(--border) bg-(--border)">
      {cells.map((c) => (
        <div key={c.key} className="bg-(--bg) px-2.5 py-3">
          <dt className="flex items-center gap-1.5 text-[11px] font-mono tracking-wide text-(--muted)">
            {c.icon}
            {c.label}
          </dt>
          <dd className="mt-1.5 font-mono text-[15px] leading-snug text-(--text)">{c.value}</dd>
        </div>
      ))}
    </dl>
  );
}
