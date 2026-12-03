import Link from "next/link";
import EntryChecklist from "@/components/tools/EntryChecklist";
import { ALLOWANCES, BANNED_EN, BANNED_ZH, ENTRY_STEPS, GUIDE_UPDATED, SRC } from "@/lib/tools/japan-travel-guides";
import { toolPath } from "@/lib/tools/tool-en";
import type { Locale } from "@/lib/i18n/config";

const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";
const h2 = "text-sm font-normal text-(--text) tracking-wide";

export default function JapanEntryBody({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  const items = ENTRY_STEPS.map((s) => ({
    id: s.id,
    title: en ? s.en : s.zh,
    detail: en ? s.enDetail : s.zhDetail,
    src: s.src.map((x) => ({ label: en ? x.labelEn : x.label, url: x.url })),
  }));
  const banned = en ? BANNED_EN : BANNED_ZH;
  const related = [
    { href: "/tools/japan-tax#refund", zh: "日本退稅試算", en: "Tax-free refund calculator" },
    { href: "/tools/fukuoka-day-trips", zh: "福岡一日遊交通", en: "Fukuoka day trips" },
    { href: "/tools/fukuoka-weather", zh: "福岡天氣", en: "Fukuoka weather" },
    { href: "/tools/taiwan-fukuoka", zh: "台灣 ⇄ 福岡航班", en: "Taiwan ⇄ Fukuoka flights" },
    { href: "/tools/jpy", zh: "日幣換匯比價", en: "Yen exchange comparison" },
    { href: "/tools/airport-distance", zh: "機場距離", en: "Airport distance" },
  ].filter((r) => !en || !["/tools/fukuoka-weather"].includes(r.href));
  return (
    <>
      <p className="text-xs text-(--muted) font-light">{en ? `Data updated: ${GUIDE_UPDATED}` : `資料更新日：${GUIDE_UPDATED}`}</p>
      {/* 頂部一句摘要（2026-12-03，UX 健檢包 C）：從清單前 3 項產生，不另外寫死 */}
      <p className="mt-4 border-l-2 border-(--accent) pl-4 text-lg font-light leading-relaxed text-(--text) sm:pl-6 sm:text-xl">
        {en ? "Do these 3 things first: " : "出發前先做這 3 件事："}
        {items.slice(0, 3).map((it, i) => (
          <span key={it.id}>
            {i > 0 && (en ? "; " : "、")}
            <strong className="font-normal text-(--accent)">{i + 1}. {it.title}</strong>
          </span>
        ))}
        {en ? "." : "。"}
      </p>
      <section aria-labelledby="entry-steps" className="mt-6">
        <h2 id="entry-steps" className={h2}>{en ? "Checklist before you fly" : "出發前清單 · Checklist"}</h2>
        <p className="mt-1 mb-3 text-xs text-(--muted) font-light leading-relaxed text-pretty">
          {en ? "Tick items off as you go. Ticks are saved in this browser only." : "做完一項勾一項，勾選只存在這個瀏覽器，不會上傳。"}
        </p>
        <EntryChecklist
          items={items}
          en={en}
          srcLabel={en ? "Official source: " : "官方來源："}
          resetLabel={en ? "Clear ticks" : "全部取消勾選"}
          progress={en ? "{n} of {total} done" : "已完成 {n} / {total}"}
        />
      </section>
      <section aria-labelledby="entry-allow" className="mt-12">
        <h2 id="entry-allow" className={h2}>{en ? "Duty-free allowance (per adult)" : "免稅攜帶額度（每位成人）"}</h2>
        <dl className="mt-3 divide-y divide-(--border) border-y border-(--border)">
          {ALLOWANCES.map((a) => (
            <div key={a.en} className="py-3 sm:flex sm:gap-4">
              <dt className="text-sm font-light text-(--text) sm:w-36 sm:shrink-0">{en ? a.en : a.zh}</dt>
              <dd className="mt-1 sm:mt-0 text-sm text-(--muted) font-light text-pretty">{en ? a.valueEn : a.value}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-xs text-(--muted) font-light leading-relaxed text-pretty">
          {en ? "Cash and other means of payment worth over ¥1,000,000 must be declared (checks, traveler's checks, securities and gold over 1 kg of 90%+ purity too). " : "攜帶現金或其他支付工具超過 100 萬日圓要申報（含外幣現金、支票、旅行支票、有價證券，以及超過 1 公斤、純度 90% 以上的金塊）。"}
          <a href={SRC.customs.url} target="_blank" rel="noopener noreferrer" className={`${link} inline-block py-3`}>{en ? SRC.customs.labelEn : SRC.customs.label}</a>
        </p>
      </section>
      <section aria-labelledby="entry-banned" className="mt-12">
        <h2 id="entry-banned" className={h2}>{en ? "Items you cannot or should not bring" : "不能帶、要小心的東西"}</h2>
        <ul className="mt-3 space-y-3">
          {banned.map((b) => (
            <li key={b.slice(0, 20)} className="text-sm text-(--muted) font-light leading-relaxed text-pretty border-l border-(--border) pl-4">{b}</li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-(--muted) font-light">
          {en ? "Official: " : "官方："}
          <a href={SRC.customs.url} target="_blank" rel="noopener noreferrer" className={`${link} inline-block py-3`}>{en ? SRC.customs.labelEn : SRC.customs.label}</a>
          {en ? ", " : "、"}
          <a href={SRC.customsLaw.url} target="_blank" rel="noopener noreferrer" className={`${link} inline-block py-3`}>{en ? SRC.customsLaw.labelEn : SRC.customsLaw.label}</a>
        </p>
      </section>
      <section aria-labelledby="entry-related" className="mt-12">
        <h2 id="entry-related" className={h2}>{en ? "Related tools" : "相關工具"}</h2>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2">
          {related.map((r) => (
            <li key={r.href}>
              <Link href={toolPath(locale, r.href)} className="flex min-h-11 items-center border border-(--border) rounded-sm bg-(--surface) px-4 text-sm font-light hover:border-(--accent) transition-colors">
                {en ? r.en : r.zh}
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
