"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { DEFAULTS, DEFAULT_INPUT, SALARY_CAP, calcLiving, type LivingInput, type Stage, type Status } from "@/features/japan-living-cost/lib/calc";
import AnswerBar from "@/shared/tool-kit/AnswerBar";
import { CHECKED, MIN_WAGE, PENSION_MONTHLY, STUDENT_WEEKLY_CAP, type City } from "@/features/japan-living-cost/lib/rates";

// 日本留學・打工度假每月預算（2026-12-12）。全部在瀏覽器算，有改過的欄位寫進網址（可分享）；不存、不送出使用者輸入。
// 圖說：一條月預算堆疊長條（顏色是強調色的深淺）＋ 三張制度費用卡（國保、年金、住民稅）＋ 每週工時尺。
type NumKey = "rent" | "food" | "transit" | "utility" | "other" | "wage" | "hours" | "prevSalary";
const Q: Record<NumKey | "status" | "city" | "stage" | "defer", string> = {
  rent: "r", food: "f", transit: "t", utility: "u", other: "o", wage: "w", hours: "h", prevSalary: "ps", status: "s", city: "c", stage: "g", defer: "df",
};
const MAX: Record<NumKey, number> = { rent: 999_999, food: 999_999, transit: 999_999, utility: 999_999, other: 999_999, wage: 99_999, hours: 99, prevSalary: SALARY_CAP };
/** 表單狀態：數字欄位存字串（打到一半不被改掉）；prevSalary 空白＝推算 */
type Form = Record<NumKey, string> & { status: Status; city: City; stage: Stage; defer: boolean };

const NUM_KEYS = Object.keys(MAX) as NumKey[];

function defaultsFor(city: City, status: Status, stage: Stage): Form {
  const d = DEFAULTS[city];
  return { rent: String(d.rent), food: String(d.food), transit: String(d.transit), utility: String(d.utility), other: String(d.other), wage: String(d.wage), hours: String(DEFAULT_INPUT.hours), prevSalary: "", status, city, stage, defer: true };
}
const clean = (s: string) => s.replace(/[^\d]/g, "").slice(0, 9);
const num = (s: string, max: number) => {
  const v = parseInt(s, 10);
  return Number.isFinite(v) && v >= 0 ? Math.min(v, max) : 0;
};

function fromParams(p: URLSearchParams): Form {
  const city: City = p.get(Q.city) === "tokyo" ? "tokyo" : "fukuoka";
  const f = defaultsFor(city, p.get(Q.status) === "wh" ? "wh" : "student", p.get(Q.stage) === "later" ? "later" : "first");
  for (const k of NUM_KEYS) {
    const v = p.get(Q[k]);
    if (v !== null) f[k] = clean(v);
  }
  if (p.get(Q.defer) === "0") f.defer = false;
  return f;
}
function toQuery(f: Form): string {
  const base = defaultsFor(f.city, "student", "first");
  const q = new URLSearchParams();
  if (f.status !== "student") q.set(Q.status, f.status);
  if (f.city !== "fukuoka") q.set(Q.city, f.city);
  if (f.stage !== "first") q.set(Q.stage, f.stage);
  if (!f.defer) q.set(Q.defer, "0");
  for (const k of NUM_KEYS) if (f[k] !== base[k]) q.set(Q[k], f[k]);
  const s = q.toString();
  return s ? `?${s}` : location.pathname;
}
function toInput(f: Form): LivingInput {
  const n = (k: NumKey) => num(f[k], MAX[k]);
  return { status: f.status, city: f.city, stage: f.stage, rent: n("rent"), food: n("food"), transit: n("transit"), utility: n("utility"), other: n("other"), defer: f.defer, wage: n("wage"), hours: n("hours"), prevSalary: f.prevSalary.trim() === "" ? null : n("prevSalary") };
}

const field = "w-full min-h-12 bg-transparent border border-(--border) rounded-sm px-3 py-2 text-base text-(--text) font-mono focus:outline-hidden focus:border-(--accent)";
const lbl = "flex flex-col gap-2 text-[13px] text-(--muted) font-mono leading-snug";
const yen = (n: number) => `¥${Math.round(n).toLocaleString("en-US")}`;
const yen100 = (n: number) => `約 ¥${(Math.round(n / 100) * 100).toLocaleString("en-US")}`;
const shade = (i: number, n: number) => `color-mix(in oklab, var(--accent) ${Math.round(100 - (70 * i) / Math.max(n - 1, 1))}%, var(--bg))`;

const LABEL: Record<NumKey, string> = { rent: "房租（含管理費・共益費）", food: "伙食", transit: "交通", utility: "水電瓦斯、網路、手機", other: "其他（日用品、娛樂、教材）", wage: "時薪（日圓）", hours: "每週工作時數", prevSalary: "前一年在日本的年收入（日圓）" };

