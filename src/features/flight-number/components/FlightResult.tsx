import Link from "next/link";
import type { Route } from "next";
import HistoryBlock from "@/features/flight-number/components/HistoryBlock";
import LegCard from "@/features/flight-number/components/LegCard";
import TodayBlock from "@/features/flight-number/components/TodayBlock";
import { airlineName } from "@/features/flight-number/lib/airlines";
import { airportName } from "@/features/flight-number/lib/airports";
import type { Found, Lookup } from "@/features/flight-number/lib/lookup";
import { monthDay, nf } from "@/shared/format";

// 班號查詢的結果區（2026-12-10）：找到／查不到／看不懂。中英共用（en）。
// 順序：這班是誰 → 航線示意圖說（每個表定班次一張）→ 今天的即時狀態 → 近 28 天在小港看板 → 自家雷達 → 同航線的其他班號。

const chip = "inline-flex min-h-11 items-center gap-2 rounded-sm border border-(--border) px-3 py-1.5 text-sm font-mono hover:border-(--accent) hover:text-(--accent) transition-colors";
const base = (en: boolean) => (en ? "/en/tools/flight-number" : "/tools/flight-number");
export const flightHref = (en: boolean, code: string) => `${base(en)}?q=${encodeURIComponent(code)}` as Route;

/** 「CI110」→「CI 110」（旅客看慣的寫法，標題用） */
const spaced = (key: string) => key.replace(/^([A-Z0-9]{2})(\d)/, "$1 $2");

function Heading({ r, en }: { r: Found; en: boolean }) {
  const first = r.hits[0];
  const code = first ? first.leg.airline : r.parsed.airline;
  const name = airlineName(code, en) ?? (en ? code : (r.rows[0]?.flight.airline ?? code));
  const operating = first?.via ? first.leg.code : null;
  return (
    <header>
      <h2 className="font-mono text-3xl tracking-wide" data-testid="flight-result-code">{spaced(r.parsed.key)}</h2>
      <p className="mt-1 text-base font-light text-(--text)">
        {name}
        {first && (
          <span className="text-(--muted)">
            {" · "}
            {airportName(first.leg.from, en)} → {airportName(first.leg.to, en)}
          </span>
        )}
      </p>
      {operating && (
        <p className="mt-1 text-xs text-(--muted) font-light">
          {en ? `${r.parsed.key} is a codeshare number; the aircraft is operated as ${operating}.` : `${r.parsed.key} 是共掛班號，實際營運班號是 ${operating}。`}
        </p>
      )}
    </header>
  );
}

