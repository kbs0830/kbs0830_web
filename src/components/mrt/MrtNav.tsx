import Link from "next/link";
import type { Locale } from "@/lib/i18n/config";
import { toolPath } from "@/lib/tools/tool-en";

// 三個捷運工具頁之間的連結（站號、月台、平行轉乘）
const ITEMS = [
  { href: "/tools/mrt-codes", zh: "站號查詢", en: "Station codes" },
  { href: "/tools/mrt-platforms", zh: "月台介紹", en: "Platforms" },
  { href: "/tools/mrt-cross-platform", zh: "平行轉乘", en: "Same-platform transfers" },
] as const;

export default function MrtNav({ current, locale = "zh-Hant" }: { current: (typeof ITEMS)[number]["href"]; locale?: Locale }) {
  const en = locale === "en";
  return (
    <nav aria-label={en ? "Metro tools" : "捷運工具"} className="mb-8 flex flex-wrap gap-2">
      {ITEMS.map((i) =>
        i.href === current ? (
          <span key={i.href} aria-current="page" className="min-h-11 inline-flex items-center px-4 text-base border border-(--accent) text-(--accent) rounded-sm">
            {en ? i.en : i.zh}
          </span>
        ) : (
          <Link key={i.href} href={toolPath(locale, i.href)} className="min-h-11 inline-flex items-center px-4 text-base border border-(--border) text-(--muted) rounded-sm hover:text-(--accent) hover:border-(--accent) transition-colors">
            {en ? i.en : i.zh}
          </Link>
        ),
      )}
    </nav>
  );
}