function Seg<T extends string>({ legend, value, options, onChange, name }: { legend: string; value: T; options: { v: T; label: string }[]; onChange: (v: T) => void; name: string }) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-[13px] text-(--muted) font-mono">{legend}</legend>
      <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label={legend}>
        {options.map((o) => (
          <label key={o.v} className={`flex min-h-11 cursor-pointer items-center justify-center rounded-sm border px-3 text-sm transition-colors has-focus-visible:outline-2 has-focus-visible:outline-(--accent) ${value === o.v ? "border-(--accent) bg-(--accent-light) text-(--accent)" : "border-(--border) text-(--muted) hover:text-(--text)"}`}>
            <input type="radio" name={name} value={o.v} checked={value === o.v} onChange={() => onChange(o.v)} className="sr-only" />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export default function LivingCost() {
  const params = useSearchParams();
  const [f, setF] = useState<Form>(() => fromParams(params));
  const [pick, setPick] = useState<string | null>(null);
  const update = (next: Form) => {
    setF(next);
    history.replaceState(null, "", toQuery(next));
  };
  // 換城市時，沒被使用者改過的欄位跟著換成該城市的起點（改過的保留）
  const setCity = (city: City) => {
    const from = defaultsFor(f.city, f.status, f.stage);
    const to = defaultsFor(city, f.status, f.stage);
    const next = { ...f, city };
    for (const k of ["rent", "food", "transit", "utility", "other", "wage"] as const) if (f[k] === from[k]) next[k] = to[k];
    update(next);
  };

  const input = toInput(f);
  const r = calcLiving(input);
  const later = f.stage === "later";
  const student = f.status === "student";
  const city = f.city === "fukuoka" ? "福岡市" : "東京 23 區";

  const items = [
    { id: "rent", label: "房租", amount: input.rent },
    { id: "food", label: "伙食", amount: input.food },
    { id: "transit", label: "交通", amount: input.transit },
    { id: "utility", label: "水電網路手機", amount: input.utility },
    { id: "other", label: "其他", amount: input.other },
    { id: "nhi", label: "國保", amount: r.nhiMonthly },
    { id: "pension", label: "年金", amount: r.pensionMonthly },
    { id: "tax", label: "住民稅", amount: r.taxMonthly },
  ].filter((x) => x.amount > 0);
  const total = items.reduce((s, x) => s + x.amount, 0);
  const diff = r.net;
  const roundK = (n: number) => `約 ¥${(Math.round(n / 1000) * 1000).toLocaleString("en-US")}`;

  const numField = (k: NumKey, hint?: string, placeholder?: string) => (
    <label key={k} className={lbl}>
      <span className="min-h-[2.6em]">{LABEL[k]}</span>
      <input inputMode="numeric" name={k} value={f[k]} placeholder={placeholder} onChange={(e) => update({ ...f, [k]: clean(e.target.value) })} className={field} aria-describedby={hint ? `lc-${k}-hint` : undefined} />
      {hint && (
        <span id={`lc-${k}-hint`} className="text-xs font-sans font-light text-(--muted)">
          {hint}
        </span>
      )}
    </label>
  );

  const weeklyPct = Math.min(100, (input.hours / 40) * 100);

  return (
    <div className="space-y-12">
      <p id="lc-headline" data-testid="lc-headline" aria-live="polite" className="scroll-mt-24 font-serif text-xl leading-relaxed text-(--text) sm:text-2xl">
        每個月要準備{roundK(r.total)}，其中國保、年金、住民稅合計 {yen100(r.nhiMonthly + r.pensionMonthly + r.taxMonthly)}
        {input.hours > 0 && input.wage > 0 ? (diff >= 0 ? `；打工收入 ${roundK(r.income)}，夠付、還剩 ${roundK(diff)}。` : `；打工收入 ${roundK(r.income)}，還差 ${roundK(-diff)}。`) : "。"}
      </p>
      <p className="-mt-8 text-xs font-light leading-relaxed text-(--muted)" data-testid="lc-headline-note">
        目前是預設值的結果（房租等五格是起點、不是統計；國保、年金、住民稅照官方公布的率，查證日 {CHECKED}）。往下改條件，這句會跟著變。
      </p>

      <section aria-labelledby="lc-input" className="space-y-6">
        <h2 id="lc-input" className="sr-only">
          你的條件
        </h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <Seg name="status" legend="身分" value={f.status} onChange={(v) => update({ ...f, status: v })} options={[{ v: "student", label: "留學生" }, { v: "wh", label: "打工度假" }]} />
          <Seg name="city" legend="城市" value={f.city} onChange={setCity} options={[{ v: "fukuoka", label: "福岡市" }, { v: "tokyo", label: "東京 23 區" }]} />
          <Seg name="stage" legend="時期" value={f.stage} onChange={(v) => update({ ...f, stage: v })} options={[{ v: "first", label: "剛到的第 1 年" }, { v: "later", label: "第 2 年起" }]} />
        </div>
        <p className="text-xs font-light leading-relaxed text-(--muted)">
          下面五格是你自己的估法，工具預設只是起點、不是統計（查不到官方的「留學生平均房租」）。國保、年金、住民稅才是照官方公布的率算的。
        </p>
        <div id="lc-fields" className="grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-3">
          {numField("rent")}
          {numField("food")}
          {numField("transit")}
          {numField("utility")}
          {numField("other")}
        </div>
        <div className="grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-3">
          {numField("wage", `令和8年度最低工資：${f.city === "fukuoka" ? "福岡 1,114" : "東京 1,280"} 日圓`)}
          {numField("hours", student ? `留學生資格外活動：每週 ${STUDENT_WEEKLY_CAP} 小時以內` : "日本方案內沒寫每週上限")}
          {later && numField("prevSalary", `留白＝用時薪 × 工時 × 52 週推算（上限 ${SALARY_CAP.toLocaleString("en-US")}）`, "推算")}
        </div>
        {student && (
          <label className="flex min-h-11 items-center gap-3 text-sm text-(--text)">
            <input type="checkbox" name="defer" checked={f.defer} onChange={(e) => update({ ...f, defer: e.target.checked })} className="size-5 accent-(--accent)" />
            申請學生納付特例（年金先不繳，之後可追繳）
          </label>
        )}
        <button type="button" data-testid="lc-reset" onClick={() => update(defaultsFor("fukuoka", "student", "first"))} className="min-h-11 px-4 text-sm border border-(--border) rounded-sm text-(--muted) hover:text-(--accent) hover:border-(--accent) transition-colors">
          改回預設值
        </button>
      </section>

      <section aria-labelledby="lc-bar" className="space-y-4">
        <h2 id="lc-bar" className="text-xs font-mono tracking-[0.2em] uppercase text-(--muted)">
          每月花在哪
        </h2>
        <div data-testid="lc-bar" role="img" aria-label={`每月預算：${items.map((x) => `${x.label} ${Math.round((x.amount / total) * 100)}%`).join("、")}`} className="flex h-6 w-full overflow-hidden rounded-sm border border-(--border)">
          {items.map((x, i) => (
            <div key={x.id} data-seg={x.id} className="h-full transition-opacity duration-300 ease-(--ease-ma)" style={{ width: `${(x.amount / total) * 100}%`, background: shade(i, items.length), opacity: pick && pick !== x.id ? 0.25 : 1 }} />
          ))}
        </div>
        <ul className="divide-y divide-(--border) border-y border-(--border)" data-testid="lc-list">
          {items.map((x, i) => (
            <li key={x.id}>
              <button type="button" aria-pressed={pick === x.id} onClick={() => setPick(pick === x.id ? null : x.id)} onMouseEnter={() => setPick(x.id)} onMouseLeave={() => setPick(null)} className={`grid min-h-11 w-full grid-cols-[auto_1fr_auto] items-center gap-x-3 py-2 text-left transition-colors ${pick === x.id ? "bg-(--accent-light)" : ""}`}>
                <span aria-hidden className="inline-block size-2.5 rounded-xs" style={{ background: shade(i, items.length) }} />
                <span className="text-sm text-(--text)">{x.label}</span>
                <span className="text-right font-mono text-sm text-(--text)">
                  {x.id === "nhi" || x.id === "tax" ? yen100(x.amount) : yen(x.amount)}
                  <span className="ml-2 text-xs text-(--muted)">{Math.round((x.amount / total) * 100)}%</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
        <p className="text-xs font-light text-(--muted)">百分比各自四捨五入，加起來可能是 99% 或 101%。</p>
      </section>

      <section aria-labelledby="lc-rules" className="space-y-4">
        <h2 id="lc-rules" className="text-xs font-mono tracking-[0.2em] uppercase text-(--muted)">
          三筆制度費用怎麼來的
        </h2>
        <ul className="grid gap-px overflow-hidden rounded-sm border border-(--border) bg-(--border) sm:grid-cols-3">
          <li data-testid="lc-nhi" className="space-y-1 bg-(--bg) p-4">
            <p className="text-xs font-mono text-(--muted)">國民健康保險（{city}）</p>
            <p className="font-mono text-xl text-(--text)">{yen100(r.nhiMonthly)}／月</p>
            <p className="text-xs font-light leading-relaxed text-(--muted)">
              {later ? `前年所得約 ${yen100(r.prevIncome)}，` : "前年在日本沒有所得，"}
              {r.nhiCut > 0 ? `均等割${f.city === "fukuoka" ? "・平等割" : ""}減 ${Math.round(r.nhiCut * 10)} 成，` : "沒有減額，"}
              再加所得割。在留期間超過 3 個月、住民票在日本就要加入。
            </p>
          </li>
          <li data-testid="lc-pension" className="space-y-1 bg-(--bg) p-4">
            <p className="text-xs font-mono text-(--muted)">國民年金</p>
            <p className="font-mono text-xl text-(--text)">{r.deferOn ? "¥0（特例）" : `${yen(PENSION_MONTHLY)}／月`}</p>
            <p className="text-xs font-light leading-relaxed text-(--muted)">
              {r.deferOn
                ? `學生納付特例：先不繳，保險料 ${yen(PENSION_MONTHLY)} 可在 10 年內追繳；不追繳就不增加年金額，也不算脫退一時金的月數。`
                : student && !r.deferOk
                  ? "前年所得超過學生納付特例的基準（128 萬），要照額繳。"
                  : `令和8年度 ${yen(PENSION_MONTHLY)}，20 歲以上就要加入。回國時繳滿 6 個月可請領脫退一時金。`}
            </p>
          </li>
          <li data-testid="lc-tax" className="space-y-1 bg-(--bg) p-4">
            <p className="text-xs font-mono text-(--muted)">住民稅</p>
            <p className="font-mono text-xl text-(--text)">{later ? `${yen100(r.taxMonthly)}／月` : "¥0"}</p>
            <p className="text-xs font-light leading-relaxed text-(--muted)">
              {later
                ? r.prevIncome <= 450_000
                  ? "前年合計所得 45 萬以下（給與收入約 110 萬以下）是非課稅。"
                  : "前年所得超過 45 萬就要繳：均等割加 10% 所得割（概算，沒扣社保控除，實際會少一點）。"
                : "按 1 月 1 日住在哪裡、前一年的所得課稅，剛到的第 1 年通常還沒有通知。"}
            </p>
          </li>
        </ul>
      </section>

      <section aria-labelledby="lc-hours" className="space-y-3">
        <h2 id="lc-hours" className="text-xs font-mono tracking-[0.2em] uppercase text-(--muted)">
          每週工時
        </h2>
        <div role="img" aria-label={`每週 ${input.hours} 小時${student ? `，留學生上限 ${STUDENT_WEEKLY_CAP} 小時` : ""}`} className="relative h-6 w-full rounded-sm border border-(--border)" data-testid="lc-hours-bar">
          <div className="h-full" style={{ width: `${weeklyPct}%`, background: r.overCap ? "var(--warn)" : "color-mix(in oklab, var(--accent) 70%, var(--bg))" }} />
          {student && <div aria-hidden className="absolute inset-y-0 w-px bg-(--text)" style={{ left: `${(STUDENT_WEEKLY_CAP / 40) * 100}%` }} />}
        </div>
        <div aria-hidden className="relative h-4 font-mono text-[11px] text-(--muted)">
          <span className="absolute left-0">0</span>
          {student && (
            <span className="absolute -translate-x-1/2" style={{ left: `${(STUDENT_WEEKLY_CAP / 40) * 100}%` }}>
              28
            </span>
          )}
          <span className="absolute right-0">40 小時</span>
        </div>
        <p data-testid="lc-hours-note" className={`text-sm font-light leading-relaxed ${r.overCap ? "text-(--warn)" : "text-(--text)"}`}>
          {r.overCap
            ? `留學生資格外活動許可是每週 ${STUDENT_WEEKLY_CAP} 小時以內，超過會影響在留資格（出入國在留管理廳）。`
            : student
              ? `留學生每週 ${STUDENT_WEEKLY_CAP} 小時以內（學校長期休業期間每天 8 小時以內），風俗營業店不行。`
              : "打工度假是「休假為主、打工補貼」：不是以工作為目的的簽證，風俗營業店不行；交流協會的案內沒有寫每週時數上限。"}
          {r.belowMinWage ? ` 你填的時薪低於${f.city === "fukuoka" ? "福岡縣" : "東京都"}最低工資 ${yen(MIN_WAGE[f.city])}。` : ""}
        </p>
      </section>
      {/* 結論在輸入上方（稽核模式 2：第一屏就有答案）；往下改房租、時薪、結論出了畫面時，底部浮月預算（模式 1） */}
      <AnswerBar
        name="lc"
        targetId="lc-headline"
        watchId="lc-fields"
        label={`每個月要準備${input.hours > 0 && input.wage > 0 ? (diff >= 0 ? ` · 打工後還剩${roundK(diff)}` : ` · 打工後還差${roundK(-diff)}`) : ""}`}
        value={roundK(r.total)}
        spoken={`每個月要準備${roundK(r.total)}${input.hours > 0 && input.wage > 0 ? (diff >= 0 ? `，打工後還剩${roundK(diff)}` : `，打工後還差${roundK(-diff)}`) : ""}`}
        go="看明細"
      />
    </div>
  );
}
