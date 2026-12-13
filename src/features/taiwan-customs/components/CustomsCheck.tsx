"use client";

import { useEffect, useEffectEvent, useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { BOTTLES, EMPTY, bottlesMl, checkCustoms, worstLevel, type AgeBand, type CustomsInput } from "@/features/taiwan-customs/lib/rules";
import { useJson } from "@/shared/client/hooks";
import { isJpyRate } from "@/features/jpy/lib/jpy-rate-guard";
import type { JpyRate } from "@/features/jpy/lib/jpy-rate";
import { MARK } from "@/features/taiwan-customs/components/marks";
import type { Locale } from "@/shared/i18n/config";
import AnswerBar from "@/shared/tool-kit/AnswerBar";

// 回台灣入境檢查：清點行李 → 綠線／紅線／超過限量／不能帶。全部在瀏覽器算、不存輸入；
// 有填的欄位寫進網址（replaceState），可以把結果傳給同行的人。規則與數字在 features/taiwan-customs/lib/rules.ts
type Key =
  | "can" | "yongo" | "wine" | "issho" | "cig" | "pk" | "cigar" | "heat" | "ecig"
  | "goods" | "otc" | "otcT" | "sup" | "supT" | "lens" | "tea" | "shi" | "rice" | "food" | "cash";
const KEYS: Key[] = ["can", "yongo", "wine", "issho", "cig", "pk", "cigar", "heat", "ecig", "goods", "otc", "otcT", "sup", "supT", "lens", "tea", "shi", "rice", "food", "cash"];
type Vals = Record<Key, number>;
const ZERO = Object.fromEntries(KEYS.map((k) => [k, 0])) as Vals;
const AGES: { id: AgeBand; zh: string; ja: string; en: string }[] = [
  { id: "adult", zh: "20 歲以上", ja: "20歳以上", en: "20 or older" },
  { id: "u20", zh: "18、19 歲", ja: "18・19歳", en: "18 or 19" },
  { id: "u18", zh: "未滿 18 歲", ja: "18歳未満", en: "Under 18" },
];


const field = "w-full min-w-0 bg-transparent border border-(--border) rounded-sm px-3 py-2 text-base text-(--text) focus:outline-hidden focus:border-(--accent)";
const lbl = "flex min-w-0 flex-col gap-2 text-[11px] text-(--muted) font-mono tracking-wide";
const btn = "min-w-11 min-h-11 border border-(--border) rounded-sm text-(--text) hover:border-(--accent) disabled:opacity-30 disabled:hover:border-(--border)";
const groupCls = "border-t border-(--border) pt-5";
const h3 = "text-sm font-normal text-(--text) tracking-wide";

const num = (v: string | null, max: number) => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.min(n, max) : 0;
};

function Stepper({ label, value, onChange, step = 1, max = 999, unit }: { label: string; value: number; onChange: (n: number) => void; step?: number; max?: number; unit: string }) {
  const set = (n: number) => onChange(Math.min(max, Math.max(0, Math.round(n * 10) / 10)));
  return (
    <div className="flex items-center justify-between gap-3 min-w-0">
      <span className="text-sm font-light text-(--text) min-w-0">{label}</span>
      <div className="flex shrink-0 items-center gap-1" role="group" aria-label={label}>
        <button type="button" className={btn} onClick={() => set(value - step)} disabled={value <= 0} aria-label={`${label} −${step}`}>
          −
        </button>
        <output className="min-w-14 text-center font-mono text-sm tabular-nums" aria-live="polite">
          {value}
          <span className="text-[11px] text-(--muted)"> {unit}</span>
        </output>
        <button type="button" className={btn} onClick={() => set(value + step)} disabled={value >= max} aria-label={`${label} +${step}`}>
          +
        </button>
      </div>
    </div>
  );
}

function NumField({ label, value, onChange, unit, max, hint }: { label: string; value: number; onChange: (n: number) => void; unit: string; max: number; hint?: ReactNode }) {
  return (
    <label className={lbl}>
      {label}
      <span className="flex items-center gap-2">
        <input type="number" inputMode="decimal" min={0} max={max} step="any" value={value || ""} placeholder="0" onChange={(e) => onChange(num(e.target.value, max))} className={field} />
        <span className="shrink-0 text-sm font-light text-(--muted)">{unit}</span>
      </span>
      {hint}
    </label>
  );
}

