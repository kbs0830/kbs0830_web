import type { Route } from "next";
import Link from "next/link";
import PageShell from "@/shared/layout/PageShell";
import SectionHeading from "@/shared/ui/SectionHeading";
import { formatPublicDate, type PublicCredential } from "@/features/credentials/lib/public-credentials";

// 公開的證照與獲獎清單（2026-12-10）：只有 名稱、日期、發證單位；每一項連到自己的驗證網址。
// 沒有證書影本、證號、等級、備註（原檔在站長後台 /admin/credentials，不公開）。
// 手機：日期獨立一行放在名稱上面，名稱最多兩三行不擠；桌機：日期｜名稱＋發證單位 兩欄。

const ORDER = ["技術士證", "檢定", "競賽", "研習", "志工", "學歷", "課程", "其他"];
const rank = (c: string) => {
  const i = ORDER.indexOf(c);
  return i < 0 ? ORDER.length : i;
};

/** 外連到發證單位官方驗證頁：克制的小字連結，開新頁 */
function VerifyLink({ url, name }: { url: string; name: string }) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`官方驗證：${name}（開新分頁，前往發證單位網站）`}
      className="text-xs font-light text-(--accent) underline-offset-4 hover:underline"
    >
      官方驗證 <span aria-hidden="true">↗</span>
    </a>
  );
}

export const INTRO = "證照、競賽獲獎、研習與志工服務的名稱、日期與發證單位。每一項有自己的驗證網址；本站不公開證書影本與證號，要查驗真偽請向發證單位確認。";

export function CredentialsPublicList({ items }: { items: PublicCredential[] }) {
  const groups = [...new Set(items.map((c) => c.category))].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b, "zh-Hant"));
  return (
    <PageShell eyebrow="證照與獲獎 · Credentials" title="證照與獲獎" intro={INTRO} narrow>
      {items.length === 0 ? (
        <p className="text-sm font-light text-(--muted)">目前沒有可公開的項目。</p>
      ) : (
        <div className="space-y-10 sm:space-y-12">
          {groups.map((g) => {
            const rows = items.filter((c) => c.category === g);
            return (
              <section key={g}>
                <SectionHeading as="h2" className="mb-3">
                  {g}
                  <span className="text-(--muted) normal-case tracking-normal"> · {rows.length}</span>
                </SectionHeading>
                <ul className="border-t border-(--border)">
                  {rows.map((c) => (
                    <li key={c.publicId} className="border-b border-(--border)">
                      <Link
                        href={`/credentials/${c.publicId}` as Route}
                        className="group block py-3.5 sm:grid sm:grid-cols-[9.5rem_1fr] sm:gap-x-6"
                      >
                        <span className="block text-xs font-mono tracking-wide text-(--muted) tabular-nums sm:pt-0.5">{formatPublicDate(c)}</span>
                        <span className="block mt-1 sm:mt-0">
                          <span className="block text-[0.95rem] leading-snug font-light text-(--text) group-hover:text-(--accent) transition-colors">{c.name}</span>
                          {(c.issuer || c.hours) && (
                            <span className="block mt-0.5 text-xs font-light text-(--muted)">{[c.issuer, c.hours ? `${c.hours} 小時` : ""].filter(Boolean).join(" · ")}</span>
                          )}
                        </span>
                      </Link>
                      {c.verifyUrl && (
                        <div className="pb-3.5 -mt-1.5 sm:grid sm:grid-cols-[9.5rem_1fr] sm:gap-x-6">
                          <span className="hidden sm:block" aria-hidden="true" />
                          <VerifyLink url={c.verifyUrl} name={c.name} />
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </PageShell>
  );
}

export function CredentialPublicDetail({ item }: { item: PublicCredential }) {
  const rows: [string, string][] = [
    ["名稱", item.name],
    ["日期", formatPublicDate(item)],
    ["發證單位", item.issuer || "—"],
    ...(item.hours ? ([["訓練時數", `${item.hours} 小時`]] as [string, string][]) : []),
    ["類別", item.category],
  ];
  return (
    <PageShell eyebrow="證照驗證 · Credential" title="證照驗證" backHref={"/credentials" as Route} backLabel="證照與獲獎" narrow>
      <dl className="border-t border-(--border)">
        {rows.map(([k, v]) => (
          <div key={k} className="border-b border-(--border) py-3.5 sm:grid sm:grid-cols-[9.5rem_1fr] sm:gap-x-6">
            <dt className="text-xs font-mono tracking-wide text-(--muted)">{k}</dt>
            <dd className="mt-1 sm:mt-0 text-[0.95rem] leading-snug font-light text-(--text)">{v}</dd>
          </div>
        ))}
      </dl>
      {item.verifyUrl && (
        <p className="mt-6 text-sm font-light text-(--muted) leading-relaxed">
          由發證單位網站驗證：<VerifyLink url={item.verifyUrl} name={item.name} />
        </p>
      )}
      <p className="mt-6 text-sm font-light text-(--muted) leading-relaxed">
        這一頁只列基本資訊，不含證書影本與證號。要查驗真偽，請向發證單位確認；需要原件時請聯絡站長。
      </p>
    </PageShell>
  );
}

export function CredentialNotFound() {
  return (
    <PageShell eyebrow="證照驗證 · Credential" title="找不到這一項" backHref={"/credentials" as Route} backLabel="證照與獲獎" narrow>
      <p className="text-sm font-light text-(--muted) leading-relaxed">
        這個驗證網址不存在，或已經撤下。<Link href={"/credentials" as Route} className="text-(--accent) underline-offset-4 hover:underline">回到證照與獲獎</Link>。
      </p>
    </PageShell>
  );
}
