"use client";

import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { RENT_DEFAULTS, calcRent, type FlagCode, type RentInput, type RentLine } from "@/features/rent-cost/lib/rent-cost";
import SortableList from "@/shared/ui/SortableList";
import type { SortOption } from "@/shared/ui/SortControl";
import CopyText from "@/shared/tool-kit/CopyText";
import type { Locale } from "@/shared/i18n/config";
import { scrollBehavior } from "@/shared/client/motion";

// 日本租屋初期費用試算（2026-12-02）。全部在瀏覽器算；網址 ?rent=60000&fee=3000… 可以分享。
// 只有仲介手数料有法定上限（calcRent 檢查），其他項目是使用者輸入加總，不是標準。
// 費用明細排序（2026-12-02，使用者要求所有排名清單都能切換方向）：預設是付款順序，可改依金額
type LineSort = "rec" | "amount";
const sortOptions: Record<Locale, SortOption<LineSort>[]> = {
  "zh-Hant": [
    { key: "rec", label: "預設順序", asc: "預設在前", desc: "反過來" },
    { key: "amount", label: "金額", asc: "低 → 高", desc: "高 → 低" },
  ],
  en: [
    { key: "rec", label: "Default order", asc: "Default", desc: "Reversed" },
    { key: "amount", label: "Amount", asc: "Smallest first", desc: "Largest first" },
  ],
  ja: [
    { key: "rec", label: "標準の順", asc: "標準", desc: "逆順" },
    { key: "amount", label: "金額", asc: "少ない順", desc: "多い順" },
  ],
};
type Key = keyof RentInput;
type Lang = "zh-Hant" | "en" | "ja";
const FIELDS: { k: Key; max: number }[] = [
  { k: "rent", max: 9_999_999 },
  { k: "fee", max: 999_999 },
  { k: "deposit", max: 24 },
  { k: "key", max: 24 },
  { k: "agent", max: 24 },
  { k: "guarantorPct", max: 300 },
  { k: "insurance", max: 999_999 },
  { k: "lock", max: 999_999 },
  { k: "moveInDays", max: 31 },
  { k: "daysInMonth", max: 31 },
];
const TXT: Record<Lang, {
  fields: Record<Key, string>;
  hints: Partial<Record<Key, string>>;
  lines: Record<RentLine["id"], [string, string]>;
  total: string;
  mult: (m: string) => string;
  monthly: (y: string) => string;
  flag: (c: FlagCode, agent: number, amt: string) => string;
  reset: string;
  copyLabel: string;
  head: string;
  limitNote: string;
  barLabel: string;
  barGo: string;
}> = {
  "zh-Hant": {
    fields: { rent: "月租（家賃，日圓）", fee: "管理費・共益費（日圓／月）", deposit: "敷金（個月）", key: "礼金（個月）", agent: "仲介手数料（個月，稅前）", guarantorPct: "保証会社（月租＋管理費的 %）", insurance: "火災保険（日圓，約 2 年）", lock: "鍵交換（日圓）", moveInDays: "當月要付幾天（0＝不收）", daysInMonth: "當月天數" },
    hints: { agent: "法定上限：一方 0.5 個月（含稅 0.55），雙方合計 1 個月（含稅 1.1）" },
    lines: {
      deposit: ["敷金（押金）", "退租時扣掉原狀回復費後退還"],
      key: ["礼金（禮金）", "給房東的謝禮，不退還"],
      agent: ["仲介手数料（含稅 10%）", "唯一有法定上限的項目"],
      guarantor: ["保証会社 初回費用", "（月租＋管理費）× 百分比"],
      insurance: ["火災保険", "多數合約要求加入"],
      lock: ["鍵交換費", "換鎖，業者指定或另計"],
      first: ["當月日割り家賃", "入住日到月底，月租＋管理費按天算"],
      next: ["下個月家賃", "月租＋管理費，通常入住前先付"],
    },
    total: "初期費用合計",
    mult: (m) => `約月租的 ${m} 倍`,
    monthly: (y) => `之後每月固定 ${y}（月租＋管理費）`,
    flag: (c, a, amt) =>
      c === "over-total"
        ? `仲介手数料 ${a} 個月（稅前）已經超過雙方合計的法定上限 1 個月（含稅 1.1 個月）。這一項不應該是這個數字，請跟業者確認。`
        : c === "over-one-side"
          ? `仲介手数料 ${a} 個月（稅前）超過 0.5 個月（含稅 0.55 個月）。只有在業者事前取得你的承諾時，才可以向借主收超過這個數字（貸主那邊要少付，雙方合計不超過稅前 1 個月）。看一下重要事項說明書或申込書有沒有你簽名同意。`
          : c === "within"
            ? `仲介手数料 ${amt}（含稅）在一方上限 0.55 個月以內。`
            : "敷金、礼金、保証会社、火災保険、鍵交換沒有統一的上限：這幾項是合約與業者決定，上面的數字是你輸入的，不是標準。",
    reset: "改回常見的填法",
    copyLabel: "複製明細",
    head: "日本租屋初期費用試算",
    barLabel: "要先準備（日圓）",
    barGo: "看明細",
    limitNote: "仲介手数料以「月租」計算（不含管理費）；有承諾時一方可超過 0.55 個月，但雙方合計不得超過 1.1 個月（含稅）。",
  },
  en: {
    fields: { rent: "Monthly rent (yen)", fee: "Management fee (yen / month)", deposit: "Deposit, shikikin (months)", key: "Key money, reikin (months)", agent: "Agent fee (months, before tax)", guarantorPct: "Guarantor company (% of rent + fee)", insurance: "Fire insurance (yen, about 2 yrs)", lock: "Lock exchange (yen)", moveInDays: "Days to pay this month (0 = none)", daysInMonth: "Days in the move-in month" },
    hints: { agent: "Legal cap: 0.5 month per side (0.55 with tax), 1 month combined (1.1 with tax)" },
    lines: {
      deposit: ["Deposit (shikikin)", "Refunded at move-out minus restoration costs"],
      key: ["Key money (reikin)", "A gift to the landlord; not refunded"],
      agent: ["Agent fee (incl. 10% tax)", "The only item with a legal cap"],
      guarantor: ["Guarantor company, first fee", "(rent + fee) x the percentage"],
      insurance: ["Fire insurance", "Most contracts require it"],
      lock: ["Lock exchange", "Set by the agent, or billed separately"],
      first: ["Pro-rated rent, first month", "Move-in day to month end, rent + fee by day"],
      next: ["Next month's rent", "Rent + fee, usually paid before move-in"],
    },
    total: "Total move-in cost",
    mult: (m) => `About ${m}x the monthly rent`,
    monthly: (y) => `Then ${y} every month (rent + fee)`,
    flag: (c, a, amt) =>
      c === "over-total"
        ? `An agent fee of ${a} months (before tax) is above the legal combined cap of 1 month (1.1 with tax). This line should not be this number; check with the agent.`
        : c === "over-one-side"
          ? `An agent fee of ${a} months (before tax) is above 0.5 month (0.55 with tax). An agent may charge the tenant more than that only with the tenant's prior consent (the landlord then pays less; the two together stay within 1 month before tax). Check whether you signed to agree in the explanation of important matters or the application form.`
          : c === "within"
            ? `The agent fee of ${amt} (incl. tax) is within the 0.55-month one-side cap.`
            : "Deposit, key money, guarantor, insurance and lock exchange have no common cap: the contract and agent decide them. The figures above are what you entered, not a standard.",
    reset: "Reset to typical values",
    copyLabel: "Copy breakdown",
    head: "Japan rental move-in cost estimate",
    barLabel: "Total to prepare (yen)",
    barGo: "See breakdown",
    limitNote: "The agent fee is based on the monthly rent only (not the management fee). With consent one side may pay more than 0.55 month, but the two sides together cannot exceed 1.1 months including tax.",
  },
  ja: {
    fields: { rent: "家賃（円／月）", fee: "管理費・共益費（円／月）", deposit: "敷金（か月分）", key: "礼金（か月分）", agent: "仲介手数料（か月分・税抜）", guarantorPct: "保証会社（家賃＋管理費の％）", insurance: "火災保険（円・約2年分）", lock: "鍵交換費（円）", moveInDays: "入居月に払う日数（0＝なし）", daysInMonth: "入居月の日数" },
    hints: { agent: "法定の上限：依頼者の一方から0.5か月分（税込0.55）、双方の合計で1か月分（税込1.1）" },
    lines: {
      deposit: ["敷金", "退去時に原状回復費を引いて返金"],
      key: ["礼金", "大家さんへのお礼。返金なし"],
      agent: ["仲介手数料（税10%込み）", "法定の上限があるのはこの項目だけ"],
      guarantor: ["保証会社 初回保証料", "（家賃＋管理費）×パーセント"],
      insurance: ["火災保険", "多くの契約で加入が必要"],
      lock: ["鍵交換費", "業者の指定、または別途請求"],
      first: ["入居月の日割り家賃", "入居日から月末まで、家賃＋管理費を日割り"],
      next: ["翌月分の家賃", "家賃＋管理費。通常は入居前に支払い"],
    },
    total: "初期費用の合計",
    mult: (m) => `家賃の約${m}か月分`,
    monthly: (y) => `毎月の支払いは ${y}（家賃＋管理費）`,
    flag: (c, a, amt) =>
      c === "over-total"
        ? `仲介手数料 ${a}か月分（税抜）は、双方合計の上限1か月分（税込1.1か月分）を超えています。この金額になるのは不自然です。不動産会社に確認してください。`
        : c === "over-one-side"
          ? `仲介手数料 ${a}か月分（税抜）は0.5か月分（税込0.55か月分）を超えています。借主からこれ以上受け取れるのは、依頼を受ける際に借主の承諾を得ている場合だけです（その分、貸主側は減り、双方合計は税抜1か月分以内）。重要事項説明書や申込書に同意の記載・署名がないか確認しましょう。`
          : c === "within"
            ? `仲介手数料 ${amt}（税込）は、一方の上限0.55か月分以内です。`
            : "敷金・礼金・保証会社・火災保険・鍵交換には共通の上限がありません。契約と不動産会社次第です。上の数字はあなたの入力値で、標準ではありません。",
    reset: "一般的な入力例に戻す",
    copyLabel: "内訳をコピー",
    head: "賃貸の初期費用シミュレーション",
    barLabel: "用意する合計（円）",
    barGo: "内訳を見る",
    limitNote: "仲介手数料は家賃（管理費を除く）をもとに計算します。承諾がある場合、一方が0.55か月分を超えてもよいのは、双方合計が税込1.1か月分以内のときだけです。",
  },
};

