"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { replaceQuery } from "@/shared/client/tab-params";
import Link from "next/link";
import { SQUAWKS, parseSquawk, type SquawkKind } from "@/features/metar/lib/squawk";
import type { Locale } from "@/shared/i18n/config";

// ADS-B／二次雷達轉頻碼（squawk）解讀。全部在瀏覽器查（features/metar/lib/squawk.ts）；網址 ?c=7700 可以分享
const KIND_LABEL: Record<SquawkKind, string> = { emergency: "緊急", vfr: "目視飛行", other: "其他" };
const KIND_LABEL_EN: Record<SquawkKind, string> = { emergency: "Emergency", vfr: "Visual flight", other: "Other" };
const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";

export default function SquawkDecoder({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  const params = useSearchParams();
  const [code, setCode] = useState(() => (params.get("c") ?? "7700").replace(/\D/g, "").slice(0, 4));
  const r = parseSquawk(code, locale);

  const set = (v: string) => {
    const c = v.replace(/\D/g, "").slice(0, 4);
    setCode(c);
    replaceQuery(`?c=${c}`);
  };

  return (
    <div className="space-y-10 min-h-[420px]">
      <div className="space-y-3">
        <label htmlFor="sq-in" className="text-[11px] text-(--muted) font-mono tracking-wide">
          {en ? "Squawk code (4 digits, each 0–7)" : "轉頻碼（4 位數，每一位 0～7）"}
        </label>
        <div className="flex flex-wrap items-center gap-4">
          <input
            id="sq-in"
            inputMode="numeric"
            value={code}
            onChange={(e) => set(e.target.value)}
            autoComplete="off"
            aria-describedby="sq-out"
            className="w-44 bg-transparent border border-(--field-border) rounded-sm px-4 py-2.5 text-3xl tracking-[0.3em] text-(--text) font-mono focus:outline-hidden focus:border-(--accent)"
          />
          <div className="flex flex-wrap gap-2" role="group" aria-label={en ? "Common codes" : "常見代碼"}>
            {SQUAWKS.map((s) => (
              <button
                key={s.code}
                type="button"
                aria-pressed={code === s.code}
                onClick={() => set(s.code)}
                className={`px-3 py-1.5 text-xs font-mono border rounded-sm transition-colors ${code === s.code ? "border-(--accent) text-(--accent)" : "border-(--border) text-(--muted) hover:text-(--accent)"}`}
              >
                {s.code}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div id="sq-out" aria-live="polite" className="min-h-28">
        {!r.ok ? (
          <p className="text-sm font-light text-(--warn)">{r.error}</p>
        ) : r.info ? (
          <div className="space-y-3">
            <p className="flex flex-wrap items-baseline gap-3">
              <span className={`text-2xl font-light ${r.info.kind === "emergency" ? "text-(--warn)" : "text-(--accent)"}`}>{en ? r.info.nameEn : r.info.name}</span>
              <span className="text-[11px] font-mono text-(--muted) border border-(--border) rounded-sm px-1.5 leading-5">{(en ? KIND_LABEL_EN : KIND_LABEL)[r.info.kind]}</span>
            </p>
            <p className="text-sm font-light text-(--text) leading-relaxed">{en ? r.info.detailEn : r.info.detail}</p>
            <p className="text-xs font-light text-(--muted)">{en ? `Applies to: ${r.info.regionEn}` : `適用：${r.info.region}`}</p>
          </div>
        ) : (
          <div className="space-y-2">
            <p className="text-lg font-light text-(--text)">{en ? `${r.code}: not a well-known special code` : `${r.code}：不是常見的特殊代碼`}</p>
            <p className="text-sm font-light text-(--muted) leading-relaxed">
              {en
                ? "Most aircraft are given their squawk code by a controller for that flight only, so it means nothing by itself. Military and nationally defined codes are assigned by each country; this page only lists the few I could source and that agree across sources."
                : "大部分飛機的轉頻碼是管制員臨時指派的，每一趟都不一樣，本身沒有意義。軍用、各國自訂的代碼各國自己分配，這裡只收錄有查到出處、各來源一致的幾個。"}
            </p>
          </div>
        )}
      </div>

      <section aria-labelledby="sq-list" className="space-y-3">
        <h2 id="sq-list" className="text-[11px] text-(--muted) font-mono tracking-wide">
          {en ? "Codes listed" : "收錄的代碼"}
        </h2>
        <ul className="divide-y divide-(--border) border-y border-(--border)">
          {SQUAWKS.map((s) => (
            <li key={s.code} className="flex flex-wrap items-baseline gap-x-4 gap-y-1 py-3">
              <span className={`w-14 text-lg font-mono ${s.kind === "emergency" ? "text-(--warn)" : "text-(--text)"}`}>{s.code}</span>
              <span className="text-sm font-light text-(--text)">{en ? s.nameEn : s.name}</span>
              <span className="text-xs font-light text-(--muted)">{en ? s.regionEn : s.region}</span>
            </li>
          ))}
        </ul>
        <p className="text-xs font-light text-(--muted) leading-relaxed">
          {en ? (
            <>
              To see which aircraft my receiver has actually picked up, go to the{" "}
              <Link href="/radar" className={link}>
                live radar
              </Link>{" "}
              or the{" "}
              <Link href="/radar/zukan" className={link}>
                aircraft encyclopedia
              </Link>{" "}
              (both pages are in Chinese).
            </>
          ) : (
            <>
              想看真的收到過哪些飛機，到{" "}
              <Link href="/radar" className={link}>
                自家雷達
              </Link>{" "}
              或{" "}
              <Link href="/radar/zukan" className={link}>
                機體図鑑
              </Link>
              。
            </>
          )}
        </p>
      </section>
    </div>
  );
}
