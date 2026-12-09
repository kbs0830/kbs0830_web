"use client";

import { useState, useSyncExternalStore } from "react";
import { useSearchParams } from "next/navigation";
import { replaceQuery } from "@/shared/client/tab-params";
import type { Locale } from "@/shared/i18n/config";
import { base64Decode, base64Encode, decodeJwt, urlDecode, urlEncode } from "@/features/timestamp/lib/encode";
import { formatIn } from "@/features/timestamp/lib/timestamp";

// Base64／URL 編解碼＋JWT 解碼。全部在瀏覽器算，貼進來的東西不會上傳。JWT 只解開看、不驗證簽章
type Tab = "base64" | "url" | "jwt";
const TABS: { id: Tab; label: string; labelEn: string }[] = [
  { id: "base64", label: "Base64", labelEn: "Base64" },
  { id: "url", label: "URL 編碼", labelEn: "URL encoding" },
  { id: "jwt", label: "JWT 解碼", labelEn: "JWT decode" },
];
const noop = () => () => {};
let loadedAt = 0;
const nowMs = () => (loadedAt ||= Date.now());
const area = "w-full bg-transparent border border-(--border) rounded-sm px-3 py-2 text-sm text-(--text) font-mono focus:outline-hidden focus:border-(--accent)";
const lbl = "text-[11px] text-(--muted) font-mono tracking-wide";
const btn = (on: boolean) => `px-3 py-1.5 text-xs border transition-colors ${on ? "border-(--accent) text-(--accent)" : "border-(--border) text-(--muted) hover:text-(--accent)"}`;

// 範例 JWT（payload：sub=demo、iat/exp 固定在 2023-11-14，簽章是亂寫的，只為了示範）
const sampleJwt = (name: string) => `${base64Encode(JSON.stringify({ alg: "HS256", typ: "JWT" }), true)}.${base64Encode(JSON.stringify({ sub: "demo", name, iat: 1700000000, exp: 1700003600 }), true)}.c2lnbmF0dXJl`;
const SAMPLE_JWT = sampleJwt("範例");
const SAMPLE_JWT_EN = sampleJwt("Example");

function CopyOut({ value, label, en }: { value: string; label: string; en: boolean }) {
  const [done, setDone] = useState(false);
  // 有 try/catch：寫入剪貼簿被擋（沒權限、非 https）就只是沒複製，不丟錯
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setDone(true);
      setTimeout(() => setDone(false), 1200);
    } catch {}
  };
  return (
    <button
      type="button"
      className="text-[11px] text-(--muted) hover:text-(--accent) font-mono transition-colors"
      onClick={() => void copy()}
    >
      {done ? (en ? "Copied" : "已複製") : en ? `Copy ${label}` : `複製${label}`}
    </button>
  );
}

