import type { Route } from "next";
import Link from "next/link";
import JsonLd from "@/shared/ui/JsonLd";
import PageShell from "@/shared/layout/PageShell";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import RouteTimetable from "@/features/airport-distance/components/RouteTimetable";
import RouteBothWays from "@/features/airport-distance/components/RouteBothWays";
import { breadcrumbLd } from "@/shared/site/json-ld";
import { DESTINATIONS, ORIGINS, routeInfo, routeSlug, type RouteInfo } from "@/features/airport-distance/lib/popular-routes";
import { AIRPORT_JA, routeJa, withCodeJa } from "@/features/airport-distance/lib/popular-routes-ja";
import { AIR_SCHEDULE_UPDATED } from "@/features/airport-distance/lib/air-schedule";
import { hm, roundDist } from "@/features/airport-distance/lib/flight-calc";
import AnswerLayout from "@/features/japan-weather/components/route-weather/AnswerLayout";
import RouteCards from "@/features/japan-weather/components/route-weather/RouteCards";
import { AsideLinks, AsideSummary } from "@/features/japan-weather/components/route-weather/cards";
import { minutesText, scheduledMinutes } from "@/features/japan-weather/lib/route-weather-links";

// 熱門航線頁の日本語版（2026-12-02 日文版第一階段）：日本の空港から台湾の空港へ向かう35路線（/ja/tools/airport-distance/fuk-tpe など）。
// 中文・英文版の AirportRouteView と同じ構成（答え → 時刻表 → 数字 → 直行便 → ほかの路線 → 説明）で、文章だけ日本語。
// 往路（台湾発）の日本語版はないので、「反対方向」のリンクは英語版へ（言語を明記）。
// 2026-12-07：答えの下に「円⇄台湾ドル」カード（到着地が台湾なので天気カードはなし）。1024px 以上は2段組み・右側を sticky（AnswerLayout）
const nf = new Intl.NumberFormat("en-US");
const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";
const href = (slug: string) => `/ja/tools/airport-distance/${slug}` as Route;

