import type { Locale } from "@/shared/i18n/config";

// 日本免稅（退稅）新舊制對照＋官方來源（2026-12-02）。三語共用，Server Component。
// 手機上一列一張卡（不用寬表格）；每個數字都對得到 国税庁 Q&A 的問號，來源清單在下面。
// 資料更新日改這裡的 UPDATED；規則改了要連同 features/japan-tax/lib/japan-tax.ts 一起看。
export const TAX_FREE_UPDATED = "2026-12-02";

const NTA = "https://www.nta.go.jp/publication/pamph/shohi/menzei/201805/format/002.htm";
const SOURCES = [
  { id: "nta", url: NTA, zh: "国税庁：輸出物品販売場制度のリファンド方式への見直し（總覽頁，2026-11-13 更新）", en: "National Tax Agency: Revision of the tax-free system to the refund method (hub page, updated 2026-11-13)", ja: "国税庁：輸出物品販売場制度のリファンド方式への見直し（令和8年11月13日更新）" },
  { id: "qa1", url: "https://www.nta.go.jp/publication/pamph/shohi/menzei/201805/pdf/0025012-025_02.pdf", zh: "国税庁 Q&A（リファンド方式・概要編，令和 8 年 11 月改訂）問 4、19、23", en: "NTA Q&A, refund method, overview (revised Nov 2026): Q4, Q19, Q23", ja: "国税庁 Q&A（リファンド方式・概要編、令和8年11月改訂）問4・19・23" },
  { id: "qa2", url: "https://www.nta.go.jp/publication/pamph/shohi/menzei/201805/pdf/0026006-152_01.pdf", zh: "国税庁 Q&A（リファンド方式・詳細編，令和 8 年 7 月）問 57（怎麼退由店家與退稅業者決定）", en: "NTA Q&A, refund method, detailed (July 2026): Q57 (how the refund is paid is up to stores and operators)", ja: "国税庁 Q&A（リファンド方式・詳細編、令和8年7月）問57（返金方法は店舗・返金事業者が決める）" },
  { id: "guide", url: "https://www.nta.go.jp/publication/pamph/shohi/menzei/201805/pdf/0026011-052_03.pdf", urlEn: "https://www.nta.go.jp/publication/pamph/shohi/menzei/201805/pdf/0026011-052_01.pdf", urlJa: "https://www.nta.go.jp/publication/pamph/shohi/menzei/201805/pdf/0026011-052_05.pdf", zh: "国税庁：日本購物退稅指南（繁體中文，旅客用手續圖）", en: "NTA: Tax Refund Procedures (English, for travelers)", ja: "国税庁：免税手続の手順（旅行者向け）" },
] as const;

type Row = { k: string; zh: [string, string, string]; en: [string, string, string]; ja: [string, string, string] };
// [項目, 舊制（~2026-10-31）, 新制（2026-11-01~）]
const ROWS: Row[] = [
  {
    k: "pay",
    zh: ["付款方式", "店頭當場免稅，付未稅價", "先付含稅價，出境確認後才退稅"],
    en: ["At the register", "Tax waived on the spot; you pay the pre-tax price", "You pay the tax-included price; the tax is refunded after customs confirms"],
    ja: ["支払い", "店頭でその場で免税（税抜価格で支払い）", "まず税込で支払い、出国時の税関確認のあとに消費税が戻る"],
  },
  {
    k: "min",
    zh: ["最低金額", "一般物品與消耗品分開算，各自滿 5,000 日圓", "不分類，同店同天稅抜合計滿 5,000 日圓"],
    en: ["Minimum spend", "General goods and consumables counted separately, ¥5,000 each", "One total per store per day: ¥5,000 before tax, no categories"],
    ja: ["下限額", "一般物品と消耗品を分けて、それぞれ5,000円以上", "区分なし。同じ店・同じ日の税抜合計が5,000円以上"],
  },
  {
    k: "cap",
    zh: ["消耗品上限", "同店同天 50 萬日圓、要特殊包裝", "上限與特殊包裝要求都廢止"],
    en: ["Consumables cap", "¥500,000 per store per day, special packaging required", "Cap and special packaging rule both abolished"],
    ja: ["消耗品の上限", "同じ店・同じ日で50万円まで、特殊包装が必要", "上限額も特殊包装の要件も廃止"],
  },
  {
    k: "ship",
    zh: ["寄送回國", "2025-04-01 起已廢止（別送）", "別送的商品不能確認、拿不到退稅，要自己帶出國"],
    en: ["Shipping home", "Separate shipping was already abolished on 1 April 2025", "Goods shipped separately cannot be confirmed and get no refund; carry them out yourself"],
    ja: ["別送", "令和7年4月1日に廃止済み", "別送した商品は確認できず還付なし。自分で持ち出す"],
  },
  {
    k: "days",
    zh: ["期限", "出境時把商品帶出國，沒帶出會被海關補徵", "購買日翌日起 90 天內，從出境的機場或港口確認（例：11/1 買 → 隔年 1/30 截止）"],
    en: ["Deadline", "Goods must leave with you; otherwise customs collects the tax", "Within 90 days from the day after purchase, at the airport or port you leave from (bought 1 Nov → deadline 30 Jan)"],
    ja: ["期限", "商品を持ち出さないと税関で消費税を徴収", "購入日の翌日から90日以内に、出国する空港・港で確認（11月1日購入なら翌年1月30日まで）"],
  },
  {
    k: "fee",
    zh: ["手續費", "不適用", "怎麼退、手續費誰出，法令沒規定，依店家與退稅業者"],
    en: ["Fees", "Not applicable", "The law does not set how refunds are paid or who bears fees; it depends on the store and refund operator"],
    ja: ["手数料", "なし", "返金方法や手数料は法令に定めがなく、店舗・返金事業者による"],
  },
];

