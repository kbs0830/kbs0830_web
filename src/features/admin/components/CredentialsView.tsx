"use client";

import Image from "next/image";
import { useState } from "react";
import type { Credential, CredentialFile, PublicOk } from "@/features/admin/lib/credentials";
import SortControl from "@/shared/ui/SortControl";
import Modal from "@/shared/ui/Modal";
import { useSortState } from "@/shared/client/use-sort";

// 後台 · 證照庫（2026-12-10）：依類別篩選、依日期排序，點檔案按鈕在 <Modal> 看預覽縮圖（PDF 也是第一頁的圖：
// 全站 CSP＋X-Frame-Options 不允許內嵌 PDF），「開啟原檔」「下載」才送原檔（掃描檔最大 25 MB）。
// 檔案一律走 /api/admin/credentials/file（要過門禁）；這裡只有 fileId，沒有任何檔案路徑。
const fileUrl = (id: string, extra = "") => `/api/admin/credentials/file?id=${encodeURIComponent(id)}${extra}`;

const PUBLIC_LABEL: Record<PublicOk, string> = { yes: "可公開名稱", ask: "待確認", no: "不公開" };
const SORT = [{ key: "date", label: "日期", asc: "早 → 晚", desc: "新 → 舊" }] as const;
const KEYS = ["date"] as const;

const chip = (on: boolean) =>
  `inline-flex min-h-11 items-center rounded-full border px-3.5 text-sm transition-colors ${
    on ? "border-(--accent) bg-(--accent) text-(--bg)" : "border-(--border) text-(--muted) hover:border-(--accent) hover:text-(--text)"
  }`;