export default function AirportRouteJaView({ r }: { r: RouteInfo }) {
  const ja = routeJa(r);
  const flights = ja.flights;
  const s = r.sched;
  const first = s ? flights.find((f) => f.code === s.first) : null;
  const last = s ? flights.find((f) => f.code === s.last) : null;
  const from = AIRPORT_JA[r.from.code];
  const to = AIRPORT_JA[r.to.code];
  // 日本発（回程）だけ日本語版がある：同じ出発地の台湾の別空港、同じ到着地への日本の別空港
  // 地方機場只有桃園線（only: ["TPE"]），其他組合沒有頁：routeInfo 回 null 的要濾掉
  const sameOrigin = ORIGINS.filter((o) => o.code !== r.to.code).map((o) => routeInfo(routeSlug(r.from.code, o.code))).filter((x) => x !== null);
  const sameDest = DESTINATIONS.filter((d) => d.code !== r.from.code).map((d) => routeInfo(routeSlug(d.code, r.to.code))).filter((x) => x !== null);
  const reverse = routeInfo(routeSlug(r.to.code, r.from.code))!;
  const airlines = [...new Set(flights.map((x) => x.airline).filter(Boolean))].join("、");
  const sched = scheduledMinutes(r);
  const weekly = flights.reduce((n, f) => n + f.weekly, 0);
  const arrow = (x: RouteInfo) => `${AIRPORT_JA[x.from.code].label}→${AIRPORT_JA[x.to.code].label}`;
  const sideTime = (x: RouteInfo) => {
    const m = scheduledMinutes(x);
    return m !== null ? minutesText(m, "ja") : `約${minutesText(Math.round(x.hours * 60), "ja")}`;
  };
  const title = r.board ? `${from.label}から${to.label}の直行便 時刻表・飛行時間と距離` : `${from.label}から${to.label}までの飛行時間と距離`;

  return (
    <PageShell
      locale="ja"
      backHref="/ja/tools"
      backLabel="旅行ツール一覧"
      eyebrow={`Tools · ${r.from.code} → ${r.to.code}`}
      title={title}
    >
      <JsonLd
        data={breadcrumbLd([
          { name: "ホーム", path: "/ja" },
          { name: "旅行ツール", path: "/ja/tools" },
          { name: `${from.label}から${to.label}`, path: `/ja/tools/airport-distance/${r.slug}` },
        ])}
      />
      <AnswerLayout
        asideLabel="要点と関連ページ"
        top={
          <>
      {s && first && last && (
        // 2026-12-14：検索結果にない「週何便・何時発」を最初に（中文版の第一屏と同じ考え方）
        <dl className="grid grid-cols-2 gap-px bg-(--border) border border-(--border) rounded-sm overflow-hidden mb-6">
          {[
            ["直行便", `週${s.weekly}便`, `${s.airlines}社`],
            ...(s.first === s.last ? [["出発（現地時間）", first.dep, `${to.label} ${first.arr}着`]] : [["始発便", first.dep, `${to.label} ${first.arr}着`], ["最終便", last.dep, `${to.label} ${last.arr}着`]]),
            ["時刻表の所要時間", hm(s.min / 60, "ja"), s.other !== null ? `台湾発 ${hm(s.other / 60, "ja")}` : "台湾交通部TDX"],
          ].map(([term, value, sub]) => (
            <div key={term} className="bg-(--bg) px-4 py-4 flex flex-col-reverse">
              <dt className="text-[11px] text-(--muted) font-mono tracking-wide">
                {term}
                <span className="block mt-0.5">{sub}</span>
              </dt>
              <dd className="text-xl font-light text-(--text) font-mono mb-1">{value}</dd>
            </div>
          ))}
        </dl>
      )}
      <p className={`text-lg font-light text-(--text) leading-relaxed ${s ? "mb-4" : "mb-10"}`}>
        {ja.answer}
        {ja.zone}。
        {flights.length > 0 ? `直行便：${airlines}（便名は下にあります）。` : "このサイトにはこの路線の直行便のデータがありません（下の説明をご覧ください）。"}
      </p>
      {s && (
        <p className="mb-10 text-sm font-light">
          <a href="#direct-flights" className={`inline-block py-2 ${link}`}>
            全{flights.length}便の時刻と運航曜日を見る ↓
          </a>
        </p>
      )}
      <RouteBothWays r={r} locale="ja" />
          </>
        }
        aside={
          <>
            <AsideSummary
              label="要点"
              big={`${arrow(r)} ${ja.flightTime}`}
              lines={[
                `直線距離 ${nf.format(roundDist(r.km))} km`,
                weekly > 0 ? `直行便 週${weekly}便${sched !== null ? `・時刻表で約${minutesText(sched, "ja")}` : ""}` : "直行便のデータなし",
              ]}
            />
            <RouteCards r={r} locale="ja" />
            <AsideLinks title={`ほかの空港→${to.label}`} items={sameDest.map((x) => ({ href: href(x.slug), label: arrow(x), sub: sideTime(x), track: `side-route:${x.slug}` }))} />
          </>
        }
      >

      {r.board && <RouteTimetable r={r} locale="ja" />}

      <dl className="grid grid-cols-2 lg:grid-cols-3 gap-px bg-(--border) border border-(--border) rounded-sm overflow-hidden mb-10">
        {[
          ["直線距離", `${nf.format(roundDist(r.km))} km`, `${nf.format(roundDist(r.miles))} mi`],
          ["飛行時間の目安", hm(r.hours, "ja"), "離着陸・地上走行を含む"],
          ["時差", "日本 +1 時間", "日本のほうが台湾より早い"],
          ["直行便", flights.length ? `${flights.length} 便名` : "データなし", flights.length ? "下をご覧ください" : "このサイトに記録なし"],
          ["出発", from.name, r.from.code],
          ["到着", to.name, r.to.code],
        ].map(([term, value, sub]) => (
          <div key={term} className="bg-(--bg) px-4 py-4 flex flex-col-reverse">
            <dt className="text-[11px] text-(--muted) font-mono tracking-wide">
              {term}
              <span className="block mt-0.5">{sub}</span>
            </dt>
            <dd className="text-xl font-light text-(--text) font-mono mb-1">{value}</dd>
          </div>
        ))}
      </dl>

      <section id="direct-flights" className="mb-10 scroll-mt-24">
        <h2 className="mb-3 text-[11px] text-(--muted) font-mono tracking-[0.2em] uppercase">直行便の航空会社と便名</h2>
        {flights.length > 0 ? (
          <>
            <ul className="mb-3 divide-y divide-(--border) border-y border-(--border)">
              {flights.map((f) => (
                <li key={f.code} className="flex items-baseline justify-between gap-4 py-2 text-sm font-light">
                  <span className="text-(--text)">
                    {f.airline ?? "（航空会社の対応表にありません）"}
                    <span className="block text-xs text-(--muted)">
                      {f.days} · {f.dep}→{f.arr} · 週{f.weekly}便
                    </span>
                  </span>
                  <span className="font-mono text-(--muted)">{f.code}</span>
                </li>
              ))}
            </ul>
            <p className="text-xs font-light text-(--muted) leading-relaxed">
              {`出典：台湾交通部TDXの航空定期ダイヤ（${AIR_SCHEDULE_UPDATED}更新）。週の便数は以後4週間の平均で、コードシェア便は1便として数えています。時刻は現地時間です。`}
              ダイヤは季節で変わりますので、ご予約の前に航空会社や空港の公式サイトでご確認ください。
            </p>
          </>
        ) : (
          <p className="text-sm font-light text-(--muted) leading-relaxed">
            このサイトには{withCodeJa(r.from.code)}から{withCodeJa(r.to.code)}への直行便のデータがないため、航空会社と便名は載せていません（不確かなことは書かない方針です）。直行便があるか、どの会社が飛ばしているかは、航空会社や空港の公式サイトでご確認ください。
          </p>
        )}
      </section>

      <p className="text-sm font-light text-(--muted) leading-relaxed mb-10">
        反対方向（台湾発）：
        <Link href={`/en/tools/airport-distance/${reverse.slug}` as Route} className={link} lang="en" hrefLang="en">
          {reverse.from.labelEn} to {reverse.to.labelEn}（英語）
        </Link>
        。ほかの路線は、空港コードを2つ入れて距離と時間を計算できる
        {/* 不帶 ?from=&to=：帶參數的網址 canonical 指回計算機，Google 會把每條航線各算一個「替代頁面」（2026-12-03 Search Console 通知，182 個） */}
        <Link href={"/en/tools/airport-distance" as Route} className={`ml-1 ${link}`} lang="en" hrefLang="en">
          Airport Distance（英語）
        </Link>
        をご利用ください（世界の約3,200空港に対応）。
        {r.from.code === "FUK" && (
          <>
            {" "}今日の台湾⇄福岡の直行便は
            <Link href="/ja/tools/taiwan-fukuoka" className={`mx-1 ${link}`}>
              台湾⇄福岡 直行便
            </Link>
            で確認できます。
          </>
        )}
      </p>

      <section className="mb-10">
        <h2 className="mb-3 text-[11px] text-(--muted) font-mono tracking-[0.2em] uppercase">{from.label}から台湾のほかの空港へ</h2>
        <ul className="flex flex-wrap gap-x-6 gap-y-1">
          {sameOrigin.map((x) => (
            <li key={x.slug}>
              <Link href={href(x.slug)} className="inline-block py-1.5 text-sm font-light text-(--text) hover:text-(--accent) transition-colors">
                {AIRPORT_JA[x.to.code].label} <span className="text-(--muted) font-mono text-xs">{nf.format(roundDist(x.km))} km</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="mb-3 text-[11px] text-(--muted) font-mono tracking-[0.2em] uppercase">日本のほかの空港から{to.label}へ</h2>
        <ul className="flex flex-wrap gap-x-6 gap-y-1">
          {sameDest.map((x) => (
            <li key={x.slug}>
              <Link href={href(x.slug)} className="inline-block py-1.5 text-sm font-light text-(--text) hover:text-(--accent) transition-colors">
                {AIRPORT_JA[x.from.code].label} <span className="text-(--muted) font-mono text-xs">{nf.format(roundDist(x.km))} km</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <ToolFaq href="" locale="ja" items={ja.faq} />

      <ToolNote locale="ja">
        <p>
          {withCodeJa(r.from.code)}から{withCodeJa(r.to.code)}：距離は、2つの空港の座標のあいだの大圏距離（地球の表面を通る最短経路、球面での近似）です。座標は OurAirports（パブリックドメインのオープンデータ）によります。
          飛行時間は時速800kmに離着陸の30分を足した概算で、実際は風向き・航路・機材でかなり変わります（東向きに飛ぶほうがふつうは速くなります）。
        </p>
        <p>距離・時間・時差はプログラムで計算した値です。航空会社と便名は出典を確認できたものだけを載せています（出典は「直行便の航空会社と便名」の欄に書いてあります）。データのない路線は、記憶で補わず何も載せません。</p>
      </ToolNote>
      </AnswerLayout>
    </PageShell>
  );
}
