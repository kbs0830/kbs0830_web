import type { ReactNode } from "react";
import Link from "next/link";
import { yen } from "@/features/jr-pass/lib/calc";
import { EAST_CHECKED, JRP, NOZOMI_TICKET, PASS_CHECKED, PASS_SRC, REGIONAL_PASSES, type PassSrc } from "@/features/jr-pass/lib/passes";
import { FARE_CHECKED, FARE_SRC, SEGMENTS } from "@/features/jr-pass/lib/segments";

// JR Pass 划算計算機的規則說明（Server Component，整段在 HTML 裡、收合在原生 <details>）：
// 價格一覽（表格只當補充）、のぞみ・みずほ規則、計算機的假設、官方出處與查證日。

const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";

function A({ s, children }: { s: PassSrc; children?: ReactNode }) {
  return (
    <a href={s.url} target="_blank" rel="noopener noreferrer" className={link}>
      {children ?? s.label}
    </a>
  );
}

function Fold({ title, children, open = false, id }: { title: string; children: ReactNode; open?: boolean; id: string }) {
  return (
    <details id={id} open={open} className="group/fold border-b border-(--border)">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 py-2 text-sm text-(--text) [&::-webkit-details-marker]:hidden">
        {title}
        <span
          aria-hidden
          className="grid size-5 shrink-0 place-items-center rounded-sm border border-(--border) text-xs leading-none text-(--muted) transition-transform duration-300 ease-(--ease-ma) group-open/fold:rotate-45"
        >
          +
        </span>
      </summary>
      <div className="pb-5 text-sm font-light leading-relaxed text-(--text)">{children}</div>
    </details>
  );
}

const fare = (id: string) => SEGMENTS.find((x) => x.id === id)?.yen ?? 0;

const segName = (id: string) => {
  const s = SEGMENTS.find((x) => x.id === id);
  return s ? `${s.from}～${s.to}` : id;
};

