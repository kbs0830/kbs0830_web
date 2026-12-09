import type { Route } from "next";
import type { RouteInfo } from "@/features/airport-distance/lib/popular-routes";
import { loadCityNow, loadYenToday, type YenQuote } from "@/features/japan-weather/lib/route-cards";
import { cityOfAirport } from "@/features/japan-weather/lib/route-weather-links";
import { cityMonthInfo } from "@/features/japan-weather/lib/fukuoka-climate";
import { cityMonthInfoEn } from "@/features/japan-month/lib/climate-en";
import { MONTH_EN, weatherEn } from "@/features/japan-weather/lib/city-guide-en";
import { jpCity } from "@/shared/registry/weather-cities";
import { localeHref, type Locale } from "@/shared/i18n/config";
import { nf } from "@/shared/format";
import { Card, CardLink, Lead } from "@/features/japan-weather/components/route-weather/cards";

// 航線頁的互連卡片（2026-12-07）：放在第一屏答案下面（手機）／桌機右側欄。
// ① 目的地天氣：只有「台灣→日本」而且目的地城市有天氣頁才放（回程頁的目的地是台灣、地方機場沒有天氣頁）。
//    一句話＝現在幾度（30 分鐘快取）＋這個月平均幾度、穿什麼（氣候平均，features/japan-weather/lib/fukuoka-climate.ts）。現在幾度讀不到就只寫這個月。
// ② 日幣：今天 1 萬日幣大約多少台幣（5 家銀行現金牌價，伺服器端算好）。台灣人買日幣看「現金賣出」最便宜的；
//    日文頁的讀者是日本人在台灣換台幣，看「現金買入」最高的。

const BANK_ZH: Record<YenQuote["bank"], string> = { bot: "台灣銀行", esun: "玉山銀行", mega: "兆豐銀行", sinopac: "永豐銀行", hncb: "華南銀行" };
const BANK_EN: Record<YenQuote["bank"], string> = { bot: "Bank of Taiwan", esun: "E.SUN", mega: "Mega", sinopac: "SinoPac", hncb: "Hua Nan" };
const BANK_JA: Record<YenQuote["bank"], string> = { bot: "台湾銀行", esun: "玉山銀行", mega: "兆豊銀行", sinopac: "永豊銀行", hncb: "華南銀行" };

const twd10k = (rate: number) => nf.format(Math.round(rate * 10000));

async function WeatherCard({ r, locale }: { r: RouteInfo; locale: Locale }) {
  const id = r.inbound ? null : cityOfAirport(r.to.code);
  if (!id || locale === "ja") return null;
  const { month, now } = await loadCityNow(id);
  const c = jpCity(id);
  const en = locale === "en";
  const info = cityMonthInfo(id, month)!;
  const tier = en ? cityMonthInfoEn(id, month)!.outfit.tier : info.outfit.tier;
  // 卡片只要一句話：月平均取整數（月份頁本身有小數）
  const low = Math.round(info.city.low);
  const high = Math.round(info.city.high);
  const weatherHref = localeHref(locale, `/tools/${c.slug}` as Route);
  const monthHref = localeHref(locale, `/tools/${c.slug}/${month}` as Route);
  return (
    <Card title={en ? `${c.en} weather` : `${c.zh}天氣 · 穿什麼`}>
      <Lead>
        {en ? (
          <>
            {now && (
              <>
                It is <span className="font-mono text-(--accent)">{now.temp}°C</span> in {c.en} right now ({weatherEn(now.label).toLowerCase()}).{" "}
              </>
            )}
            {MONTH_EN[month - 1]} averages {low}–{high}°C, so pack for &ldquo;{tier}&rdquo;.
          </>
        ) : (
          <>
            {now && (
              <>
                {c.zh}現在 <span className="font-mono text-(--accent)">{now.temp}°C</span>（{now.label}）；
              </>
            )}
            {month} 月平均 {low}～{high}°C，穿「{tier}」。
          </>
        )}
      </Lead>
      <div className="mt-2">
        <CardLink href={weatherHref} track={`route-wx:${id}`}>
          {en ? `${c.en}: next few days & what to wear` : `${c.zh}這幾天天氣與穿著`}
        </CardLink>
        <CardLink href={monthHref} track={`route-wx-month:${id}`}>
          {en ? `What to wear in ${c.en} in ${MONTH_EN[month - 1]}` : `${c.zh} ${month} 月穿什麼`}
        </CardLink>
      </div>
    </Card>
  );
}

async function YenCard({ locale }: { locale: Locale }) {
  const yen = await loadYenToday();
  const ja = locale === "ja";
  const en = locale === "en";
  const q = ja ? yen?.buy : yen?.sell;
  return (
    <Card title={en ? "Yen today" : ja ? "円⇄台湾ドル" : "日幣今天多少"}>
      <Lead>
        {q ? (
          en ? (
            <>
              ¥10,000 costs about <span className="font-mono text-(--accent)">NT${twd10k(q.rate)}</span> in cash today (cheapest of 5 Taiwanese banks: {BANK_EN[q.bank]}, {q.rate}).
            </>
          ) : ja ? (
            <>
              1万円は、台湾の銀行で約 <span className="font-mono text-(--accent)">NT${twd10k(q.rate)}</span> に両替できます（5行のうち現金買取レートが最も高い{BANK_JA[q.bank]}：{q.rate}）。
            </>
          ) : (
            <>
              今天 1 萬日幣約 <span className="font-mono text-(--accent)">NT${twd10k(q.rate)}</span>（5 家銀行現金賣出最便宜：{BANK_ZH[q.bank]} {q.rate}）。
            </>
          )
        ) : en ? (
          "Today's bank rates are temporarily unavailable."
        ) : ja ? (
          "今日のレートを一時的に取得できません。"
        ) : (
          "今天的銀行牌價暫時讀不到。"
        )}
      </Lead>
      <div className="mt-2">
        <CardLink href={localeHref(locale, "/tools/jpy")} track="route-jpy">
          {en ? "Compare yen rates at 5 banks" : ja ? "円⇄台湾ドル：銀行5行のレート比較" : "日幣換匯：5 家銀行比價"}
        </CardLink>
      </div>
    </Card>
  );
}

/** 航線頁的互連卡片（天氣＋日幣）。Server Component，資料是 "use cache" 的（整頁仍是預先產生） */
export default function RouteCards({ r, locale }: { r: RouteInfo; locale: Locale }) {
  return (
    <>
      <WeatherCard r={r} locale={locale} />
      <YenCard locale={locale} />
    </>
  );
}