export default function TaxFreeRules({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  const ja = locale === "ja";
  const h = ja
    ? { title: "旧制度と新制度（リファンド方式）の違い", old: "旧制度（〜2026年10月31日）", now: "新制度（2026年11月1日〜）", upd: "データ更新日", src: "公式の出典（国税庁）", note: "上の表の数字は、下の国税庁の資料で確認したものです。" }
    : en
      ? { title: "Old system vs the new refund method", old: "Old system (to 31 Oct 2026)", now: "New system (from 1 Nov 2026)", upd: "Data updated", src: "Official sources (National Tax Agency)", note: "Every figure here was checked against the National Tax Agency documents below." }
      : { title: "舊制 vs 2026 新制（リファンド方式）對照", old: "舊制（~2026-10-31）", now: "新制（2026-11-01 起）", upd: "資料更新日", src: "官方來源（国税庁）", note: "這裡每個數字都對過下面国税庁的原文。" };
  const pick = (r: Row) => (ja ? r.ja : en ? r.en : r.zh);
  return (
    <section aria-labelledby="tf-rules" className="mt-12 space-y-4">
      <h2 id="tf-rules" className="text-sm font-normal text-(--text) tracking-wide">
        {h.title}
      </h2>
      <p className="text-xs font-light text-(--muted)">
        {h.upd}：<time dateTime={TAX_FREE_UPDATED} className="font-mono">{TAX_FREE_UPDATED}</time>。{h.note}
      </p>
      <ul className="space-y-3">
        {ROWS.map((r) => {
          const [k, o, n] = pick(r);
          return (
            <li key={r.k} className="border border-(--border) rounded-sm p-4 space-y-2">
              <p className="text-[11px] text-(--muted) font-mono tracking-wide">{k}</p>
              <div className="grid gap-2 sm:grid-cols-2 sm:gap-4 text-sm font-light leading-relaxed">
                <p className="text-(--muted)">
                  <span className="block text-[11px] font-mono tracking-wide">{h.old}</span>
                  {o}
                </p>
                <p className="text-(--text)">
                  <span className="block text-[11px] font-mono tracking-wide text-(--accent)">{h.now}</span>
                  {n}
                </p>
              </div>
            </li>
          );
        })}
      </ul>
      <div className="space-y-1.5">
        <h3 className="text-[11px] text-(--muted) font-mono tracking-wide">{h.src}</h3>
        <ul className="space-y-1.5 text-xs font-light leading-relaxed">
          {SOURCES.map((s) => (
            <li key={s.id}>
              <a href={"urlEn" in s ? (ja ? s.urlJa : en ? s.urlEn : s.url) : s.url} target="_blank" rel="noopener noreferrer" className="inline-block py-1 text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">
                {ja ? s.ja : en ? s.en : s.zh}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