export default function EncodeTool({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  const lang = en ? "en" : "zh";
  const params = useSearchParams();
  const [tab, setTab] = useState<Tab>(() => TABS.find((t) => t.id === params.get("tab"))?.id ?? "base64");
  const [text, setText] = useState("");
  const [dir, setDir] = useState<"enc" | "dec">("enc");
  const [urlSafe, setUrlSafe] = useState(false);
  const now = useSyncExternalStore(noop, nowMs, () => 0);

  const pickTab = (t: Tab) => {
    setTab(t);
    replaceQuery(`?tab=${t}`);
  };

  const result =
    tab === "jwt"
      ? null
      : text === ""
        ? null
        : tab === "base64"
          ? dir === "enc"
            ? ({ ok: true, text: base64Encode(text, urlSafe) } as const)
            : base64Decode(text, undefined, lang)
          : dir === "enc"
            ? ({ ok: true, text: urlEncode(text) } as const)
            : urlDecode(text, lang);
  const jwt = tab === "jwt" && text.trim() ? decodeJwt(text, now || 0, lang) : null;
  const pretty = (v: unknown) => JSON.stringify(v, null, 2);

  return (
    // 2026-12-01：拿掉外層的 min-h 保底（A21s 全站掃描）：結果是按了才出現，保底只會在輸入框下面留一大段空白，說明被擠到第一屏外。
    // 結果出現時下面往下推是使用者自己按的，不算版面位移（CLS 只算 500ms 內沒有操作的位移）
    <div className="space-y-8">
      <div className="flex" role="group" aria-label={en ? "Function" : "功能"}>
        {TABS.map((t, i) => (
          <button key={t.id} type="button" aria-pressed={tab === t.id} onClick={() => pickTab(t.id)} className={`${btn(tab === t.id)} ${i === 0 ? "rounded-l-sm" : i === TABS.length - 1 ? "rounded-r-sm -ml-px" : "-ml-px"}`}>
            {en ? t.labelEn : t.label}
          </button>
        ))}
      </div>

      {tab !== "jwt" && (
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex" role="group" aria-label={en ? "Direction" : "方向"}>
            <button type="button" aria-pressed={dir === "enc"} onClick={() => setDir("enc")} className={`${btn(dir === "enc")} rounded-l-sm`}>
              {en ? "Encode" : "編碼"}
            </button>
            <button type="button" aria-pressed={dir === "dec"} onClick={() => setDir("dec")} className={`${btn(dir === "dec")} rounded-r-sm -ml-px`}>
              {en ? "Decode" : "解碼"}
            </button>
          </div>
          {tab === "base64" && dir === "enc" && (
            <label className="flex items-center gap-2 text-sm font-light text-(--text)">
              <input type="checkbox" checked={urlSafe} onChange={(e) => setUrlSafe(e.target.checked)} className="accent-(--accent)" />
              {en ? "URL-safe (+ / become - _, no =)" : "URL-safe（+ / 換成 - _，不留 =）"}
            </label>
          )}
        </div>
      )}

      <div className="space-y-2">
        <div className="flex items-baseline justify-between gap-3">
          <label htmlFor="enc-in" className={lbl}>
            {tab === "jwt" ? (en ? "Paste a JWT (a Bearer prefix is fine)" : "貼上 JWT（可以帶 Bearer 前綴）") : dir === "enc" ? (en ? "Text to encode" : "要編碼的文字") : en ? "String to decode" : "要解碼的字串"}
          </label>
          {tab === "jwt" && (
            <button type="button" className="shrink-0 text-[11px] text-(--muted) hover:text-(--accent) font-mono transition-colors" onClick={() => setText(en ? SAMPLE_JWT_EN : SAMPLE_JWT)}>
              {en ? "Insert example" : "放範例"}
            </button>
          )}
        </div>
        <textarea id="enc-in" value={text} onChange={(e) => setText(e.target.value.slice(0, 20000))} rows={tab === "jwt" ? 5 : 4} spellCheck={false} className={area} />
      </div>

      <div aria-live="polite" className="space-y-3">
        {result &&
          (result.ok ? (
            <div className="space-y-2">
              <div className="flex items-baseline justify-between">
                <span className={lbl}>{en ? "Result" : "結果"}</span>
                <CopyOut value={result.text} label={en ? "result" : "結果"} en={en} />
              </div>
              <pre className={`${area} whitespace-pre-wrap break-all`}>{result.text}</pre>
            </div>
          ) : (
            <p className="text-sm font-light text-(--warn)">{result.error}</p>
          ))}

        {jwt && !jwt.ok && <p className="text-sm font-light text-(--warn)">{jwt.error}</p>}
        {jwt?.ok && (
          <div className="space-y-5">
            <p className={`text-base font-light ${jwt.info.status === "expired" || jwt.info.status === "not-yet" ? "text-(--warn)" : "text-(--text)"}`}>
              {(en ? { expired: "Expired", "not-yet": "Not valid yet (nbf is in the future)", valid: "Not expired", "no-exp": "No exp, so it never expires" } : { expired: "已過期", "not-yet": "還沒生效（nbf 在未來）", valid: "還沒過期", "no-exp": "沒有 exp，不會過期" })[jwt.info.status]}
              <span className="text-sm text-(--muted)">{en ? " · Contents decoded only, signature not verified, so this doesn't prove the token is genuine" : "　· 只解開內容，沒有驗證簽章，不代表這個 token 是真的"}</span>
            </p>
            {jwt.info.times.length > 0 && (
              <dl className="divide-y divide-(--border) border-y border-(--border)">
                {jwt.info.times.map((t) => (
                  <div key={t.claim} className="flex flex-wrap gap-x-4 py-2.5">
                    <dt className="w-28 text-[11px] text-(--muted) font-mono pt-0.5">{t.label}</dt>
                    <dd className="text-sm font-mono text-(--text)">
                      {formatIn(new Date(t.ms), "Asia/Taipei")}{en ? " (Taipei)  " : "（台北）　"}{t.iso}
                    </dd>
                  </div>
                ))}
              </dl>
            )}
            {(
              [
                ["Header", jwt.info.header],
                ["Payload", jwt.info.payload],
              ] as const
            ).map(([name, v]) => (
              <div key={name} className="space-y-2">
                <div className="flex items-baseline justify-between">
                  <span className={lbl}>{name}</span>
                  <CopyOut value={pretty(v)} label={name} en={en} />
                </div>
                <pre className={`${area} overflow-x-auto`}>{pretty(v)}</pre>
              </div>
            ))}
            {!jwt.info.hasSignature && <p className="text-sm font-light text-(--warn)">{en ? "No signature part (alg is none, or it was cut off)." : "沒有簽章段（alg 是 none 或被截掉了）。"}</p>}
          </div>
        )}
      </div>
    </div>
  );
}
