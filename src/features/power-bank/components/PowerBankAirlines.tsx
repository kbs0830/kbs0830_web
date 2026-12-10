import { AIRLINES, CHECKED, SRC, type Src } from "@/features/power-bank/lib/rules";

// 台日主要航空公司的行動電源規定（Server Component）：每家一段，機上能不能用／充電＋官網寫到的重點＋官網連結與日期。
// 全部是官網原文大意，官網沒寫的就寫「請看航空公司官網」，不猜
const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";

// 連結文字用短名（頁名全文在 title，長的頁名會在手機上折成兩三行）；日期是官網頁上標的發布日，沒標日期的官網頁就不寫
const A = ({ s, ja, label }: { s: Src; ja: boolean; label: string }) => (
  <a href={s.url} target="_blank" rel="noopener noreferrer" title={ja ? s.ja : s.zh} className={`${link} text-xs inline-block py-3.5 -my-3.5 px-2.5 -mx-2.5`}>
    {label}
    {s.published ? `（${s.published}）` : ""}
  </a>
);

export default function PowerBankAirlines({ locale = "zh-Hant" }: { locale?: "zh-Hant" | "ja" }) {
  const ja = locale === "ja";
  return (
    <section aria-labelledby="pb-airlines" className="space-y-3">
      <h2 id="pb-airlines" className="text-base font-normal text-(--text) tracking-wide">
        {ja ? "航空会社ごとの機内ルール" : "各家航空公司：機上能不能用、能不能充"}
      </h2>
      <p className="text-sm font-light text-(--muted) leading-relaxed text-pretty">
        {ja
          ? "政府の基準より厳しい航空会社があります（例：チャイナエアラインとスターラックス航空は100Wh超を不可としています）。以下は各社の公式サイトの記載です。"
          : "有些航空公司比政府規定更嚴（例：華航、星宇官網寫超過 100 Wh 就不能帶）。以下依各家官網整理，官網沒寫的不猜。"}
      </p>
      <ul className="divide-y divide-(--border) border-y border-(--border)">
        {AIRLINES.map((a) => {
          const s: Src = SRC[a.src];
          const s2: Src | null = a.src2 ? SRC[a.src2] : null;
          return (
            <li key={a.id} id={`al-${a.id}`} className="py-3 sm:flex sm:gap-4">
              <div className="text-sm text-(--text) sm:w-44 sm:shrink-0">{ja ? a.ja : a.zh}</div>
              <div className="mt-1 sm:mt-0 min-w-0 space-y-1 text-sm font-light text-(--muted) leading-relaxed text-pretty">
                <p>
                  <span className="text-(--text)">{ja ? "機内：" : "機上："}</span>
                  {ja ? a.useJa : a.useZh}
                </p>
                {(ja ? a.noteJa : a.noteZh) && <p>{ja ? a.noteJa : a.noteZh}</p>}
                <p className="text-xs">
                  <A s={s} ja={ja} label={ja ? "出典" : "出處"} />
                  {s2 && (
                    <>
                      {"　"}
                      <A s={s2} ja={ja} label={ja ? "機内ルールの出典" : "機上規定出處"} />
                    </>
                  )}
                </p>
              </div>
            </li>
          );
        })}
      </ul>
      <p className="text-xs text-(--muted) font-light">
        {ja ? `公式サイトで確認した日：${CHECKED}。リストにない航空会社は、各社の公式サイトをご確認ください。` : `官網查證日：${CHECKED}。沒列在這裡的航空公司，請看該公司官網。`}
      </p>
    </section>
  );
}
