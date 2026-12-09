import { CHECKED, SRC, type Src } from "@/features/power-bank/lib/rules";

// 政府規定一次看（Server Component）：台灣民航局、日本國交省各一塊，每條規定附出處與查證日。整塊在 HTML 裡，不用 JS
const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";

const A = ({ s, ja, label }: { s: Src; ja: boolean; label?: string }) => (
  <a href={s.url} target="_blank" rel="noopener noreferrer" title={ja ? s.ja : s.zh} className={`${link} text-xs`}>
    {label ?? (ja ? "出典" : "出處")}
    {s.published ? `（${s.published}）` : ""}
  </a>
);

export default function PowerBankGov({ locale = "zh-Hant" }: { locale?: "zh-Hant" | "ja" }) {
  const ja = locale === "ja";
  const blocks: { id: string; title: string; since: string; main2?: Src; items: { zh: string; ja: string; s: Src }[] }[] = [
    {
      id: "tw",
      title: ja ? "台湾（交通部 民用航空局）" : "台灣（交通部民航局）",
      since: ja ? "2026年4月8日から" : "2026-04-08 起",
      items: [
        { zh: "每人行動電源最多 2 顆。", ja: "モバイルバッテリーは1人2個まで。", s: SRC.caa2026 },
        { zh: "飛行途中禁止充電。", ja: "飛行中の充電は禁止。", s: SRC.caa2026 },
        { zh: "不可託運，只能手提上機（原本就有的規定）。", ja: "預け入れ不可、機内持込みのみ（以前からのルール）。", s: SRC.caa2026 },
        { zh: "100 Wh 以下可以帶；100～160 Wh 須經航空公司同意（2023 年民航局說明，2026 年新聞稿沒重寫門檻）。", ja: "100Wh以下は持込み可。100〜160Whは航空会社の同意が必要（2023年の発表。2026年の発表では基準値の記載なし）。", s: SRC.caa2023 },
      ],
    },
    {
      id: "jp",
      title: ja ? "日本（国土交通省）" : "日本（國土交通省）",
      since: ja ? "2026年4月24日から" : "2026-04-24 起",
      main2: SRC.mlitNotice,
      items: [
        { zh: "每人 2 顆，每顆 160 Wh 以下，超過 160 Wh 不能帶。", ja: "1人2個まで、1個160Wh以下。160Whを超えるものは持込み不可。", s: SRC.mlit },
        { zh: "機內不能幫行動電源充電，也不能用行動電源幫其他機器充電；要充請用機內備好的電源。", ja: "機内でモバイルバッテリーを充電しない、モバイルバッテリーから他の機器を充電しない。機内備え付けの電源を使う。", s: SRC.mlitNotice },
        { zh: "不可託運；不要放座位上方的收納櫃；端子貼絕緣膠帶或放進袋子，個別防短路。", ja: "預け入れ不可。収納棚に入れない。端子にテープを貼る、袋に入れるなどショート防止。", s: SRC.mlitNotice },
        { zh: "違反「不可託運、160 Wh 以下、端子防短路、每人 2 顆、不可對行動電源充電」這幾項，可能依航空法處罰（官方沒寫金額）；航空公司可能有更嚴的規定。", ja: "預け入れ不可・160Wh以下・ショート防止・2個まで・機内でのバッテリーへの充電禁止に違反すると、航空法により罰則が科される可能性があります（金額の記載なし）。航空会社がより厳しいルールを設けている場合があります。", s: SRC.mlitNotice },
      ],
    },
  ];
  return (
    <section aria-labelledby="pb-gov" className="space-y-4">
      <h2 id="pb-gov" className="text-base font-normal text-(--text) tracking-wide">
        {ja ? "台湾・日本の公式ルール" : "台灣、日本的官方規定"}
      </h2>
      <div className="grid gap-6 sm:grid-cols-2">
        {blocks.map((b) => (
          <div key={b.id} className="min-w-0 border-t border-(--border) pt-3">
            <h3 className="text-sm font-normal text-(--text)">
              {b.title} <span className="ml-1 text-xs font-light text-(--muted) font-mono">{b.since}</span>
            </h3>
            <ul className="mt-2 space-y-2">
              {b.items.map((it) => (
                <li key={it.zh} className="text-sm font-light text-(--muted) leading-relaxed text-pretty">
                  <span className="text-(--text)">{ja ? it.ja : it.zh}</span>
                  {/* 跟區塊主要來源不同的那一條才在行尾另附連結，其餘出處統一寫在區塊底 */}
                  {it.s !== b.items[0].s && it.s !== b.main2 && (
                    <>
                      {" "}
                      <A s={it.s} ja={ja} />
                    </>
                  )}
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-(--muted) font-light">
              {ja ? "出典：" : "出處："}
              <A s={b.items[0].s} ja={ja} label={ja ? "報道発表" : "新聞稿"} />
              {b.main2 && (
                <>
                  {"　"}
                  <A s={b.main2} ja={ja} label={ja ? "旅客向け通知（PDF）" : "旅客通知（PDF）"} />
                </>
              )}
            </p>
          </div>
        ))}
      </div>
      <p className="text-xs text-(--muted) font-light">{ja ? `公式ページで確認した日：${CHECKED}` : `官方頁面查證日：${CHECKED}`}</p>
    </section>
  );
}
