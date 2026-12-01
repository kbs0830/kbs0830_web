import type { Metadata, Route } from "next";
import Link from "next/link";
import Phrase from "@/components/ui/Phrase";
import { notFound } from "next/navigation";
import RouteTimetable from "@/components/tools/RouteTimetable";
import JsonLd from "@/components/ui/JsonLd";
import PageShell from "@/components/layout/PageShell";
import ToolNote from "@/components/tools/ToolNote";
import { withShare } from "@/lib/site/share-meta";
import { breadcrumbLd } from "@/lib/site/json-ld";
import { allRouteSlugs, DESTINATIONS, ORIGINS, routeInfo, routeSlug, withCode } from "@/lib/tools/popular-routes";
import { BOARD_PERIOD } from "@/lib/tools/route-flights";
import { hm } from "@/lib/tools/flight-calc";

// 熱門航線的飛行距離頁（TODO V3，2026-11-27）：/tools/airport-distance/tpe-fuk。去程＋回程共 70 頁靜態產生，第一句就是答案；
// 2026-12-02：小港看板有資料的航線（高雄出發／飛往高雄，22 頁）首屏加時刻表（RouteTimetable，"use cache" 每 30 分鐘重讀記錄檔；整頁有 ensureStatic，不能每次請求才讀（不能串流）），標題改「X飛Y時刻表」；
// 時刻表放在這裡不另開網址，免得兩頁搶「高雄飛福岡」同一組字。
// 2026-12-01 補那霸、回程頁、時差、直飛班次（只寫查得到出處的班號，見 lib/tools/route-flights.ts）。
// 資料與算法在 lib/tools/popular-routes.ts、flight-calc.ts（跟互動工具共用）。沒有的航線 404。
export const ensureStatic = "navigation";

type Props = { params: Promise<{ route: string }> };

