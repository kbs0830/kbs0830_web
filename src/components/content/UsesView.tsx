import { Fragment } from "react";
import PageShell from "@/components/layout/PageShell";
import BulletList from "@/components/ui/BulletList";
import DotList from "@/components/ui/DotList";
import SectionHeading from "@/components/ui/SectionHeading";
import { usesGroups } from "@/lib/content/page-content";
import type { Locale } from "@/lib/i18n/config";

// /uses 跟 /en/uses 共用（2026-12-01 雙語版第三階段）：資料是 page-content.ts 的 usesGroups，英文用 *En 欄位
export default function UsesView({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  return (
    <PageShell
      locale={locale}
      eyebrow="Uses"
      title={en ? "What I use" : <DotList items={["開発環境", "我用的工具"]} />}
      intro={en ? "The things I actually use every day, for coding and for travel." : "寫程式、旅行時真的每天在用的東西。"}
    >
      <div className="space-y-10">
        {usesGroups.map((group) => (
          <div key={group.title}>
            <SectionHeading>{en ? group.titleEn : group.title}</SectionHeading>
            <BulletList
              items={group.items.map((item) => (
                <Fragment key={item.name}>
                  {en ? (item.nameEn ?? item.name) : item.name}
                  <span className="text-(--muted)"> — {en ? item.detailEn : item.detail}</span>
                </Fragment>
              ))}
            />
          </div>
        ))}
      </div>
    </PageShell>
  );
}