const field = "scroll-mb-24 w-full min-h-12 bg-transparent border border-(--border) rounded-sm px-3 py-2 text-base text-(--text) font-mono focus:outline-hidden focus:border-(--accent)";
const num = (s: string, max: number) => {
  const v = parseFloat(s);
  return Number.isFinite(v) && v >= 0 ? Math.min(v, max) : 0;
};
const clean = (s: string) => s.replace(/[^\d.]/g, "").slice(0, 9);

export default function RentCost({ locale = "zh-Hant" }: { locale?: Locale }) {
  const t = TXT[locale];
  const params = useSearchParams();
  const [vals, setVals] = useState<Record<Key, string>>(() => {
    const o = {} as Record<Key, string>;
    for (const { k } of FIELDS) o[k] = clean(params.get(k) ?? "") || String(RENT_DEFAULTS[k]);
    return o;
  });
  const set = (k: Key, v: string) => {
    const next = { ...vals, [k]: clean(v) };
    setVals(next);
    history.replaceState(null, "", `?${new URLSearchParams(next)}`);
  };
  const input = {} as RentInput;
  for (const { k, max } of FIELDS) input[k] = num(vals[k], max);
  if (input.daysInMonth < 28) input.daysInMonth = 28;
  const r = calcRent(input);
  const yen = (n: number) => `¥${Math.round(n).toLocaleString("en-US")}`;
  const summary = [
    `${t.head}`,
    ...r.lines.map((l) => `${t.lines[l.id][0]}: ${yen(l.amount)}`),
    `${t.total}: ${yen(r.total)}`,
  ].join("\n");
  // 手機（2026-12-12，使用者實測回饋）：輸入欄把首屏填滿、合計在下面一整屏之外，改月租看不到變化。
  // 明細還在畫面下方（還沒捲到）時，底部浮一條合計；明細進到畫面就收起來，不重複。桌機不浮（欄位三欄、合計近）。
  const detail = useRef<HTMLElement>(null);
  const [below, setBelow] = useState(false);
  useEffect(() => {
    const el = detail.current;
    if (!el) return;
    // 下緣縮 64px：明細頂端爬到合計條上方才算「看得到」，不會被條壓住
    const io = new IntersectionObserver(([e]) => setBelow(!e.isIntersecting && e.boundingClientRect.top > 0), { rootMargin: "0px 0px -64px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  // 給螢幕閱讀器的數字延遲 1 秒再更新，連續打字不會每個字都唸一次
  const [spoken, setSpoken] = useState(r.total);
  useEffect(() => {
    const id = setTimeout(() => setSpoken(r.total), 1000);
    return () => clearTimeout(id);
  }, [r.total]);
  const levelCls = { info: "border-(--border) text-(--muted)", warn: "border-(--accent) text-(--text)", no: "border-(--warn) text-(--warn)" } as const;

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-3">
        {FIELDS.map(({ k }) => (
          <label key={k} className={`flex flex-col gap-2 text-[13px] text-(--muted) font-mono leading-snug`}>
            <span className="min-h-[2.6em]">{t.fields[k]}</span>
            <input inputMode="decimal" value={vals[k]} onChange={(e) => set(k, e.target.value)} className={field} aria-describedby={k === "agent" ? "rent-agent-hint" : undefined} />
          </label>
        ))}
      </div>
      <p id="rent-agent-hint" className="-mt-4 text-sm font-light text-(--muted)">
        {t.hints.agent}
      </p>
      <button
        type="button"
        onClick={() => {
          const o = {} as Record<Key, string>;
          for (const { k } of FIELDS) o[k] = String(RENT_DEFAULTS[k]);
          setVals(o);
          history.replaceState(null, "", location.pathname);
        }}
        className="min-h-11 px-4 text-base sm:text-sm border border-(--border) rounded-sm text-(--muted) hover:text-(--accent) hover:border-(--accent) transition-colors"
      >
        {t.reset}
      </button>

      <section ref={detail} id="rent-detail" aria-live="polite" className="scroll-mt-20 space-y-6">
        <div>
          <p className="text-[13px] text-(--muted) font-mono tracking-wide">{t.total}</p>
          <p className="mt-1 text-4xl font-light font-mono text-(--accent)">{yen(r.total)}</p>
          <p className="mt-2 text-base font-light text-(--muted)">
            {r.multiple !== null && <>{t.mult(r.multiple.toFixed(1))}。</>}
            {t.monthly(yen(r.monthly))}
          </p>
        </div>
        <SortableList
          id="sort"
          locale={locale}
          options={sortOptions[locale]}
          defaultSort={{ key: "rec", dir: "asc" }}
          className="divide-y divide-(--border) border-y border-(--border)"
          itemClassName="flex items-baseline justify-between gap-4 py-3"
          items={r.lines.map((l, i) => ({
            id: l.id,
            values: { rec: i, amount: l.amount },
            node: (
              <>
                <div className="min-w-0">
                  <p className="text-base font-light text-(--text)">{t.lines[l.id][0]}</p>
                  <p className="text-sm font-light text-(--muted)">{t.lines[l.id][1]}</p>
                </div>
                <p className="shrink-0 text-lg font-mono text-(--text)">{yen(l.amount)}</p>
              </>
            ),
          }))}
        />
        <CopyText text={summary} locale={locale} label={t.copyLabel} />
        <ul className="space-y-3">
          {r.flags.map((f) => (
            <li key={f.code} className={`border-l-2 pl-4 py-1 text-base font-light leading-relaxed ${levelCls[f.level]}`}>
              {t.flag(f.code, f.agent, yen(f.amount))}
            </li>
          ))}
        </ul>
        <p className="text-sm font-light text-(--muted)">{t.limitNote}</p>
      </section>

      <div
        aria-hidden={!below}
        inert={!below}
        data-rent-bar={below ? "show" : "hide"}
        className={`rent-bar fixed inset-x-0 bottom-0 z-40 border-t border-(--border) bg-(--bg)/95 px-4 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur-sm transition-[translate,opacity] duration-300 ease-(--ease-ma) motion-reduce:transition-none lg:hidden ${
          below ? "translate-y-0 opacity-100" : "translate-y-full opacity-0"
        }`}
      >
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs text-(--muted) font-mono">{t.barLabel}</p>
            <p aria-hidden="true" data-testid="rent-bar-total" className="truncate text-2xl font-light font-mono text-(--accent)">{yen(r.total)}</p>
            <span className="sr-only" role="status" aria-live="polite">{`${t.total} ${yen(spoken)}`}</span>
          </div>
          <button
            type="button"
            aria-controls="rent-detail"
            onClick={() => detail.current?.scrollIntoView({ block: "start", behavior: scrollBehavior() })}
            className="min-h-11 shrink-0 rounded-sm border border-(--accent) px-4 text-sm font-light text-(--accent)"
          >
            {t.barGo}
          </button>
        </div>
      </div>
    </div>
  );
}