export function generateStaticParams() {
  return allRouteSlugs().map((route) => ({ route }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const r = routeInfo((await params).route);
  if (!r) return {};
  return withShare({
    title: `${r.title} · ${r.from.code} ${r.to.code} — PINGWEI LI`,
    description: r.description,
    alternates: { canonical: `/tools/airport-distance/${r.slug}` },
  });
}

const nf = new Intl.NumberFormat("en-US");
const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";
const href = (slug: string) => `/tools/airport-distance/${slug}` as Route;

export default async function RoutePage({ params }: Props) {
  const r = routeInfo((await params).route);
  if (!r) notFound();
  // 同出發地的其他航點、同目的地的其他出發機場、反方向；回程頁（日本→台灣）兩邊角色對調
  const fromSide = r.inbound ? DESTINATIONS : ORIGINS;
  const toSide = r.inbound ? ORIGINS : DESTINATIONS;
  const sameOrigin = toSide.filter((d) => d.code !== r.to.code).map((d) => routeInfo(routeSlug(r.from.code, d.code))!);
  const sameDest = fromSide.filter((o) => o.code !== r.from.code).map((o) => routeInfo(routeSlug(o.code, r.to.code))!);
  const reverse = routeInfo(routeSlug(r.to.code, r.from.code))!;
  // 沒有資料、而且出發地是台南／台中：指到同目的地有班次資料的高雄頁
  const khhAlt = !r.inbound && r.flights.length === 0 && (r.from.code === "TNN" || r.from.code === "RMQ") ? routeInfo(routeSlug("KHH", r.to.code))! : null;
  const khhHasFlights = khhAlt && khhAlt.flights.length > 0;
  const sideLabel = r.inbound ? "台灣其他機場" : "其他日本城市";

  return (
    <PageShell
      backHref="/tools/airport-distance"
      backLabel="返回機場距離計算"
      eyebrow={`Tools · ${r.from.code} → ${r.to.code}`}
      title={<Phrase>{r.board ? `${r.from.label}飛${r.to.label}時刻表・飛行時間與距離` : `${r.from.label}飛${r.to.label}多久？距離與飛行時間`}</Phrase>}
    >
      <JsonLd
        data={breadcrumbLd([
          { name: "首頁", path: "" },
          { name: "小工具", path: "/tools" },
          { name: "機場距離計算", path: "/tools/airport-distance" },
          { name: `${r.from.label}飛${r.to.label}`, path: `/tools/airport-distance/${r.slug}` },
        ])}
      />
      <p className="text-lg font-light text-(--text) leading-relaxed mb-10">
        {r.answer}
        {r.zone}。
        {r.flights.length > 0 ? `直飛班次：${[...new Set(r.flights.map((x) => x.airline).filter(Boolean))].join("、")}（班號見下方）。` : "本站沒有這條航線的直飛班次資料（見下方說明）。"}
      </p>

      {r.board && (
        <RouteTimetable r={r} />
      )}

      <dl className="grid grid-cols-2 gap-px bg-(--border) border border-(--border) rounded-sm overflow-hidden mb-10">
        {[
          ["直線距離", `${nf.format(Math.round(r.km))} km`, `${nf.format(Math.round(r.miles))} mi`],
          ["粗估飛行時間", hm(r.hours), "含起降、滑行"],
          ["時差", "日本 +1 小時", "日本比台灣快"],
          ["直飛班次", r.flights.length ? `${r.flights.length} 個班號` : "無資料", r.flights.length ? "見下方" : "本站沒有紀錄"],
          ["出發", r.from.name, r.from.code],
          ["抵達", r.to.name, r.to.code],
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

      <section className="mb-10">
        <h2 className="mb-3 text-[11px] text-(--muted) font-mono tracking-[0.2em] uppercase">直飛航空與班號 · Direct flights</h2>
        {r.flights.length > 0 ? (
          <>
            <ul className="mb-3 divide-y divide-(--border) border-y border-(--border)">
              {r.flights.map((f) => (
                <li key={f.code} className="flex items-baseline justify-between gap-4 py-2 text-sm font-light">
                  <span className="text-(--text)">{f.airline ?? "（航空公司對照表沒有）"}</span>
                  <span className="font-mono text-(--muted)">{f.code}</span>
                </li>
              ))}
            </ul>
            <p className="text-xs font-light text-(--muted) leading-relaxed">
              {r.flights.every((f) => f.src === "board")
                ? `出處：高雄小港機場航班看板（政府開放資料），${BOARD_PERIOD}之間實際出現過的班號。`
                : "出處：本站飛行紀錄裡出現過的班號，只能說明這條航線有飛過，不是完整班表，也不保證今天還有。"}
              班表會依季節調整，訂票前請以航空公司或機場官網為準。
            </p>
          </>
        ) : (
          <p className="text-sm font-light text-(--muted) leading-relaxed">
            本站沒有{withCode(r.from)}到{withCode(r.to)}的直飛班次資料，所以不列航空公司與班號（不確定的不寫）。實際有沒有直飛、哪幾家，請查航空公司或機場官網。
            {khhAlt && (
              <>
                {" "}
                本站也沒有{r.from.label}出發的日本直飛紀錄，可以考慮改從高雄小港機場出發：
                <Link href={href(khhAlt.slug)} className={link}>
                  高雄到{r.to.label}
                </Link>
                {khhHasFlights ? "，本站的看板紀錄有直飛班次。" : "。"}
              </>
            )}
          </p>
        )}
      </section>

      <p className="text-sm font-light text-(--muted) leading-relaxed mb-10">
        反方向：
        <Link href={href(reverse.slug)} className={link}>
          {r.to.label}飛{r.from.label}
        </Link>
        。想查別的航線？用{" "}
        <Link href={`/tools/airport-distance?from=${r.from.code}&to=${r.to.code}` as Route} className={link}>
          機場距離計算
        </Link>
        ，輸入任兩個三碼機場代碼（全球約 3,200 個）。
        {!r.inbound && r.to.code === "FUK" && (
          <>
            {" "}
            今天台灣飛福岡有哪些直飛班機，看{" "}
            <Link href="/tools/taiwan-fukuoka" className={link}>
              台灣 ⇄ 福岡直飛班機
            </Link>
            。
          </>
        )}
      </p>

      <section className="mb-10">
        <h2 className="mb-3 text-[11px] text-(--muted) font-mono tracking-[0.2em] uppercase">從{r.from.label}飛{sideLabel}</h2>
        <ul className="flex flex-wrap gap-x-6 gap-y-1">
          {sameOrigin.map((x) => (
            <li key={x.slug}>
              <Link href={href(x.slug)} className="inline-block py-1.5 text-sm font-light text-(--text) hover:text-(--accent) transition-colors">
                {x.to.label} <span className="text-(--muted) font-mono text-xs">{nf.format(Math.round(x.km / 10) * 10)} km</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="mb-3 text-[11px] text-(--muted) font-mono tracking-[0.2em] uppercase">{r.inbound ? `從日本其他機場飛${r.to.label}` : `從台灣其他機場飛${r.to.label}`}</h2>
        <ul className="flex flex-wrap gap-x-6 gap-y-1">
          {sameDest.map((x) => (
            <li key={x.slug}>
              <Link href={href(x.slug)} className="inline-block py-1.5 text-sm font-light text-(--text) hover:text-(--accent) transition-colors">
                {x.from.label} <span className="text-(--muted) font-mono text-xs">{nf.format(Math.round(x.km / 10) * 10)} km</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <ToolNote>
        <p>
          {withCode(r.from)}到{withCode(r.to)}：距離是兩個機場座標之間的大圓距離（地球表面最短的路線，球面近似），座標來自 OurAirports（公共領域的開放資料）。
          飛行時間用 800 km/h 加 30 分鐘起降粗估，實際會因為風向、航路、機型差不少（往東飛通常比較快）。
        </p>
        <p>距離、時間、時差由程式計算；航空公司與班號只放查得到出處的（出處寫在「直飛航空與班號」那一段），沒有資料的航線不列，不靠記憶補。</p>
      </ToolNote>
    </PageShell>
  );
}