export default function JrPassRules() {
  const nozomiRows = Object.entries(NOZOMI_TICKET) as [string, number][];
  return (
    <section aria-labelledby="jp-rules" className="mt-12">
      <h2 id="jp-rules" className="text-sm font-normal tracking-wide text-(--text)">
        規則與價格
      </h2>
      <div className="mt-2 border-t border-(--border)" data-testid="jp-rules">
        <Fold id="jrp-price" title="全國 JR Pass 多少錢？2023 年漲了多少">
          <p className="text-pretty">
            現在官網購買：普通車 7 日 {yen(JRP.ordinary[0].yen)}、14 日 {yen(JRP.ordinary[1].yen)}、21 日 {yen(JRP.ordinary[2].yen)}；綠色車 7 日 {yen(JRP.green[0].yen)}、14 日{" "}
            {yen(JRP.green[1].yen)}、21 日 {yen(JRP.green[2].yen)}（大人；6～11 歲兒童半價）。
          </p>
          <p className="mt-2 text-pretty">
            2023-10-01 起漲價：普通車 7 日從 {yen(JRP.before2023[0].yen)} 變成 {yen(JRP.ordinary[0].yen)}（漲約 {Math.round((JRP.ordinary[0].yen / JRP.before2023[0].yen - 1) * 100)}%）、14 日{" "}
            {yen(JRP.before2023[1].yen)} → {yen(JRP.ordinary[1].yen)}、21 日 {yen(JRP.before2023[2].yen)} → {yen(JRP.ordinary[2].yen)}（
            <A s={PASS_SRC.press2023}>JR 集團 2023-07-26 新聞稿</A>，漲價前是 JR 指定販售店・代理店價格）。
          </p>
          <p className="mt-2 text-pretty">
            2026-10-01 起海外代理店再漲：普通車 7 日 {yen(JRP.agencyOrdinary[0].yen)}、14 日 {yen(JRP.agencyOrdinary[1].yen)}、21 日 {yen(JRP.agencyOrdinary[2].yen)}；官網（JAPAN RAIL PASS
            Reservation）「一定期間」維持原價，結束時間官方說決定後再公告（<A s={PASS_SRC.press2026}>JR 集團 2026-04-09 新聞稿</A>）。計算機用的是官網價。
          </p>
        </Fold>

        <Fold id="nozomi" title="のぞみ、みずほ要另外付錢嗎？">
          <p className="text-pretty">
            要。全國 JR Pass 不能坐東海道・山陽・九州新幹線的「のぞみ」「みずほ」（指定席、自由席都不行）。2023-10-01 起可以在搭車前買「【ジャパン・レール・パス専用】のぞみ・みずほ利用券」，
            <strong className="font-normal">每坐一次買一張</strong>，綠色車、指定席、自由席同價；不想加錢就坐「ひかり」「さくら」「こだま」（
            <A s={PASS_SRC.jrpNozomi}>JR Pass 官網</A>）。
          </p>
          <ul className="mt-3 divide-y divide-(--border) border-y border-(--border)">
            {nozomiRows.map(([id, y]) => (
              <li key={id} className="flex items-baseline justify-between gap-3 py-1.5">
                <span>{segName(id)}</span>
                <span className="font-mono tabular-nums">{yen(y)}</span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-(--muted) text-pretty">
            大人價格，出自官網<A s={PASS_SRC.jrpNozomiTable}>全區段價格表</A>。JR 西日本的地區周遊券（關西廣島、山陽山陰）官方路線圖寫「Including NOZOMI and MIZUHO」，不用另外加錢；JR
            九州周遊券可以坐みずほ、さくら，但博多～小倉是山陽新幹線、不能用。
          </p>
        </Fold>

        <Fold id="regional" title="地區周遊券：價格與涵蓋範圍">
          <p className="text-pretty">給外國旅客的地區券，只能在那一區用；計算機挑的是「涵蓋你選的區段、加起來最便宜」的組合，沒涵蓋的區段單買。</p>
          <ul className="mt-3 space-y-3">
            {REGIONAL_PASSES.map((p) => (
              <li key={p.id} className="border-l-2 border-(--border) pl-3">
                <p className="text-(--text)">{p.name}</p>
                <p className="font-mono text-xs tabular-nums text-(--accent)">{p.prices.map((x) => `${x.days} 日 ${yen(x.yen)}`).join("・")}</p>
                <p className="text-xs text-(--muted) text-pretty">
                  {p.coverNote}（<A s={p.src}>{p.company}官網</A>）
                </p>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-(--muted) text-pretty">
            JR 九州另有南九州券（3 日 12,000，熊本～鹿兒島中央），這裡的區段用不到所以沒放進計算。JR 西日本頁面寫價格是 2024-08-01 的資訊，{PASS_CHECKED} 打開頁面仍是這些數字。
          </p>
          <p className="mt-2 text-xs text-(--muted) text-pretty">
            JR 東日本的三張券（東京廣域券、東日本券、東日本・南北海道券）官網對自動查詢回 403，{EAST_CHECKED} 改用瀏覽器開官方頁，價格讀頁面文字、涵蓋範圍看頁面的使用區域路線圖；只算官方明確涵蓋的區段，
            例如東京廣域券的北陸新幹線只到輕井澤、東北新幹線只到那須鹽原，所以仙台、金澤不算。官方網站另有「JR 東北・南北海道券」（32,000 日圓、6 日）等券，這裡沒收；
            東京廣域券含富士急行、伊豆急行，但計算機沒有新宿→河口湖這類區段，所以那種用法沒算進去。
          </p>
        </Fold>

        <Fold id="how" title="這個計算機怎麼算">
          <ul className="list-disc space-y-2 pl-5 marker:text-(--muted)">
            <li className="text-pretty">
              單買：每一段各買一張「車票＋特急券」，普通車指定席、通常期；新幹線用のぞみ、みずほ的票價（
              <A s={FARE_SRC}>JR 西日本マイ・ダイヤ</A>等官方檢索，{FARE_CHECKED} 查，跟
              <Link href="/tools/japan-intercity" className={link}>
                日本城市間交通時間
              </Link>
              同一批數字）。淡季少 200、旺季多 200～400 日圓。
            </li>
            <li className="text-pretty">全國 JR Pass：天數取 7／14／21 日裡第一個不少於行程天數的；勾「也要坐のぞみ・みずほ」才加利用券的錢。</li>
            <li className="text-pretty">地區券：只用一張時照行程天數挑幾日券；同時用兩張以上（例：九州＋北海道），每張用最短天數，假設同一區的車在那幾天內搭完。</li>
            <li className="text-pretty">
              分段加總只適合「每一站都下車玩」的行程：中途不下車直接坐到底比較便宜，例如東京→博多直達 {yen(fare("tokyo-hakata"))}，拆成東京→新大阪→廣島→博多三段買是 {yen(fare("tokyo-shin-osaka") + fare("shin-osaka-hiroshima") + fare("hakata-hiroshima"))}（同一批官方查詢）。市內地鐵、機場線、私鐵不算在內。
            </li>
          </ul>
        </Fold>
      </div>
      <p className="mt-3 text-xs font-light leading-relaxed text-(--muted) text-pretty">
        券價查證日 {PASS_CHECKED}（JR 東日本三張券 {EAST_CHECKED}）、單程票價查證日 {FARE_CHECKED}。出處：<A s={PASS_SRC.jrpPrice} />、<A s={PASS_SRC.jrpRoute} />、<A s={PASS_SRC.kyushu} />、
        <A s={PASS_SRC.kansaiWide} />、<A s={PASS_SRC.kansaiHiroshima} />、<A s={PASS_SRC.sanyoSanin} />、<A s={PASS_SRC.hokkaido} />、<A s={PASS_SRC.eastWide} />、<A s={PASS_SRC.eastPass} />、<A s={PASS_SRC.eastHokkaido} />。價格會調整，購買前以官網為準。
      </p>
    </section>
  );
}
