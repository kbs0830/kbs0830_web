import Link from "next/link";
import IntercityList, { type IntercityItem } from "@/features/japan-intercity/components/IntercityList";
import { AREAS, AXIS_MAX, CHECKED, ROUTES, SEASON_NOTE, SRC, fastest, timeShort, timeText, yen, type Option, type Route } from "@/features/japan-intercity/lib/japan-intercity";

// 日本城市間交通時間（2026-12-08）的本體：每條路線一張卡，卡上一條「時間長條」當圖（一格＝1 小時，滿格 4 小時），
// 每條一列（<details>：收起來是名稱＋長條＋一行重點，點開是白話、提醒、出處），22 條放在同一把尺上，一眼看出「關西三城 30 分鐘級、東京大阪 2.5 小時、札幌函館將近 4 小時」。表格只當補充（這頁沒有表格）。
// 顏色只用強調色：深色＝最快那幾班、淺色＝同一種車慢一點的班次（min～max）。

const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";
const HOUR_PCT = (60 / AXIS_MAX) * 100;

/** 日文車名「…」不從中間斷行（手機上「の／ぞみ」很難讀） */
function Jp({ text }: { text: string }) {
  return text.split(/(「[^」]+」)/).map((part, i) => (i % 2 ? <span key={i} className="whitespace-nowrap">{part}</span> : part));
}

function TimeBar({ o }: { o: Option }) {
  const a = (o.min / AXIS_MAX) * 100;
  const b = (o.max / AXIS_MAX) * 100;
  return (
    <div
      aria-hidden
      className="relative mt-2 h-2 overflow-hidden rounded-full bg-(--surface)"
      style={{ backgroundImage: `repeating-linear-gradient(to right, transparent 0 calc(${HOUR_PCT}% - 1px), var(--border) calc(${HOUR_PCT}% - 1px) ${HOUR_PCT}%)` }}
    >
      <div className="absolute inset-y-0 left-0 rounded-full bg-(--accent)" style={{ width: `${a}%` }} />
      {b > a && <div className="absolute inset-y-0 rounded-r-full bg-(--accent) opacity-35" style={{ left: `${a}%`, width: `${b - a}%` }} />}
    </div>
  );
}

function OptionDetail({ o }: { o: Option }) {
  return (
    <div className="mt-3 text-xs font-light leading-relaxed text-(--muted)">
      <p className="text-(--text)">
        <Jp text={o.name} />
        {o.stations && <span className="whitespace-nowrap">（{o.stations}）</span>}：{timeText(o)}
      </p>
      <p>
        {o.freq ?? "班次請看官方時刻表"}
        {o.more && <>（<Jp text={o.more} />）</>}；{o.fare ? `${o.fare.what} ${yen(o.fare.yen)}` : "票價請看官方"}
      </p>
    </div>
  );
}

function RouteCard({ r }: { r: Route }) {
  const main = r.options[0];
  const srcs = [...new Map(r.options.flatMap((o) => o.src).map((s) => [s.url, s])).values()];
  return (
    <details id={r.id} data-testid="intercity-route" className="group/route scroll-mt-20">
      <summary className="block cursor-pointer list-none py-3 [&::-webkit-details-marker]:hidden">
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="text-base font-normal text-(--text)">
            {r.from}
            <span aria-hidden className="mx-1.5 text-(--muted)">→</span>
            <span className="sr-only">到</span>
            {r.to}
          </h3>
          <span className="flex shrink-0 items-center gap-3">
            <span className="font-mono text-sm text-(--accent)">{timeShort(main)}</span>
            <span
              aria-hidden
              className="grid size-5 place-items-center rounded-sm border border-(--border) text-xs leading-none text-(--muted) transition-transform duration-300 ease-(--ease-ma) group-open/route:rotate-45 group-hover/route:border-(--accent) group-hover/route:text-(--accent)"
            >
              +
            </span>
          </span>
        </div>
        <TimeBar o={main} />
        <div className="mt-1.5 flex items-baseline justify-between gap-3 text-xs font-light leading-relaxed text-(--muted)">
          <p>
            <Jp text={main.name} />
            {main.freq && (
              <>
                ・<span className="whitespace-nowrap">{main.freq}</span>
              </>
            )}
            {r.options.length > 1 && (
              <>
                ・<span className="whitespace-nowrap">另有 {r.options.length - 1} 種走法</span>
              </>
            )}
          </p>
          <p className="shrink-0 whitespace-nowrap">{main.fare ? <span className="text-(--text)">{yen(main.fare.yen)}</span> : "票價看官方"}</p>
        </div>
      </summary>
      <div className="pb-4">
        <p className="text-sm font-light leading-relaxed text-(--text) text-pretty">{r.answer}</p>
        {r.options.map((o) => (
          <OptionDetail key={o.name} o={o} />
        ))}
        {r.tip && <p className="mt-3 border-l-2 border-(--accent) pl-3 text-xs font-light leading-relaxed text-(--text) text-pretty">{r.tip}</p>}
        <p data-testid="intercity-src" className="mt-2 text-xs font-light text-(--muted)">
          出處：
          {srcs.map((s, k) => (
            <span key={s.url}>
              {k > 0 && "、"}
              <a href={s.url} target="_blank" rel="noopener noreferrer" className={`${link} inline-block py-2`}>
                {s.label}
              </a>
            </span>
          ))}
          <span className="whitespace-nowrap">（查證 {main.checkedAt}）</span>
        </p>
      </div>
    </details>
  );
}

