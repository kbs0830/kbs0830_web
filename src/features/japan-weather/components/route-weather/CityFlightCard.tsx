import type { Route } from "next";
import { flightsToCity, minutesText } from "@/features/japan-weather/lib/route-weather-links";
import type { JpCityId } from "@/shared/registry/weather-cities";
import { localeHref, type Locale } from "@/shared/i18n/config";
import { Card, CardLink, Lead } from "@/features/japan-weather/components/route-weather/cards";

// 天氣頁（現在／每月）的互連卡片（2026-12-07）：「從台灣飛過去多久」，連到航線頁。
// 有直飛的航線優先（TDX 航空表定，build 時就有的 JSON），時間用表定起降時間算的實際飛行時間（中位數）；沒有直飛才用粗估。
// 日文頁連日本出發（回程）的航線頁，所以寫「台湾までの飛行時間」。靜態資料，不需要 Suspense。

export default function CityFlightCard({ id, locale }: { id: JpCityId; locale: Locale }) {
  const list = flightsToCity(id, locale);
  if (list.length === 0) return null;
  const ja = locale === "ja";
  const en = locale === "en";
  const direct = list.filter((x) => x.direct);
  const t = (m: number) => minutesText(m, locale);
  // 一句話：直飛的前兩條「桃園→福岡 約 2 小時 20 分、高雄→福岡 約 2 小時」；沒有直飛就寫粗估
  const lead = direct.slice(0, 2).map((x) => (en ? `${x.label} about ${t(x.minutes)}` : ja ? `${x.label} 約${t(x.minutes)}` : `${x.label} 約 ${t(x.minutes)}`));
  const est = list.toSorted((a, b) => a.minutes - b.minutes)[0];
  return (
    <Card title={en ? "Flying from Taiwan" : ja ? "台湾までの飛行時間" : "從台灣飛過去多久"}>
      <Lead>
        {lead.length
          ? en
            ? `Direct: ${lead.join(", ")} (scheduled times).`
            : ja
              ? `直行便：${lead.join("、")}（時刻表ベース）。`
              : `直飛：${lead.join("、")}（表定時間）。`
          : en
            ? `No direct flights on record here; the flight itself is roughly ${t(est.minutes)} (estimate).`
            : ja
              ? `直行便のデータはありません。飛行時間の目安は約${t(est.minutes)}です。`
              : `本站沒有直飛資料，粗估飛行約 ${t(est.minutes)}。`}
      </Lead>
      <div className="mt-2">
        {list.map((x) => (
          <CardLink
            key={x.slug}
            href={localeHref(locale, `/tools/airport-distance/${x.slug}` as Route)}
            track={`wx-flight:${x.slug}`}
            sub={x.direct ? (en ? `${x.weekly}/wk` : ja ? `週${x.weekly}便` : `每週 ${x.weekly} 班`) : en ? `~${t(x.minutes)}` : ja ? `約${t(x.minutes)}` : `粗估 ${t(x.minutes)}`}
          >
            {x.label}
          </CardLink>
        ))}
      </div>
    </Card>
  );
}