/** 日圓換台幣的匯率：只有選日圓、而且填了金額才掛上去抓（/api/jpy-rate，伺服器端 10 分鐘快取） */
function RateLoader({ onRate }: { onRate: (r: number | null | "error") => void }) {
  const data = useJson<JpyRate>("/api/jpy-rate", undefined, isJpyRate);
  const report = useEffectEvent(onRate);
  useEffect(() => {
    if (data === null) return;
    if (data === "error") return report("error");
    report(data.trend.at(-1)?.rate ?? data.banks.find((b) => b.spotSell)?.spotSell ?? "error");
  }, [data]);
  return null;
}

export default function CustomsCheck({ locale = "zh-Hant" }: { locale?: Locale }) {
  const ja = locale === "ja";
  const en = locale === "en";
  // 英文版（2026-12-08）：t 的第三個參數是英文；日文頁沒傳英文時不會用到
  const t = (zh: string, jaText: string, enText = "") => (en ? enText : ja ? jaText : zh);
  const p = useSearchParams();
  const [age, setAge] = useState<AgeBand>(() => AGES.find((a) => a.id === p.get("age"))?.id ?? "adult");
  const [jpy, setJpy] = useState(() => (p.get("cur") === "jpy" ? true : p.get("cur") === "twd" ? false : !en));
  const [v, setV] = useState<Vals>(() => Object.fromEntries(KEYS.map((k) => [k, num(p.get(k), 10_000_000)])) as Vals);
  const [rateState, setRateState] = useState<number | null | "error">(null);
  const rate = typeof rateState === "number" ? rateState : null;
  const failed = rateState === "error";

  const sync = (nv: Vals, na = age, nj = jpy) => {
    const q = new URLSearchParams();
    if (na !== "adult") q.set("age", na);
    if (nj !== !en) q.set("cur", nj ? "jpy" : "twd");
    for (const k of KEYS) if (nv[k]) q.set(k, String(nv[k]));
    const s = q.toString();
    history.replaceState(null, "", s ? `?${s}` : location.pathname);
  };
  const upd = (k: Key) => (n: number) => {
    const nv = { ...v, [k]: n };
    setV(nv);
    sync(nv);
  };
  const reset = () => {
    setV(ZERO);
    setAge("adult");
    sync(ZERO, "adult");
  };

  const goodsTwd = jpy ? (rate ? v.goods * rate : 0) : v.goods;
  const input: CustomsInput = {
    ...EMPTY,
    age,
    alcoholMl: bottlesMl({ can: v.can, yongo: v.yongo, wine: v.wine, issho: v.issho }),
    cigs: v.cig * 200 + v.pk * 20,
    cigars: v.cigar,
    heated: v.heat * 200,
    ecig: v.ecig > 0,
    goodsTwd,
    otcMax: v.otc,
    otcTotal: v.otcT,
    suppMax: v.sup,
    suppTotal: v.supT,
    lensMax: v.lens,
    teaKg: v.tea,
    shiitakeKg: v.shi,
    riceKg: v.rice,
    foodKg: v.food,
    cashTwd: v.cash,
  };
  const findings = checkCustoms(input);
  const overall = worstLevel(findings);
  // 用日圓填了金額、匯率還沒到（或抓不到）：其他東西還沒判斷，不能說「走綠線就可以」
  const goodsPending = jpy && v.goods > 0 && rate === null;
  const headline = goodsPending && overall === "ok"
    ? t("其他東西的金額還在換算成台幣（匯率抓不到時請改用新臺幣輸入）。", "その他の品物の金額を台湾ドルに換算中です（為替レートが取得できない場合は台湾ドルで入力してください）。", "The amount for other goods is still being converted to NT$ (if the exchange rate cannot be loaded, enter the amount in NT$ instead).")
    : !findings.length
    ? t("還沒填任何東西。下面加上你買的酒、菸、藥妝，答案會即時出現在這裡。", "まだ何も入力されていません。下でお酒・たばこ・薬などを追加すると、ここに結果が出ます。", "Nothing entered yet. Add the alcohol, tobacco, medicine and other items you are carrying below to see your result here.")
    : {
        ok: t("走綠線（免申報）就可以。", "緑の検査台（申告不要）で大丈夫です。", "You can use the green channel (nothing to declare)."),
        declare: t("要走紅線（應申報）。", "赤の検査台（要申告）を通ってください。", "Use the red channel (goods to declare)."),
        over: t("有東西超過旅客限量，要減量或走紅線問海關。", "旅客の上限を超えている品物があります。減らすか、赤の検査台で確認してください。", "Something is over the traveler limit. Bring less, or use the red channel and ask Customs."),
        banned: t("有不能帶的東西，出發前拿掉。", "持ち込めない品物があります。出発前に外してください。", "Something you are carrying cannot be brought in. Leave it behind."),
      }[overall];

  return (
    <div id="cc-tool" className="space-y-8">
      {jpy && v.goods > 0 && rateState === null && <RateLoader onRate={setRateState} />}
      <div id="customs-result" className="scroll-mt-24 rounded-sm border border-(--border) bg-(--surface) p-4 space-y-3" aria-live="polite" data-testid="customs-result">
        <p className={`text-lg font-light text-pretty ${findings.length && !(goodsPending && overall === "ok") ? MARK[overall].cls : "text-(--muted)"}`}>
          {findings.length > 0 && !(goodsPending && overall === "ok") && <span aria-hidden="true">{MARK[overall].sym} </span>}
          {headline}
        </p>
        {findings.length > 0 && (
          <ul className="divide-y divide-(--border) border-t border-(--border)">
            {findings.map((f) => (
              <li key={f.id} className="flex gap-3 py-2.5">
                <span className={`${en ? "w-24" : ja ? "w-20" : "w-18"} shrink-0 text-[13px] font-mono ${MARK[f.level].cls}`}>
                  {MARK[f.level].sym} {en ? MARK[f.level].en : ja ? MARK[f.level].ja : MARK[f.level].zh}
                </span>
                <span className="text-sm font-light text-(--text) leading-relaxed text-pretty">{en ? f.en : ja ? f.ja : f.zh}</span>
              </li>
            ))}
          </ul>
        )}
        {findings.length > 0 && (
          <button type="button" onClick={reset} className="min-h-11 text-xs text-(--muted) underline underline-offset-4 decoration-(--border) hover:text-(--accent)">
            {t("全部清空", "すべてクリア", "Clear all")}
          </button>
        )}
      </div>

      <label className={`${lbl} max-w-xs`}>
        {t("年齡（菸酒有年齡限制）", "年齢（お酒・たばこは年齢制限あり）", "Age (alcohol and tobacco have age limits)")}
        <select
          value={age}
          onChange={(e) => {
            const a = e.target.value as AgeBand;
            setAge(a);
            sync(v, a);
          }}
          className={field}
        >
          {AGES.map((a) => (
            <option key={a.id} value={a.id}>
              {en ? a.en : ja ? a.ja : a.zh}
            </option>
          ))}
        </select>
      </label>

      <section className={groupCls} aria-labelledby="cc-alcohol">
        <h2 id="cc-alcohol" className={h3}>{t("酒（免稅 1.5 公升）", "お酒（免税 1.5 リットル）", "Alcohol (1.5 L duty-free)")}</h2>
        <div className="mt-3 space-y-2">
          {BOTTLES.map((b) => (
            <Stepper key={b.id} label={en ? b.en : ja ? b.ja : b.zh} value={v[b.id]} onChange={upd(b.id)} max={60} unit={t("瓶", "本", "bottles")} />
          ))}
        </div>
      </section>

      <section className={groupCls} aria-labelledby="cc-tobacco">
        <h2 id="cc-tobacco" className={h3}>{t("菸（免稅捲菸 200 支＝1 條）", "たばこ（免税 紙巻 200 本＝1 カートン）", "Tobacco (200 cigarettes = 1 carton duty-free)")}</h2>
        <div className="mt-3 space-y-2">
          <Stepper label={t("捲菸（條，1 條 200 支）", "紙巻たばこ（カートン＝200本）", "Cigarettes (cartons of 200)")} value={v.cig} onChange={upd("cig")} max={20} unit={t("條", "カートン", "cartons")} />
          <Stepper label={t("捲菸（包，1 包 20 支）", "紙巻たばこ（箱＝20本）", "Cigarettes (packs of 20)")} value={v.pk} onChange={upd("pk")} max={50} unit={t("包", "箱", "packs")} />
          <Stepper label={t("雪茄", "葉巻", "Cigars")} value={v.cigar} onChange={upd("cigar")} max={300} unit={t("支", "本", "pcs")} />
          <Stepper label={t("加熱菸（條，1 條 200 支）", "加熱式たばこ（カートン＝200本）", "Heated tobacco (cartons of 200 sticks)")} value={v.heat} onChange={upd("heat")} max={20} unit={t("條", "カートン", "cartons")} />
          <label className="flex min-h-11 items-center gap-3 text-sm font-light text-(--text)">
            <input type="checkbox" checked={v.ecig > 0} onChange={(e) => upd("ecig")(e.target.checked ? 1 : 0)} className="size-5 accent-(--accent)" />
            {t("有電子煙", "電子たばこを持っている", "I am carrying an e-cigarette")}
          </label>
        </div>
      </section>

      <section className={groupCls} aria-labelledby="cc-goods">
        <h2 id="cc-goods" className={h3}>{t("其他東西（衣服、電器、化妝品…）合計", "その他の品物（服・家電・化粧品など）の合計", "Other goods (clothes, electronics, cosmetics...) in total")}</h2>
        <div className="mt-3 grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
          <NumField
            label={t(jpy ? "買的價格合計（日圓）" : "買的價格合計（新臺幣）", jpy ? "購入金額の合計（円）" : "購入金額の合計（台湾ドル）", jpy ? "Total price paid (yen)" : "Total price paid (NT$)")}
            value={v.goods}
            onChange={upd("goods")}
            unit={jpy ? t("日圓", "円", "JPY") : t("元", "元", "NT$")}
            max={100_000_000}
            hint={
              jpy && v.goods > 0 ? (
                <span className="font-sans text-xs font-light">
                  {rate
                    ? t(`約新臺幣 ${Math.round(v.goods * rate).toLocaleString("en-US")} 元（市場匯率 ${rate}，海關實際用的匯率可能略有不同）`, `約 ${Math.round(v.goods * rate).toLocaleString("en-US")} 台湾ドル（市場レート ${rate}。税関のレートとは少し違うことがあります）`, `About NT$${Math.round(v.goods * rate).toLocaleString("en-US")} (market rate ${rate}; the rate Customs uses may differ slightly)`)
                    : failed
                      ? t("匯率暫時抓不到，請改用新臺幣輸入。", "為替レートを取得できませんでした。台湾ドルで入力してください。", "The exchange rate could not be loaded. Please enter the amount in NT$.")
                      : t("讀取匯率中…", "為替レートを読み込み中…", "Loading the exchange rate...")}
                </span>
              ) : undefined
            }
          />
          <div className="flex gap-1" role="group" aria-label={t("幣別", "通貨", "Currency")}>
            {[
              { on: true, label: t("日圓", "円", "Yen (JPY)") },
              { on: false, label: t("新臺幣", "台湾ドル", "NT$") },
            ].map((c) => (
              <button
                key={c.label}
                type="button"
                aria-pressed={jpy === c.on}
                onClick={() => {
                  setJpy(c.on);
                  sync(v, age, c.on);
                }}
                className={`min-h-11 px-3 rounded-sm border text-sm ${jpy === c.on ? "border-(--accent) text-(--accent)" : "border-(--border) text-(--muted)"}`}
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>
        <p className="mt-2 text-xs text-(--muted) font-light leading-relaxed text-pretty">
          {t("菸酒、藥品、食品這類有自己限量的不要算進來；用過的舊東西單件 1 萬元以下也不用算。", "お酒・たばこ・薬・食品など個別に上限があるものは含めません。使用済みの品物は1点1万台湾ドル以下なら合計に含めません。", "Leave out alcohol, tobacco, medicine and food, which have their own limits. Used items worth NT$10,000 or less each do not count either.")}
        </p>
      </section>

      <section className={groupCls} aria-labelledby="cc-drugs">
        <h2 id="cc-drugs" className={h3}>{t("藥妝：成藥、保健食品、隱形眼鏡", "薬・サプリ・コンタクト", "Drugstore items: medicine, supplements, contact lenses")}</h2>
        <div className="mt-3 space-y-2">
          <Stepper label={t("成藥：最多的那一種", "市販薬：いちばん多い1種類", "Non-prescription medicine: largest single kind")} value={v.otc} onChange={upd("otc")} max={99} unit={t("盒", "個", "boxes")} />
          <Stepper label={t("成藥：全部合計", "市販薬：合計", "Non-prescription medicine: total")} value={v.otcT} onChange={upd("otcT")} max={199} unit={t("盒", "個", "boxes")} />
          <Stepper label={t("保健食品（錠狀、膠囊）：最多的一種", "サプリ（錠剤・カプセル）：いちばん多い1種類", "Supplements (tablets, capsules): largest single kind")} value={v.sup} onChange={upd("sup")} max={99} unit={t("瓶", "個", "bottles")} />
          <Stepper label={t("保健食品：全部合計", "サプリ：合計", "Supplements: total")} value={v.supT} onChange={upd("supT")} max={199} unit={t("瓶", "個", "bottles")} />
          <Stepper label={t("日拋隱形眼鏡（同一度數）", "1日使い捨てコンタクト（同じ度数）", "Daily contact lenses (same power)")} value={v.lens} onChange={upd("lens")} step={30} max={600} unit={t("片", "枚", "lenses")} />
        </div>
      </section>

      <section className={groupCls} aria-labelledby="cc-food">
        <h2 id="cc-food" className={h3}>{t("食品與農產品", "食品・農産品", "Food and agricultural products")}</h2>
        <div className="mt-3 space-y-2">
          <Stepper label={t("茶葉", "お茶の葉", "Tea")} value={v.tea} onChange={upd("tea")} step={0.5} max={20} unit="kg" />
          <Stepper label={t("乾香菇", "干し椎茸", "Dried shiitake")} value={v.shi} onChange={upd("shi")} step={0.5} max={20} unit="kg" />
          <Stepper label={t("白米", "お米", "Milled rice")} value={v.rice} onChange={upd("rice")} step={0.5} max={20} unit="kg" />
          <Stepper label={t("所有食品總重（零食也算）", "食品の総重量（お菓子も含む）", "Total food weight (including snacks)")} value={v.food} onChange={upd("food")} step={0.5} max={50} unit="kg" />
        </div>
      </section>

      <section className={groupCls} aria-labelledby="cc-cash">
        <h2 id="cc-cash" className={h3}>{t("現金", "現金", "Cash")}</h2>
        <div className="mt-3 max-w-xs">
          <NumField label={t("新臺幣現金", "台湾ドル現金", "NT$ cash")} value={v.cash} onChange={upd("cash")} unit={t("元", "元", "NT$")} max={100_000_000} />
        </div>
        <p className="mt-2 text-xs text-(--muted) font-light leading-relaxed text-pretty">
          {t("日圓等外幣超過等值 1 萬美元、人民幣超過 2 萬元也要申報。", "円などの外貨は1万米ドル相当を超えたら、人民元は2万元を超えたら申告が必要です。", "Foreign currency such as yen worth more than US$10,000, or more than RMB 20,000, must also be declared.")}
        </p>
      </section>
      {/* 手機上結論在最上面、要加的品項在下面一整頁：加了酒、菸看不到結論在變，底部浮一行（還沒填東西時不浮） */}
      <AnswerBar
        name="cc"
        targetId="customs-result"
        watchId="cc-tool"
        armed={findings.length > 0}
        tone="text"
        label={t("你的行李", "あなたの荷物", "Your luggage")}
        value={`${goodsPending && overall === "ok" ? "" : `${MARK[overall].sym} `}${headline}`}
        valueClass={goodsPending && overall === "ok" ? "text-(--muted)" : MARK[overall].cls}
        spoken={headline}
        go={t("看結果", "結果を見る", "See result")}
      />
    </div>
  );
}
