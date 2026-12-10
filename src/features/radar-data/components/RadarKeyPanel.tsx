"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import ConfirmModal from "@/shared/ui/ConfirmModal";

// /radar-data 的「我的 API 金鑰」（2026-12-03）：產生（只顯示一次）、撤銷、curl／Python 範例。
// 金鑰只存在這個元件的 state 裡（沒寫進 localStorage、網址、cookie）；關掉頁面就看不到了，要用只能重新產生。
type Status = { prefix: string; created: string; lastUsed: string | null; expires: string } | null;
type Locale = "zh-Hant" | "en";

const T = {
  "zh-Hant": {
    title: "我的 API 金鑰 · API key",
    intro: "Cloudflare 登入只能用瀏覽器，程式（curl、Python）要用個人金鑰連 API。金鑰跟你的帳號綁在一起，請不要分享。",
    none: "還沒有金鑰。",
    active: (s: NonNullable<Status>) => `目前的金鑰：${s.prefix}…（建立 ${s.created}，${s.lastUsed ? `最後使用 ${s.lastUsed}` : "還沒用過"}，到期 ${s.expires}）`,
    gen: "產生金鑰",
    regen: "重新產生（舊的作廢）",
    revoke: "撤銷",
    shown: "金鑰只顯示這一次，請現在複製收好（網站只存雜湊，忘了只能重新產生）：",
    copy: "複製",
    copied: "已複製",
    failed: "失敗了，請稍後再試",
    confirmRevoke: "撤銷後這把金鑰立刻失效，確定嗎？",
    cancel: "取消",
    usage: "用法",
    note: "每把金鑰每分鐘最多 30 次；180 天到期。金鑰放在 Authorization 標頭，不要放在網址。API 回的欄位跟下載頁一樣（沒有接收器位置相關的欄位）。",
    placeholder: "<你的金鑰>",
  },
  en: {
    title: "My API key",
    intro: "The sign-in only works in a browser, so scripts (curl, Python) use a personal API key. The key is tied to your account. Please do not share it.",
    none: "No key yet.",
    active: (s: NonNullable<Status>) => `Current key: ${s.prefix}… (created ${s.created}, ${s.lastUsed ? `last used ${s.lastUsed}` : "never used"}, expires ${s.expires})`,
    gen: "Generate key",
    regen: "Regenerate (the old key stops working)",
    revoke: "Revoke",
    shown: "The key is shown only this once. Copy it now (the site stores only a hash; if you lose it, generate a new one):",
    copy: "Copy",
    copied: "Copied",
    failed: "Something went wrong, please try again later",
    confirmRevoke: "The key stops working immediately. Revoke it?",
    cancel: "Cancel",
    usage: "Usage",
    note: "30 requests per minute per key; expires after 180 days. Send the key in the Authorization header, never in the URL. The API returns the same columns as the download page (nothing that reveals the receiver location).",
    placeholder: "<your-key>",
  },
} as const;

export default function RadarKeyPanel({ locale, status, origin }: { locale: Locale; status: Status; origin: string }) {
  const t = T[locale];
  const router = useRouter();
  const [key, setKey] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [asking, setAsking] = useState(false);
  const keyRef = useRef<HTMLElement>(null);

  async function call(method: "POST" | "DELETE") {
    setBusy(true);
    setMsg("");
    try {
      const r = await fetch("/api/radar-data/key", { method, headers: { "content-type": "application/json" }, signal: AbortSignal.timeout(10_000) });
      if (!r.ok) throw new Error(String(r.status));
      if (method === "POST") setKey(((await r.json()) as { key: string }).key);
      else setKey(null);
      router.refresh();
    } catch {
      setMsg(t.failed);
    } finally {
      setBusy(false);
    }
  }

  async function copyKey(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setMsg(t.copied);
    } catch {
      setMsg(t.failed);
    }
  }

  const shown = key ?? t.placeholder;
  const base = `${origin}/api/v1/radar-data`;
  const example = [
    `# ${locale === "en" ? "list files" : "列出檔案"}`,
    `curl -H "Authorization: Bearer ${shown}" ${base}`,
    ``,
    `# ${locale === "en" ? "download a CSV" : "下載 CSV"}`,
    `curl -H "Authorization: Bearer ${shown}" -OJ ${base}/2026-12-03-flights.csv`,
    ``,
    `# ${locale === "en" ? "same data as JSON" : "同一份資料的 JSON"}`,
    `curl -H "Authorization: Bearer ${shown}" "${base}/2026-12-03-hourly.csv?format=json"`,
    ``,
    `# Python`,
    `import requests`,
    `r = requests.get("${base}/2026-12-03-hourly.csv?format=json", headers={"Authorization": "Bearer ${shown}"}, timeout=30)`,
    `r.raise_for_status()`,
    `print(r.json()["rows"][:3])`,
  ].join("\n");

  const btn = "inline-flex min-h-11 items-center rounded border border-(--border) px-4 text-sm text-(--accent) hover:bg-(--accent-light) disabled:opacity-50";
  return (
    <section aria-labelledby="radar-key-h" className="mt-10">
      <h2 id="radar-key-h" className="mb-2 font-mono text-xs tracking-[0.2em] text-(--muted)">{t.title}</h2>
      <p className="mb-3 max-w-3xl text-[13px] font-light leading-relaxed text-(--muted)">{t.intro}</p>
      <p className="mb-3 text-sm text-(--text)">{status ? t.active(status) : t.none}</p>
      <div className="flex flex-wrap gap-3">
        <button type="button" disabled={busy} className={btn} onClick={() => void call("POST")}>{status ? t.regen : t.gen}</button>
        {status && (
          <button type="button" disabled={busy} className={btn} onClick={() => setAsking(true)}>{t.revoke}</button>
        )}
      </div>
      <ConfirmModal open={asking} message={t.confirmRevoke} confirmLabel={t.revoke} cancelLabel={t.cancel} onConfirm={() => { setAsking(false); void call("DELETE"); }} onCancel={() => setAsking(false)} />
      {msg && <p role="alert" className="mt-2 text-sm text-(--warn)">{msg}</p>}
      {key && (
        <div className="mt-4 rounded border border-(--border) bg-(--surface) p-3">
          <p className="mb-2 text-[13px] text-(--text)">{t.shown}</p>
          <code ref={keyRef} className="block break-all font-mono text-sm text-(--text)">{key}</code>
          <button
            type="button"
            className={`${btn} mt-2`}
            onClick={() => void copyKey(key)}
          >{t.copy}</button>
        </div>
      )}
      <h3 className="mt-6 mb-2 font-mono text-xs tracking-[0.2em] text-(--muted)">{t.usage}</h3>
      <pre className="max-w-full overflow-x-auto rounded border border-(--border) bg-(--surface) p-3 font-mono text-[12px] leading-relaxed text-(--text)">{example}</pre>
      <p className="mt-2 max-w-3xl text-[13px] font-light leading-relaxed text-(--muted)">{t.note}</p>
    </section>
  );
}
