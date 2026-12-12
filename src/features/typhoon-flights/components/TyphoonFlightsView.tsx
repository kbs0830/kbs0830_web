import { Suspense, type ReactNode } from "react";
import { connection } from "next/server";
import PageShell from "@/shared/layout/PageShell";
import SectionHeading from "@/shared/ui/SectionHeading";
import LoadingBlock from "@/shared/ui/LoadingBlock";
import SortableList, { type SortableItem } from "@/shared/ui/SortableList";
import type { SortOption } from "@/shared/ui/SortControl";
import AutoRefresh from "@/shared/tool-kit/AutoRefresh";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import type { Flight } from "@/features/airports/lib/airport-board";
import { agoText, nf, twDateTime, twClock } from "@/shared/format";
import { hazardLine } from "@/features/typhoon-flights/lib/hazard-text";
import { type CityRow } from "@/features/typhoon-flights/lib/board";
import { typhoonHazards } from "@/features/typhoon-flights/lib/cwa";
import { getPageData, TYPHOON_TTL_MS } from "@/features/typhoon-flights/lib/source";
import type { TyphoonInfo } from "@/features/typhoon-flights/lib/types";
import { buildVerdict, type PageData, type Tone, type Verdict } from "@/features/typhoon-flights/lib/verdict";

// 颱風來了，小港會不會停飛（/tools/typhoon-flights，2026-12-12，待辦 N8）。
// 把「有沒有颱風」「氣象署有沒有發警報」「小港看板現在取消幾班、福岡航線怎麼樣」放在同一頁，用白話寫現況；**不做預測**。
// 外殼（頁首、怎麼讀這頁、官方連結、問答）是 build 時畫好的靜態；即時那塊在 <Suspense> 裡串流（Cache Components，照 /radar 的寫法）。
// 資料：features/typhoon-flights/lib/source.ts（三個來源都在伺服器端抓、最快 3 分鐘一次、失敗給上次資料）。

const HREF = "/tools/typhoon-flights";
const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";
const ext = { target: "_blank", rel: "noopener noreferrer" } as const;

const TONE_STYLE: Record<Tone, { bar: string; dot: string; label: string }> = {
  calm: { bar: "border-(--border)", dot: "bg-(--muted)", label: "平常狀態" },
  watch: { bar: "border-(--accent)", dot: "bg-(--accent)", label: "有颱風在活動" },
  alert: { bar: "border-(--warn)", dot: "bg-(--warn)", label: "影響班機" },
  unknown: { bar: "border-(--border)", dot: "bg-(--border)", label: "資料不足" },
};

function VerdictCard({ v }: { v: Verdict }) {
  const s = TONE_STYLE[v.tone];
  return (
    <section aria-labelledby="tf-verdict-title" className={`border border-l-2 ${s.bar} rounded-sm p-5 sm:p-7`} data-testid="tf-verdict" data-tone={v.tone}>
      <p className="flex items-center gap-2 text-[11px] text-(--muted) font-mono tracking-wide mb-3">
        <span aria-hidden className={`inline-block size-2 rounded-full ${s.dot}`} />
        {s.label}
      </p>
      <h2 id="tf-verdict-title" className="text-xl sm:text-2xl font-light text-(--text) leading-snug">
        {v.title}
      </h2>
      <ul className="mt-4 space-y-1.5 text-sm font-light text-(--muted) leading-relaxed">
        {v.lines.map((l) => (
          <li key={l}>{l}</li>
        ))}
      </ul>
    </section>
  );
}

