import { connection } from "next/server";
import { readDelays, delaysUpdatedAt } from "@/features/airports/lib/airport-delay-recorder";
import { headlines, LATE_MIN, MIN_SAMPLE, punctualityReport, windowText, type Group } from "@/features/khh-punctuality/lib/punctuality";
import RankBoard from "@/features/khh-punctuality/components/RankBoard";
import SectionHeading from "@/shared/ui/SectionHeading";
import { twStamp } from "@/shared/format";

// 小港機場準點率的內容（資料每次請求現讀：Cache Components 下頁首是外殼，這支在 <Suspense> 裡，第一行 connection()）。
// 算法與口徑在 lib/punctuality.ts；這裡只負責畫：白話結論 → 三個範圍的大數字 → 航點排名 → 航空公司排名。

// Date.now() 不能在元件本體呼叫（cache components 規則），放在元件外的函式
const load = () => punctualityReport(readDelays(), Date.now());

const pct = (g: Group) => (g.onTimePct === null ? "—" : `${g.onTimePct}%`);

function Stat({ name, g }: { name: string; g: Group }) {
  return (
    <div className="min-w-0" data-testid="pu-stat">
      <p className="text-xs text-(--muted)">{name}</p>
      <p className="mt-1 font-mono text-3xl leading-none font-light tabular-nums text-(--text)">{pct(g)}</p>
      <p className="mt-1.5 text-[11px] leading-relaxed text-(--muted)">
        {g.n} 班 · 平均晚 {g.avgDelay ?? 0} 分
        <br />
        取消 {g.cancelled} 班
      </p>
    </div>
  );
}

export default async function KhhPunctualityView() {
  await connection();
  const r = load();
  const at = delaysUpdatedAt();
  const { span, partial } = windowText(r);
  const lines = headlines(r);
  const hasData = r.all.n > 0;
  return (
    <>
      <section aria-labelledby="pu-answer" className="mb-10">
        <h2 id="pu-answer" className="sr-only">
          白話結論
        </h2>
        <p data-testid="pu-lead" className="text-lg leading-relaxed font-light text-(--text)">
          {lines[0]}
        </p>
        {lines.slice(1).map((l) => (
          <p key={l} data-testid="pu-line" className="mt-3 text-[15px] leading-relaxed font-light text-(--text)">
            {l}
          </p>
        ))}
        <p className="mt-4 text-xs leading-relaxed text-(--muted)">
          「準點」＝實際（預計）起降時間比表定晚 {LATE_MIN} 分鐘以內（提早也算準點）；晚超過 {LATE_MIN} 分鐘算延誤，取消不算準點。只算已經飛完或取消的班次，出發與抵達合併計算。
        </p>
        {partial && (
          <p data-testid="pu-partial" className="mt-2 text-xs leading-relaxed text-(--muted)">
            {partial}
          </p>
        )}
      </section>

      {hasData && (
        <>
          <section aria-labelledby="pu-compare" className="mb-12">
            <SectionHeading as="h2" en="At a glance" className="mb-4">
              <span id="pu-compare">三個範圍的準點率</span>
            </SectionHeading>
            <div className="grid grid-cols-3 gap-4 border-y border-(--border) py-5">
              <Stat name="小港全部" g={r.all} />
              <Stat name="日本線" g={r.japan} />
              <Stat name="飛福岡" g={r.fukuoka} />
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-(--muted)">圖說：數字是準點率，下面是已結束班數與平均每班晚幾分鐘（提早算 0）。{span}。</p>
          </section>

          <section aria-labelledby="pu-routes" className="mb-12">
            <SectionHeading as="h2" en="By destination" className="mb-1">
              <span id="pu-routes">航點排名</span>
            </SectionHeading>
            <p className="mb-4 text-xs leading-relaxed text-(--muted)">圖說：長條越長代表越準點；可以切換「日本線／全部航點」，也能換成按平均延誤、取消率、班次數排，高→低、低→高都行。每列的班數不多時，一兩班的差別就會讓百分比差好幾個百分點，名次只差一點不代表真的比較準。</p>
            <RankBoard
              id="route"
              label="航點排名"
              minSample={MIN_SAMPLE}
              scopes={[
                { key: "japan", label: "日本線", groups: r.routes.filter((g) => g.japan) },
                { key: "all", label: "全部航點", groups: r.routes },
              ]}
            />
          </section>

          <section aria-labelledby="pu-airlines" className="mb-12">
            <SectionHeading as="h2" en="By airline" className="mb-1">
              <span id="pu-airlines">航空公司排名</span>
            </SectionHeading>
            <p className="mb-4 text-xs leading-relaxed text-(--muted)">圖說：同一家航空公司在不同航線的表現會不一樣，所以可以只看日本線、只看福岡線，或看全部。</p>
            <RankBoard
              id="airline"
              label="航空公司排名"
              minSample={MIN_SAMPLE}
              showKey
              scopes={[
                { key: "japan", label: "日本線", groups: r.airlines.japan },
                { key: "fukuoka", label: "福岡線", groups: r.airlines.fukuoka },
                { key: "all", label: "全部", groups: r.airlines.all },
              ]}
            />
          </section>
        </>
      )}

      <p className="mb-10 text-[11px] leading-relaxed text-(--muted)" data-testid="pu-updated">
        資料：本站每 20 分鐘記一次高雄國際航空站的即時看板{at ? `，最後記錄 ${twStamp(at)}（台灣時間）` : ""}。
      </p>
    </>
  );
}