// 只知道月份的日期（2022-04）排在同月其他日期之後，比字串就夠
const dateKey = (d: string) => (d.length === 7 ? `${d}-99` : d);
const kb = (n: number) => (n >= 1_048_576 ? `${(n / 1_048_576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

export default function CredentialsView({ items }: { items: Credential[] }) {
  const [cat, setCat] = useState<string>("all");
  const [sort, setSort] = useSortState("sort", KEYS, { key: "date", dir: "desc" });
  const [open, setOpen] = useState<{ file: CredentialFile; name: string } | null>(null);

  const cats = [...new Set(items.map((c) => c.category))];
  const shown = items
    .filter((c) => cat === "all" || c.category === cat)
    .toSorted((a, b) => (sort.dir === "asc" ? 1 : -1) * dateKey(a.date).localeCompare(dateKey(b.date)) || a.name.localeCompare(b.name, "zh-Hant"));
  const fileCount = items.reduce((n, c) => n + c.files.length, 0);

  if (items.length === 0) {
    return (
      <p className="text-sm font-light leading-relaxed text-(--muted)">
        還沒有資料。把清單放在 <code className="font-mono">data/credentials/credentials.json</code>、原檔放 <code className="font-mono">data/credentials/files/</code>
        （都不進 git），再用 <code className="font-mono">python3 scripts/credentials-previews.py</code> 產生預覽縮圖。
      </p>
    );
  }

  return (
    <>
      <p className="mb-3 text-[13px] font-light leading-relaxed text-(--muted)">
        共 {items.length} 筆、{fileCount} 個檔。檔案只有登入的站長拿得到，不在 public/、不進 sitemap；原檔預設都不公開。
      </p>
      <div role="group" aria-label="類別" className="mb-3 flex flex-wrap gap-2">
        <button type="button" aria-pressed={cat === "all"} onClick={() => setCat("all")} className={chip(cat === "all")}>
          全部 {items.length}
        </button>
        {cats.map((c) => (
          <button key={c} type="button" aria-pressed={cat === c} onClick={() => setCat(c)} className={chip(cat === c)}>
            {c} {items.filter((i) => i.category === c).length}
          </button>
        ))}
      </div>
      <SortControl options={SORT} value={sort} onChange={setSort} className="mb-3" />

      <ul className="divide-y divide-(--border) border-y border-(--border)">
        {shown.map((c) => (
          <li key={c.id} className="py-3">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-(--muted)">
              <time dateTime={c.date} className="font-mono">{c.date}</time>
              <span className="rounded-full border border-(--border) px-2 py-0.5">{c.category}</span>
              <span className={c.publicOk === "yes" ? "text-(--accent)" : ""}>{PUBLIC_LABEL[c.publicOk]}</span>
            </div>
            <h3 className="mt-1 text-[15px] font-normal leading-snug text-(--text)">{c.name}</h3>
            <p className="mt-0.5 text-[13px] font-light text-(--muted)">
              {c.issuer}
              {c.level && <> · {c.level}</>}
            </p>
            {c.certNo && <p className="mt-0.5 font-mono text-xs text-(--muted)">{c.certNo}</p>}
            {c.files.length > 0 ? (
              <div className="mt-1.5 flex flex-wrap gap-2">
                {c.files.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setOpen({ file: f, name: c.name })}
                    className="inline-flex min-h-11 items-center rounded-sm border border-(--border) px-3 text-sm text-(--accent) hover:border-(--accent) transition-colors"
                  >
                    {f.label}
                    <span className="ml-1.5 font-mono text-[11px] text-(--muted)">{f.kind === "pdf" ? "PDF" : "圖"}・{kb(f.bytes)}</span>
                  </button>
                ))}
              </div>
            ) : (
              <p className="mt-1.5 text-xs font-light text-(--muted)">沒有檔案（只有紀錄）</p>
            )}
            {(c.notes || c.source || (c.publicOk === "yes" && c.publicId)) && (
              <details className="mt-1 text-[13px] font-light leading-relaxed text-(--muted)">
                <summary className="inline-flex min-h-11 cursor-pointer items-center">備註與來源</summary>
                {c.notes && <p className="pb-1">{c.notes}</p>}
                {c.publicOk === "yes" && c.publicId && (
                  <p className="pb-1">
                    公開驗證網址：<a href={`/credentials/${c.publicId}`} target="_blank" rel="noopener noreferrer" className="text-(--accent) underline-offset-4 hover:underline">/credentials/{c.publicId}</a>
                  </p>
                )}
                {c.source && /^https?:\/\//.test(c.source.url) && (
                  <a href={c.source.url} target="_blank" rel="noopener noreferrer" className="text-(--accent) underline-offset-4 hover:underline">
                    來源：{c.source.type === "drive" ? "雲端硬碟" : c.source.type === "gmail" ? "Gmail" : "連結"}
                  </a>
                )}
              </details>
            )}
          </li>
        ))}
      </ul>

      <Modal open={open !== null} onClose={() => setOpen(null)} label={open ? `${open.name} · ${open.file.label}` : "預覽"} className="w-[calc(100%-1.5rem)] max-w-3xl">
        {open && (
          <div className="rounded-sm border border-(--border) bg-(--surface) p-2">
            <p className="px-1 pb-2 text-[13px] text-(--text)">
              {open.name} · {open.file.label}
            </p>
            {open.file.hasPreview ? (
              <Image
                unoptimized
                src={fileUrl(open.file.id, "&preview=1")}
                alt={`${open.name}（${open.file.label}）預覽`}
                width={1600}
                height={1200}
                className="block h-auto max-h-[70svh] w-full object-contain"
              />
            ) : (
              <p className="p-4 text-sm font-light text-(--muted)">沒有預覽縮圖（跑 scripts/credentials-previews.py 產生），請開啟原檔。</p>
            )}
            <div className="mt-2 flex flex-wrap gap-2">
              <a href={fileUrl(open.file.id)} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center rounded-sm border border-(--border) px-3 text-sm text-(--accent) hover:border-(--accent)">
                開啟原檔（新分頁）
              </a>
              <a href={fileUrl(open.file.id, "&download=1")} className="inline-flex min-h-11 items-center rounded-sm border border-(--border) px-3 text-sm text-(--accent) hover:border-(--accent)">
                下載（{kb(open.file.bytes)}）
              </a>
              <button type="button" onClick={() => setOpen(null)} className="ml-auto inline-flex min-h-11 items-center px-3 text-sm text-(--muted) hover:text-(--accent)">
                關閉
              </button>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
