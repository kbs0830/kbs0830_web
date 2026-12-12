"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import type { Locale } from "@/shared/i18n/config";
import { SYSTEMS, erasOfYear, minguoOfYear, toWestern, zodiacOfYear, type EraSystem } from "@/features/area/lib/era";

// 元號・民國・西元換算。全部在瀏覽器算；網址 ?sys=reiwa&n=8 可以分享
const thisYear = () => new Date().getFullYear();

export default function EraConverter({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  const params = useSearchParams();
  const [sys, setSys] = useState<EraSystem>(() => SYSTEMS.find((s) => s.id === params.get("sys"))?.id ?? "western");
  const [n, setN] = useState(() => params.get("n")?.replace(/\D/g, "").slice(0, 4) || String(thisYear()));

  const sync = (s: EraSystem, v: string) => {
    setSys(s);
    setN(v);
    history.replaceState(null, "", `?sys=${s}&n=${v}${location.hash}`);
  };

  const year = n ? toWestern(sys, Number(n)) : null;
  const eras = year ? erasOfYear(year) : [];
  const z = year ? zodiacOfYear(year) : null;
  const age = year ? thisYear() - year : null;

  const seg = (on: boolean) => `px-3 py-1.5 text-xs border transition-colors ${on ? "border-(--accent) text-(--accent)" : "border-(--border) text-(--muted) hover:text-(--accent)"}`;

  return (
    <div className="space-y-5 sm:space-y-8 min-h-[320px]">
      <fieldset className="flex flex-col gap-2">
        <legend className="text-[11px] text-(--muted) font-mono tracking-wide mb-2">{en ? "The year I have is in" : "我手上的年份是"}</legend>
        <div className="flex flex-wrap gap-2">
          {SYSTEMS.map((s) => (
            <button key={s.id} type="button" aria-pressed={sys === s.id} className={`${seg(sys === s.id)} rounded-sm`} onClick={() => sync(s.id, n)}>
              {en ? s.labelEn : s.label}
            </button>
          ))}
        </div>
      </fieldset>

      <label className="flex flex-col gap-2 text-[11px] text-(--muted) font-mono tracking-wide">
        {en ? "Year (number)" : "年（數字）"}
        <input
          inputMode="numeric"
          value={n}
          onChange={(e) => sync(sys, e.target.value.replace(/\D/g, "").slice(0, 4))}
          className="w-32 bg-transparent border border-(--field-border) rounded-sm px-3 py-2 text-lg text-(--text) font-mono focus:outline-hidden focus:border-(--accent)"
        />
      </label>

      {year ? (
        <dl className="grid grid-cols-2 sm:grid-cols-4 gap-px bg-(--border) border border-(--border) rounded-sm overflow-hidden">
          {[
            en ? [String(year), "Gregorian"] : [`${year} 年`, "西元"],
            en
              ? [year >= 1912 ? `Minguo ${minguoOfYear(year)}` : `${1912 - year} years before Minguo`, "Minguo (ROC)"]
              : [year >= 1912 ? `民國 ${minguoOfYear(year)} 年` : `民前 ${1912 - year} 年`, "民國"],
            en
              ? [eras.map((e) => `${e.nameEn} ${e.year === 1 ? "1 (gannen)" : e.year}`).join(" / ") || "—", "Japanese era"]
              : [eras.map((e) => `${e.name}${e.year === 1 ? "元" : e.year}年`).join(" ／ "), "日本元號"],
            en ? [`${z!.animalEn} (${z!.ganzhiEn})`, "Zodiac (stem-branch)"] : [`${z!.ganzhi}年・${z!.animal}`, "干支・生肖"],
          ].map(([v, l]) => (
            <div key={l} className="bg-(--bg) px-4 py-4 flex flex-col-reverse">
              <dt className="text-[11px] text-(--muted) font-mono tracking-wide">{l}</dt>
              <dd className="text-lg font-light text-(--text) mb-1">{v}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="text-sm font-light text-(--muted)">{en ? "Can't convert that year: eras have a maximum (Showa ends at year 64, for example), Gregorian is limited to 1868–2100, and Minguo starts at year 1." : "這個年份算不出來：元號有年數上限（例如昭和只到 64 年）、西元限 1868～2100、民國從 1 年起。"}</p>
      )}

      <section aria-labelledby="era-table" className="space-y-3">
        <h2 id="era-table" className="text-[11px] text-(--muted) font-mono tracking-wide">
          {en ? "Recent years (click one to fill it in)" : "近年對照（點一格帶入）"}
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-px bg-(--border) border border-(--border) rounded-sm overflow-hidden">
          {Array.from({ length: 12 }, (_, i) => thisYear() - 8 + i).map((y) => {
            const on = sys === "western" && Number(n) === y;
            const e = erasOfYear(y)[0];
            return (
              <button
                key={y}
                type="button"
                aria-pressed={on}
                onClick={() => sync("western", String(y))}
                className={`bg-(--bg) px-3 py-2.5 text-left text-xs font-mono transition-colors hover:text-(--accent) ${on ? "text-(--accent)" : "text-(--muted)"}`}
              >
                <span className={on ? "" : "text-(--text)"}>{y}</span>{en ? "  " : "　"}{en ? e.nameEn : e.name}
                {e.year}{en ? "  " : "　"}{en ? `ROC ${minguoOfYear(y)}` : `民${minguoOfYear(y)}`}
              </button>
            );
          })}
        </div>
      </section>

      {year && age !== null && (
        <p className="text-sm font-light text-(--text)">
          {en
            ? age > 0
              ? `${age} years before this year (someone born in ${year} is about ${age} years old now).`
              : age === 0
                ? "That's this year."
                : `${-age} years from now.`
            : age > 0
              ? `距離今年 ${age} 年（今年出生的話，${age} 年前出生的人現在約 ${age} 歲）。`
              : age === 0
                ? "就是今年。"
                : `是 ${-age} 年後。`}
          {eras.length > 1 && (en ? " The era changed partway through this year, so it has two names." : "這一年中途換了元號，所以有兩種寫法。")}
        </p>
      )}
    </div>
  );
}