/** 小港今天班次的堆疊長條（正常／延誤／取消）＋數字；圖說寫在上面一行 */
function BoardBar({ v }: { v: Verdict }) {
  const b = v.board;
  if (!b) return null;
  const ok = Math.max(0, b.total - b.cancelled - b.delayed);
  const seg = [
    { key: "ok", label: "正常", n: ok, cls: "bg-(--border)" },
    { key: "delayed", label: "延誤", n: b.delayed, cls: "bg-(--accent) opacity-70" },
    { key: "cancelled", label: "取消", n: b.cancelled, cls: "bg-(--warn)" },
  ];
  return (
    <section aria-labelledby="tf-board" className="mt-10" data-testid="tf-board">
      <h2 id="tf-board" className="text-sm font-light text-(--text)">
        小港機場今天 <span className="font-mono text-(--accent)">{nf.format(b.total)}</span> 班（出發＋抵達，含國內線）
      </h2>
      <p className="mt-1 text-xs text-(--muted) font-light">長條的長度＝各狀態占今天全部班次的比例。取消、延誤照高雄機場看板的狀態欄數，不判斷原因。</p>
      <div role="img" aria-label={seg.map((x) => `${x.label} ${x.n} 班`).join("，")} className="mt-4 flex h-3 w-full overflow-hidden rounded-full bg-(--border)">
        {seg.map((x) => (x.n > 0 ? <span key={x.key} className={x.cls} style={{ width: `${(x.n / b.total) * 100}%`, minWidth: 4 }} /> : null))}
      </div>
      <dl className="mt-4 grid grid-cols-3 gap-3">
        {seg.map((x) => (
          <div key={x.key}>
            <dt className="flex items-center gap-1.5 text-xs text-(--muted)">
              <span aria-hidden className={`inline-block size-2 rounded-full ${x.cls}`} />
              {x.label}
            </dt>
            <dd className={`text-2xl leading-8 font-light font-mono tabular-nums ${x.key === "cancelled" && x.n > 0 ? "text-(--warn)" : "text-(--text)"}`}>{nf.format(x.n)}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

const FLIGHT_SORT: readonly SortOption<"time" | "status">[] = [
  { key: "time", label: "時間", asc: "早 → 晚", desc: "晚 → 早" },
  { key: "status", label: "狀況", asc: "正常在前", desc: "取消、延誤在前" },
];

function StatusText({ f }: { f: Flight }) {
  if (f.kind === "cancelled") return <span className="text-(--warn)">取消</span>;
  if (f.kind === "delayed") return <span className="text-(--accent)">{f.changed ? `延誤，預計 ${f.changed}` : "延誤"}</span>;
  return <span className="text-(--muted)">{f.status}</span>;
}

function FukuokaFlights({ v }: { v: Verdict }) {
  const f = v.board?.fuk;
  if (!f) return null;
  const rows: SortableItem<"time" | "status">[] = [...f.dep, ...f.arr].map((x) => ({
    id: `${x.dir}-${x.code}-${x.sched}`,
    values: { time: x.sched, status: x.kind === "cancelled" ? 2 : x.kind === "delayed" ? 1 : 0 },
    node: (
      <div className="flex items-center gap-3 py-3" data-kind={x.kind}>
        <span className={`w-14 shrink-0 font-mono text-sm ${x.kind === "cancelled" ? "text-(--muted) line-through decoration-(--border)" : "text-(--text)"}`}>{x.sched}</span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-light text-(--text) truncate">
            <span className="font-mono">{x.code}</span> · {x.airline}
          </span>
          <span className="block text-xs text-(--muted) font-light">{x.dir === "dep" ? "小港 → 福岡" : "福岡 → 小港"}（小港看板時間）</span>
        </span>
        <span className="shrink-0 text-xs font-mono">
          <StatusText f={x} />
        </span>
      </div>
    ),
  }));
  return (
    <section aria-labelledby="tf-fuk" className="mt-12" data-testid="tf-fuk">
      <SectionHeading as="h2" en="Fukuoka flights">
        <span id="tf-fuk">福岡航線現在怎麼樣</span>
      </SectionHeading>
      {rows.length === 0 ? (
        <p className="text-sm font-light text-(--muted)">小港看板今天沒有福岡班次。</p>
      ) : (
        <>
          <p className="text-sm font-light text-(--text) mb-3" data-testid="tf-fuk-summary">
            共 {f.total} 班（小港出發 {f.dep.length}、抵達 {f.arr.length}）：{f.cancelled ? `取消 ${f.cancelled} 班` : "沒有取消"}、{f.delayed ? `延誤 ${f.delayed} 班` : "沒有延誤"}。
          </p>
          <SortableList id="fuk" options={FLIGHT_SORT} defaultSort={{ key: "time", dir: "asc" }} items={rows} itemClassName="" controlClassName="mb-2" limit={8} moreLabel="展開其餘 {n} 班" />
        </>
      )}
    </section>
  );
}

const CITY_SORT: readonly SortOption<"problem" | "total">[] = [
  { key: "problem", label: "有狀況的班數", asc: "少 → 多", desc: "多 → 少" },
  { key: "total", label: "今天班數", asc: "少 → 多", desc: "多 → 少" },
];

function JapanCities({ v }: { v: Verdict }) {
  const j = v.board?.japan;
  if (!j || j.cities.length === 0) return null;
  const items: SortableItem<"problem" | "total">[] = j.cities.map((c: CityRow) => ({
    id: c.code,
    values: { problem: c.cancelled * 1000 + c.delayed, total: c.total },
    node: (
      <div className="flex items-center gap-3 py-3">
        <span className="min-w-0 flex-1 text-sm font-light text-(--text) truncate">
          {c.name} <span className="font-mono text-xs text-(--muted)">{c.code}</span>
        </span>
        <span className="shrink-0 text-xs font-mono text-(--muted)">{c.total} 班</span>
        <span className={`w-24 shrink-0 text-right text-xs font-mono ${c.cancelled ? "text-(--warn)" : c.delayed ? "text-(--accent)" : "text-(--muted)"}`}>
          {c.cancelled || c.delayed ? [c.cancelled ? `取消 ${c.cancelled}` : null, c.delayed ? `延誤 ${c.delayed}` : null].filter(Boolean).join("・") : "正常"}
        </span>
      </div>
    ),
  }));
  return (
    <section aria-labelledby="tf-jp" className="mt-12" data-testid="tf-jp">
      <SectionHeading as="h2" en="Japan routes">
        <span id="tf-jp">日本航線：各城市取消與延誤</span>
      </SectionHeading>
      <p className="text-sm font-light text-(--text) mb-3">
        小港飛日本今天共 {j.total} 班、{j.cities.length} 個城市：{j.cancelled ? `取消 ${j.cancelled} 班` : "沒有取消"}、{j.delayed ? `延誤 ${j.delayed} 班` : "沒有延誤"}。
      </p>
      <SortableList id="jp" options={CITY_SORT} defaultSort={{ key: "problem", dir: "desc" }} items={items} limit={8} moreLabel="展開其餘 {n} 個城市" controlClassName="mb-2" />
    </section>
  );
}

const fmtPos = (t: TyphoonInfo) => (t.lat !== null && t.lon !== null ? `北緯 ${t.lat.toFixed(1)}°、東經 ${t.lon.toFixed(1)}°` : null);

function TyphoonCard({ t }: { t: TyphoonInfo }) {
  const facts = [
    fmtPos(t) && `中心位置：${fmtPos(t)}`,
    t.distanceKm !== null && `離小港機場直線約 ${nf.format(t.distanceKm)} 公里`,
    t.pressureHpa !== null && `中心氣壓 ${t.pressureHpa} hPa`,
    t.windMs !== null && `近中心最大風速 ${t.windMs} m/s${t.gustMs !== null ? `（陣風 ${t.gustMs} m/s）` : ""}`,
    t.movement && `移動：${t.movement}`,
  ].filter((x): x is string => !!x);
  const tags = [t.kind === "td" ? "熱帶低氣壓" : null, t.intensity, t.scale].filter(Boolean).join("・");
  return (
    <li className="border border-(--border) rounded-sm p-4 sm:p-5" data-testid="tf-typhoon">
      <p className="text-base text-(--text)">
        {t.number ? `${t.number} 號 ` : ""}
        {t.name}
        {t.nameEn && t.nameEn !== t.name && <span className="ml-2 text-sm text-(--muted) font-light">{t.nameEn}</span>}
        {tags && <span className="ml-2 text-xs text-(--accent)">{tags}</span>}
      </p>
      <p className="mt-1 text-[11px] font-mono text-(--muted)">
        {t.source === "jma" ? "日本氣象廳" : "台灣氣象署"}　實況時間 台灣 {t.at ? twDateTime(t.at) : "—"}
      </p>
      {facts.length > 0 ? (
        <ul className="mt-3 space-y-1 text-sm font-light text-(--text) leading-relaxed">
          {facts.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-sm font-light text-(--muted)">位置與強度的細節這次沒有讀到，請看官方頁。</p>
      )}
    </li>
  );
}

function Typhoons({ d, v }: { d: PageData; v: Verdict }) {
  return (
    <section aria-labelledby="tf-ty" className="mt-12" data-testid="tf-typhoons">
      <SectionHeading as="h2" en="Active typhoons">
        <span id="tf-ty">現在有哪些颱風</span>
      </SectionHeading>
      {v.active.length === 0 ? (
        <p className="text-sm font-light text-(--muted) leading-relaxed" data-testid="tf-no-typhoon">
          {d.jma.ok || d.cwa.status === "ok" ? "目前沒有追蹤中的颱風（也沒有熱帶低氣壓）。平常的日子這頁就是這個樣子；有颱風時，這裡會列出名稱、中心位置、風速，以及離小港機場有多遠。" : "颱風資料暫時讀不到。"}
        </p>
      ) : (
        <ul className="space-y-3">
          {v.active.map((t) => (
            <TyphoonCard key={`${t.source}-${t.id}`} t={t} />
          ))}
        </ul>
      )}
      <p className="mt-3 text-xs text-(--muted) font-light leading-relaxed">
        這頁只寫「現在」的實況，不畫預報路徑、不預測會不會停飛；颱風會往哪裡走請看{" "}
        <a href="https://www.cwa.gov.tw/V8/C/P/Typhoon/TY_NEWS.html" {...ext} className={link}>
          氣象署颱風消息
        </a>
        、
        <a href="https://www.jma.go.jp/bosai/map.html#contents=typhoon" {...ext} className={link}>
          氣象廳台風情報
        </a>
        。
      </p>
    </section>
  );
}

function TaiwanWarnings({ d }: { d: PageData }) {
  const c = d.cwa;
  const khh = c.counties.find((x) => x.county === "高雄市");
  const khhTy = khh ? typhoonHazards(khh) : [];
  const khhOther = khh ? khh.hazards.filter((h) => !h.phenomena.includes("颱風")) : [];
  const others = c.counties.filter((x) => x.county !== "高雄市" && typhoonHazards(x).length > 0);
  return (
    <section aria-labelledby="tf-tw" className="mt-12" data-testid="tf-tw">
      <SectionHeading as="h2" en="Taiwan warnings">
        <span id="tf-tw">台灣氣象署的警報</span>
      </SectionHeading>
      {c.status === "no-key" && (
        <p className="text-sm font-light text-(--muted) leading-relaxed" data-testid="tf-tw-pending">
          台灣氣象署的颱風警報資料待接，這頁目前只看日本氣象廳與小港看板。海上、陸上颱風警報請直接看{" "}
          <a href="https://www.cwa.gov.tw/V8/C/P/Typhoon/TY_NEWS.html" {...ext} className={link}>
            氣象署颱風消息
          </a>
          。
        </p>
      )}
      {c.status === "failed" && (
        <p className="text-sm font-light text-(--muted) leading-relaxed" data-testid="tf-tw-failed">
          氣象署的警特報資料暫時讀不到，這裡不判斷有沒有發警報；請直接看{" "}
          <a href="https://www.cwa.gov.tw/V8/C/P/Typhoon/TY_NEWS.html" {...ext} className={link}>
            氣象署颱風消息
          </a>
          。
        </p>
      )}
      {c.status === "ok" && (
        <div className="space-y-2 text-sm font-light leading-relaxed" data-testid="tf-tw-ok">
          {khhTy.length > 0 ? (
            <p className="text-(--warn)">高雄市目前有颱風警報：{khhTy.map(hazardLine).join("、")}</p>
          ) : (
            <p className="text-(--text)">氣象署目前沒有對高雄市發布颱風警報。</p>
          )}
          {khhOther.length > 0 && <p className="text-(--muted)">高雄市其他的特報：{khhOther.map(hazardLine).join("、")}。</p>}
          {others.length > 0 && <p className="text-(--muted)">也有颱風警報的縣市：{others.map((x) => x.county).join("、")}。</p>}
        </div>
      )}
    </section>
  );
}

// Date.now() 不能在元件本體呼叫（React Compiler／Cache Components），放這裡；呼叫端已經 await connection()
async function load() {
  return getPageData(Date.now());
}

function Updated({ d }: { d: PageData }) {
  const at = [d.board.at, d.jma.at].filter((x): x is number => x !== null);
  const oldest = at.length ? Math.min(...at) : null;
  const stale = d.board.stale || d.jma.stale || d.cwa.stale;
  return (
    <p className="text-xs text-(--muted) font-light mb-6" data-testid="tf-updated">
      {oldest === null ? (
        "資料：日本氣象廳、台灣氣象署、高雄機場看板"
      ) : (
        <>
          資料時間：台灣 <span className="font-mono">{twClock(oldest)}</span>（{agoText(d.now - oldest, "zh-Hant")}）· {d.cwa.status === "no-key" ? "氣象廳、高雄機場看板" : "氣象廳、氣象署、高雄機場看板"} · 最快每 3 分鐘更新
        </>
      )}
      {stale && <span className="text-(--warn)"> · 有來源暫時連不到，那一塊顯示的是上次抓到的資料</span>}
    </p>
  );
}

async function Content() {
  await connection(); // 下面讀的是即時資料（Cache Components）
  const d = await load();
  const v = buildVerdict(d);
  return (
    <>
      <AutoRefresh everyMs={TYPHOON_TTL_MS} />
      <Updated d={d} />
      <VerdictCard v={v} />
      <BoardBar v={v} />
      <FukuokaFlights v={v} />
      <JapanCities v={v} />
      <Typhoons d={d} v={v} />
      <TaiwanWarnings d={d} />
    </>
  );
}

const LINKS = [
  { label: "中央氣象署：颱風消息", url: "https://www.cwa.gov.tw/V8/C/P/Typhoon/TY_NEWS.html" },
  { label: "日本氣象廳：台風情報（地圖）", url: "https://www.jma.go.jp/bosai/map.html#contents=typhoon" },
  { label: "高雄國際航空站（即時班表）", url: "https://www.kia.gov.tw/" },
  { label: "行政院人事行政總處：天然災害停止上班上課情形", url: "https://www.dgpa.gov.tw/typh/daily/nds.html" },
];

function HowToRead() {
  return (
    <section aria-labelledby="tf-how" className="mt-16 max-w-3xl">
      <SectionHeading as="h2" en="How to read this page">
        <span id="tf-how">怎麼讀這一頁</span>
      </SectionHeading>
      <ul className="space-y-2 text-sm font-light text-(--muted) leading-relaxed list-disc pl-4 marker:text-(--border)">
        <li>最上面那一句是結論：現在有沒有颱風、小港看板現在取消幾班。左邊的細線顏色只是輔助，意思都寫在字裡。</li>
        <li>「取消」「延誤」是高雄機場看板的狀態，不是這個網站判斷的；沒有颱風的日子也會有零星取消。</li>
        <li>颱風假（停止上班上課）由縣市政府宣布，跟班機有沒有飛是兩件事，班機以航空公司公告為準。</li>
        <li>這頁只描述現在，不預測；颱風會不會來、什麼時候來，請看氣象署與氣象廳。</li>
      </ul>
      <p className="mt-4 text-sm font-light text-(--muted) leading-relaxed">
        官方即時資訊：
        {LINKS.map((s, i) => (
          <span key={s.url}>
            {i > 0 && "、"}
            <a href={s.url} {...ext} className={link}>
              {s.label}
            </a>
          </span>
        ))}
        。
      </p>
    </section>
  );
}

// 外殼：頁首、怎麼讀、問答、出處是 build 時就畫好的（靜態）；children＝即時那塊的 <Suspense>
function Shell({ children }: { children: ReactNode }) {
  return (
    <PageShell
      backHref="/tools"
      backLabel="返回小工具"
      eyebrow="Tools · Typhoon × Flights"
      title={<>颱風來了，小港會不會停飛</>}
      intro="把颱風消息、氣象署警報和小港機場看板放在同一頁：現在有沒有颱風、小港已經取消幾班、福岡航線怎麼樣。只講現況，不預測。"
    >
      <ToolJsonLd href={HREF} />
      {children}
      <HowToRead />
      <ToolFaq href={HREF} />
      <ToolNote>
        <p>
          颱風資料來自日本氣象廳 bosai 的台風資料與中央氣象署開放資料（熱帶氣旋路徑、各縣市警特報）；航班來自高雄國際航空站的即時班表（這個網站的 /airports 也用同一份）。全部由伺服器最快每 3 分鐘抓一次，你的瀏覽器不會直接連到這些網站；連不到時顯示上一次抓到的資料。
        </p>
        <p>氣象署資料集在颱風結束後仍會保留一段時間，這頁只把最新實況在 24 小時內的算成「現在活動中」。距離是中心位置到小港機場的直線距離，不是預報。</p>
        <p>這頁不是官方警報，也不是航班公告；改票、退票與是否飛行請以航空公司與機場公告為準。</p>
      </ToolNote>
    </PageShell>
  );
}

export default function TyphoonFlightsView() {
  return (
    <Shell>
      <Suspense fallback={<LoadingBlock label="讀取颱風與小港航班…" minHeight={700} />}>
        <Content />
      </Suspense>
    </Shell>
  );
}

