import Link from "next/link";
import { NEW_YEAR_CHECKED, NY_AFTER, NY_DAYS, NY_GROUPS, type NyFact, type NyKind, type NySrc } from "@/lib/tools/japan-new-year";
import { toolPath } from "@/lib/tools/tool-en";
import type { Locale } from "@/lib/i18n/config";

const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";
const h2 = "text-sm font-normal text-(--text) tracking-wide";

const KIND_LABEL: Record<NyKind, { zh: string; en: string; cls: string }> = {
  official: { zh: "法令・官方公告", en: "Law / official notice", cls: "text-(--accent) border-(--accent)" },
  lastYear: { zh: "去年公告（今年待查）", en: "Last year's notice", cls: "text-(--muted) border-(--border)" },
  check: { zh: "請查官方", en: "Check official", cls: "text-(--muted) border-(--border)" },
};

function Sources({ src, en }: { src: NySrc[]; en: boolean }) {
  if (src.length === 0) return null;
  return (
    <p className="mt-1 text-xs text-(--muted) font-light">
      {en ? "Official: " : "官方來源："}
      {src.map((s, k) => (
        <span key={s.url}>
          {k > 0 && (en ? ", " : "、")}
          <a href={s.url} target="_blank" rel="noopener noreferrer" lang="ja" className={`${link} inline-block py-3`}>
            {en ? s.labelEn : s.label}
          </a>
        </span>
      ))}
    </p>
  );
}

function Fact({ f, en }: { f: NyFact; en: boolean }) {
  const k = KIND_LABEL[f.kind];
  return (
    <li className="border-t border-(--border) pt-3 first:border-t-0 first:pt-0">
      <span className={`inline-block rounded-sm border px-1.5 py-0.5 text-[11px] font-light ${k.cls}`}>{en ? k.en : k.zh}</span>
      <p className="mt-1.5 text-sm text-(--text) font-light leading-relaxed text-pretty">{en ? f.en : f.zh}</p>
      <Sources src={f.src} en={en} />
    </li>
  );
}

export default function JapanNewYearBody({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  const related = [
    { href: "/tools/japan-entry", zh: "日本入境懶人包", en: "Japan entry guide" },
    { href: "/tools/fukuoka-day-trips", zh: "福岡一日遊交通", en: "Fukuoka day trips" },
    { href: "/tools/fukuoka-weather/12", zh: "福岡 12 月天氣與穿搭", en: "Fukuoka weather in December" },
    { href: "/tools/tokyo-weather/12", zh: "東京 12 月天氣與穿搭", en: "Tokyo weather in December" },
    { href: "/tools/osaka-weather/12", zh: "大阪 12 月天氣與穿搭", en: "Osaka weather in December" },
    { href: "/tools/fukuoka-weather/1", zh: "福岡 1 月天氣與穿搭", en: "Fukuoka weather in January" },
    { href: "/tools/tokyo-weather/1", zh: "東京 1 月天氣與穿搭", en: "Tokyo weather in January" },
    { href: "/tools/osaka-weather/1", zh: "大阪 1 月天氣與穿搭", en: "Osaka weather in January" },
    { href: "/tools/jpy", zh: "日幣換匯比價", en: "Yen exchange comparison" },
    { href: "/tools/jp-holidays?y=2027", zh: "台日連休對照（2027）", en: "Taiwan × Japan holidays (2027)" },
  ];
  return (
    <>
      <p className="text-xs text-(--muted) font-light">{en ? `Checked on: ${NEW_YEAR_CHECKED}` : `資料查證日：${NEW_YEAR_CHECKED}`}</p>
      <p className="mt-2 text-xs text-(--muted) font-light leading-relaxed text-pretty">
        {en
          ? "Every year the dates and opening hours change. Railways, post offices and stores usually publish their year-end notices in mid-December, so many items below say \"last year's notice\" or \"check official\" until then. Each line is tagged: law or this year's official notice, last year's notice (reference only), or something I could not read."
          : "每年都會變。鐵路、郵局、店家的年末年始公告多半 12 月中旬才出，所以下面不少項目標「去年公告」或「請查官方」。每一條都標了類型：法令／今年的官方公告、去年的公告（只當參考）、我沒讀到的。"}
      </p>

      <section aria-labelledby="ny-days" className="mt-8">
        <h2 id="ny-days" className={h2}>{en ? "Day by day: 29 Dec 2026 – 3 Jan 2027" : "逐日看：2026/12/29 – 2027/1/3"}</h2>
        <ol className="mt-3 grid gap-4">
          {NY_DAYS.map((d) => (
            <li key={d.id} id={d.id} className="scroll-mt-20 border border-(--border) rounded-sm bg-(--surface) px-4 py-4">
              <div className="flex items-baseline gap-3">
                <h3 className="font-serif text-xl font-normal text-(--text)">{d.md}</h3>
                <span className="text-sm text-(--muted) font-light">{en ? d.enWeek : `（${d.zhWeek}）`}</span>
                {(en ? d.enTag : d.zhTag) && <span className="ml-auto text-xs text-(--muted) font-light">{en ? d.enTag : d.zhTag}</span>}
              </div>
              <ul className="mt-3 space-y-3">
                {d.facts.map((f) => (
                  <Fact key={f.zh.slice(0, 24)} f={f} en={en} />
                ))}
              </ul>
            </li>
          ))}
        </ol>
        <div className="mt-4 border-l border-(--border) pl-4">
          <p className="text-sm text-(--muted) font-light leading-relaxed text-pretty">{en ? NY_AFTER.en : NY_AFTER.zh}</p>
          <Sources src={NY_AFTER.src} en={en} />
        </div>
      </section>

      <section aria-labelledby="ny-groups" className="mt-12">
        <h2 id="ny-groups" className={h2}>{en ? "By type of place" : "按業別看"}</h2>
        <dl className="mt-3 divide-y divide-(--border) border-y border-(--border)">
          {NY_GROUPS.map((g) => (
            <div key={g.id} className="py-3">
              <dt className="text-sm font-normal text-(--text)">{en ? g.en : g.zh}</dt>
              <dd className="mt-1 text-sm text-(--muted) font-light leading-relaxed text-pretty">{en ? g.enBody : g.zhBody}</dd>
              <dd><Sources src={g.src} en={en} /></dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="ny-related" className="mt-12">
        <h2 id="ny-related" className={h2}>{en ? "Related tools" : "相關工具"}</h2>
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