export default function IntercityBody() {
  const items: IntercityItem[] = ROUTES.map((r, i) => ({ id: r.id, area: r.area, rec: i, time: fastest(r), node: <RouteCard r={r} /> }));
  return (
    <>
      <section aria-labelledby="ic-list">
        <h2 id="ic-list" className="sr-only">
          城市間交通時間一覽
        </h2>
        <p data-testid="intercity-checked" className="mb-4 text-xs font-light leading-relaxed text-(--muted) text-pretty">
          <span className="text-(--text)">查證日 {CHECKED}</span>：時間、班次與票價看的是 12/11（週五）白天出發的班次。票價是大人單程；新幹線、特急是普通車指定席（含特急券）。反方向的時間、票價差不多，以官方查詢為準。
        </p>
        <IntercityList areas={AREAS.map((a) => ({ id: a.id, label: a.label }))} items={items} />
      </section>

      <section aria-labelledby="ic-before" className="mt-12">
        <h2 id="ic-before" className="text-sm font-normal tracking-wide text-(--text)">
          搭車前知道
        </h2>
        <ul className="mt-3 space-y-3 text-sm font-light leading-relaxed text-(--text)">
          <li className="text-pretty">
            <span className="text-(--accent)">大行李要預約座位：</span>東海道、山陽、九州、西九州新幹線，行李三邊合計超過 160 公分（250 公分以內）要預約「特大荷物スペースつき座席」（部分指定席車廂的最後一排，行李放在座位後面的空間），不用加錢；沒預約帶上車要付 1,000 日圓手續費（
            <a href={SRC.baggage.url} target="_blank" rel="noopener noreferrer" className={link}>
              JR 西日本
            </a>
            ）。
          </li>
          <li className="text-pretty">
            <span className="text-(--accent)">票價會隨日期變：</span>
            {SEASON_NOTE}
          </li>
          <li className="text-pretty">
            <span className="text-(--accent)">東京到福岡：</span>新幹線のぞみ約 4 小時 57 分～5 小時、指定席 23,810 日圓（JR 西日本官方檢索）。還在排行程的話，也可以把東京、九州分兩趟玩，台灣直飛福岡的班機看{" "}
            <Link href="/tools/taiwan-fukuoka" className={link}>
              台灣 ⇄ 福岡航班
            </Link>
            。
          </li>
        </ul>
        <p className="mt-6 text-sm font-light leading-relaxed text-(--muted) text-pretty">
          剛落地要進市區看{" "}
          <Link href="/tools/airport-to-city" className={link}>
            日本機場到市區
          </Link>
          ；福岡近郊（太宰府、柳川、門司港）看{" "}
          <a href="#fukuoka" className={link}>
            福岡一日遊交通
          </a>
          ；要去的城市冷不冷看{" "}
          <Link href="/tools/japan-weather" className={link}>
            日本天氣與穿搭
          </Link>
          。
        </p>
      </section>
    </>
  );
}