function BoardOnly({ r, en }: { r: Found; en: boolean }) {
  const h = r.history;
  const rows = r.rows;
  if (!h && rows.length === 0) return null;
  const zhPlace = (p: string) => (en ? (r.placeEn[p] ?? "another airport") : p);
  return (
    <section aria-labelledby="fn-boardonly" className="border border-(--border) rounded-sm p-5 sm:p-6" data-testid="flight-board-only">
      <h3 id="fn-boardonly" className="text-[13px] text-(--muted) font-mono mb-3">{en ? "Where this flight is known" : "這班的已知資料"}</h3>
      <p className="text-sm font-light leading-relaxed text-pretty">
        {en
          ? "It is not in the Taiwan–Japan nonstop timetable this tool uses, so there is no full schedule. What the site does know comes from the airport boards it already follows:"
          : "這班不在本工具用的台日直飛班表裡，所以沒有完整的起降時間表。本站只知道機場看板上看到的："}
      </p>
      {h && h.observed.length > 0 && (
        <ul className="mt-3 space-y-1.5 text-sm font-light">
          {h.observed.slice(0, 4).map((o) => (
            <li key={`${o.dir}${o.place}${o.sched}`}>
              <span className="font-mono tabular-nums">{o.sched}</span>{" "}
              {o.dir === "dep" ? (en ? `departs Kaohsiung for ${zhPlace(o.place)}` : `從高雄出發，往${o.place}`) : en ? `arrives Kaohsiung from ${zhPlace(o.place)}` : `抵達高雄，來自${o.place}`}
              <span className="text-(--muted)">{en ? ` · Taiwan time, seen on ${o.n} day${o.n === 1 ? "" : "s"}` : `・台灣時間，看到 ${o.n} 天`}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function FoundView({ r, en }: { r: Found; en: boolean }) {
  const ends = r.hits.flatMap((h) => [h.leg.from, h.leg.to]);
  const touches = r.hits.length ? { khh: ends.includes("KHH"), fuk: ends.includes("FUK") } : { khh: true, fuk: true };
  return (
    <div className="space-y-8" data-testid="flight-found">
      <Heading r={r} en={en} />
      {r.hits.length === 0 && <BoardOnly r={r} en={en} />}
      {r.hits.map((h, i) => (
        <LegCard key={`${h.leg.from}${h.leg.to}${h.leg.code}${h.via}`} hit={h} today={r.today[i]} en={en} />
      ))}
      <TodayBlock rows={r.rows} boards={r.boards} touches={touches} en={en} />
      {r.history && <HistoryBlock h={r.history} en={en} />}
      {r.radar && r.radar.days > 0 && (
        <section aria-labelledby="fn-radar" data-testid="flight-radar">
          <h3 id="fn-radar" className="text-[13px] text-(--muted) font-mono mb-3">{en ? "My home radar" : "自家雷達"}</h3>
          <p className="text-sm font-light leading-relaxed text-pretty">
            {r.radar.hits === 0
              ? en
                ? `The ADS-B receiver around Kaohsiung airport did not pick this flight up on any of its ${nf.format(r.radar.days)} recorded days.`
                : `高雄機場周圍的自家 ADS-B 雷達，記錄的 ${nf.format(r.radar.days)} 天裡都沒有收到這班。`
              : en
                ? `The ADS-B receiver around Kaohsiung airport picked this flight up on ${nf.format(r.radar.hits)} of its ${nf.format(r.radar.days)} recorded days; most recently on ${monthDay(r.radar.last!)}.`
                : `高雄機場周圍的自家 ADS-B 雷達，記錄的 ${nf.format(r.radar.days)} 天中有 ${nf.format(r.radar.hits)} 天收到這班，最近一次是 ${monthDay(r.radar.last!)}。`}
          </p>
          <p className="mt-1 text-[11px] text-(--muted) font-light">
            {en ? "Only dates are kept. Not being picked up does not mean the flight did not operate. " : "只留日期，沒有時間與位置。沒收到不代表那天沒飛。"}
            <Link href={(en ? "/en/radar" : "/radar") as Route} className="underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">
              {en ? "About the radar" : "關於這台雷達"}
            </Link>
          </p>
        </section>
      )}
      {r.siblings && r.siblings.legs.length > 0 && (
        <section aria-labelledby="fn-siblings" data-testid="flight-siblings">
          <h3 id="fn-siblings" className="text-[13px] text-(--muted) font-mono mb-3">
            {en ? `Other flights ${r.siblings.from} → ${r.siblings.to}` : `同一條航線（${r.siblings.from} → ${r.siblings.to}）的其他班號`}
          </h3>
          <ul className="flex flex-wrap gap-2">
            {r.siblings.legs.map((l) => (
              <li key={l.code}>
                <Link href={flightHref(en, l.code)} className={chip}>
                  {l.code}
                  <span className="text-xs text-(--muted) tabular-nums">{l.periods[0].dep}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

export default function FlightResult({ lookup, en }: { lookup: Lookup; en: boolean }) {
  if (lookup.kind === "empty") return null;
  if (lookup.kind === "invalid") {
    return (
      <p className="text-sm font-light text-(--warn) leading-relaxed" role="status" data-testid="flight-invalid">
        {en
          ? `Could not read \u201c${lookup.input.replace(/\p{Script=Han}/gu, "?")}\u201d as a flight number. A flight number is a 2-character airline code plus digits, for example CI110, IT 720 or B7 8689.`
          : `看不懂「${lookup.input}」。班號是兩碼航空公司代碼加數字，例如 CI110、IT 720、B7 8689。`}
      </p>
    );
  }
  if (lookup.kind === "notfound") {
    const { parsed, suggestions, boardSuggestions, airlineKnown } = lookup;
    return (
      <div className="space-y-4" role="status" data-testid="flight-notfound">
        <p className="text-base font-light leading-relaxed">
          {en ? (
            <>
              No record of <span className="font-mono">{spaced(parsed.key)}</span>.
            </>
          ) : (
            <>
              找不到 <span className="font-mono">{spaced(parsed.key)}</span>。
            </>
          )}
        </p>
        <p className="text-sm text-(--muted) font-light leading-relaxed text-pretty">
          {en
            ? "This tool covers Taiwan–Japan nonstop flights (from the Ministry of Transportation timetable) and flights seen on the Kaohsiung airport board since late November. Other routes, other airports and cargo flights are not included."
            : "這個工具涵蓋台灣⇄日本直飛（交通部班表），以及 11 月下旬起出現在小港機場看板上的班機。其他航線、其他機場、貨機都沒有收。"}
        </p>
        {(suggestions.length > 0 || boardSuggestions.length > 0) && (
          <div>
            <p className="text-[13px] text-(--muted) font-mono mb-2">
              {en ? `Nearby ${parsed.airline} flight numbers` : `${airlineName(parsed.airline, false) ?? parsed.airline}相近的班號`}
            </p>
            <ul className="flex flex-wrap gap-2">
              {suggestions.map((s) => (
                <li key={s.key}>
                  <Link href={flightHref(en, s.key)} className={chip}>
                    {s.code}
                    <span className="text-xs text-(--muted)">
                      {s.from} → {s.to}
                    </span>
                  </Link>
                </li>
              ))}
              {suggestions.length < 4 &&
                boardSuggestions.slice(0, 4 - suggestions.length).map((s) => (
                  <li key={s.key}>
                    <Link href={flightHref(en, s.key)} className={chip}>
                      {s.key}
                      {!en && <span className="text-xs text-(--muted)">{s.dir === "dep" ? `高雄 → ${s.place}` : `${s.place} → 高雄`}</span>}
                    </Link>
                  </li>
                ))}
            </ul>
          </div>
        )}
        {!airlineKnown && (
          <p className="text-sm text-(--muted) font-light leading-relaxed">
            {en ? `There is no ${parsed.airline} flight in the data. Check that the two-character airline code is right.` : `資料裡沒有 ${parsed.airline} 開頭的班號，請確認前面兩碼的航空公司代碼對不對。`}
          </p>
        )}
      </div>
    );
  }
  return <FoundView r={lookup} en={en} />;
}
