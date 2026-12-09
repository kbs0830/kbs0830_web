import Image from "next/image";
import Link from "next/link";
import type { Block, OutlinePart } from "@/features/projects/lib/project-outline";
import { localeHref, type Locale } from "@/shared/i18n/config";
import ArchitectureDiagram from "@/features/projects/components/ArchitectureDiagram";
import BulletList from "@/shared/ui/BulletList";
import Phrase from "@/shared/ui/Phrase";

// 作品頁內文（2026-12-01 case study 改版）：背景與問題 → 做法 → 結果 → 學到的。結構由 features/projects/lib/project-outline.ts 算好，這裡只負責畫。
// 原本的 CaseStudy.tsx（背景 → 關鍵決定 → 取捨 → 成果）＋下面一串同級的技術條列，併成這四大段：
// 大標題（h2）用明朝體、前面一個靛藍序號；小標題（h3）沿用原本的等寬小字標題樣式（SectionHeading 的外觀）。
// 文字收在 PROSE 寬（約一行四十幾個字），架構圖、截圖照舊用整欄（2026-11-29 美編：寬的是畫面、窄的是文字）。Server Component。

export const PROSE = "max-w-2xl";

function H2({ part, index, en }: { part: OutlinePart; index: number; en: boolean }) {
  return (
    <h2 id={part.id} className="scroll-mt-24 flex items-baseline gap-3 mb-6 pb-3 border-b border-(--border)">
      <span aria-hidden className="font-mono text-xs text-(--accent) tabular-nums">{String(index + 1).padStart(2, "0")}</span>
      <span className="font-serif text-xl sm:text-2xl font-light text-(--text)">{en ? part.en : <Phrase>{part.zh}</Phrase>}</span>
      {!en && <span className="text-xs font-light text-(--muted) font-mono">{part.en}</span>}
    </h2>
  );
}

function H3({ id, zh, enText, en }: { id: string; zh: string; enText: string; en: boolean }) {
  return (
    <h3 id={id} className="scroll-mt-24 mb-4 text-xs tracking-[0.2em] text-(--accent) uppercase font-mono font-normal">
      {en ? enText : <Phrase>{zh}</Phrase>}
      {!en && <span className="text-(--muted) normal-case tracking-normal"> · {enText}</span>}
    </h3>
  );
}

function BlockView({ block, locale }: { block: Block; locale: Locale }) {
  switch (block.type) {
    case "text":
      return <p className={`${PROSE} text-[15px] sm:text-sm font-light text-(--text) leading-[1.9] sm:leading-relaxed`}>{block.text}</p>;
    case "bullets":
      return <BulletList items={block.items} className={`${PROSE} space-y-2.5`} />;
    case "decisions":
      return (
        <ol className={`${PROSE} space-y-4`}>
          {block.items.map((d, i) => (
            <li key={d.what} className="grid grid-cols-[1.75rem_1fr] gap-x-2">
              <span className="font-mono text-xs text-(--accent) pt-0.5">{String(i + 1).padStart(2, "0")}</span>
              <div className="min-w-0">
                <p className="text-[15px] sm:text-sm text-(--text) leading-relaxed">{d.what}</p>
                <p className="mt-1 text-[13px] font-light text-(--muted) leading-relaxed">{d.why}</p>
              </div>
            </li>
          ))}
        </ol>
      );
    case "diagram":
      return (
        <ArchitectureDiagram
          chart={block.chart}
          // 有編號（整頁好幾張圖）時架構圖也要有標題，六張圖格式才一致
          title={block.figure ? (locale === "en" ? "Overall architecture" : "整體架構") : undefined}
          caption={block.caption}
          figure={block.figure}
          en={locale === "en"}
        />
      );
    case "section": {
      const { section } = block;
      const images = section.images;
      return (
        <>
          {/* 段落附圖（2026-12-08）：先看圖、再讀條列；圖照舊用整欄寬，條列收在 PROSE 寬 */}
          {section.diagram && (
            <div className="pt-1 mb-6">
              <ArchitectureDiagram chart={section.diagram.chart} title={section.diagram.title} caption={section.diagram.caption} figure={block.figure} en={locale === "en"} />
            </div>
          )}
          <BulletList items={section.body} className={`${PROSE} space-y-2.5`} />
          {images && (
            <div className={`mt-5 grid gap-3 ${images.length > 1 ? "sm:grid-cols-2" : ""}`}>
              {images.map((img, i) => (
                <figure key={img.src} className={images.length === 3 && i === 0 ? "sm:col-span-2" : ""}>
                  <Image src={img.src} alt={img.alt} width={img.width} height={img.height} className="w-full h-auto rounded-sm border border-(--border)" sizes="(width < 640px) 100vw, 640px" />
                  {img.caption && <figcaption className="mt-1.5 text-xs text-(--muted) font-light">{img.caption}</figcaption>}
                </figure>
              ))}
            </div>
          )}
          {section.links?.map((l) => (
            <Link
              key={l.href}
              href={localeHref(locale, l.href)}
              className="inline-block mt-3 mr-6 py-2 -my-2 text-xs text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent) transition-colors font-mono"
            >
              {l.label}
            </Link>
          ))}
        </>
      );
    }
  }
}

export default function ProjectArticle({ parts, locale }: { parts: OutlinePart[]; locale: Locale }) {
  const en = locale === "en";
  return (
    <div className="mt-14 space-y-16">
      {parts.map((part, i) => (
        <section key={part.id} aria-labelledby={part.id}>
          <H2 part={part} index={i} en={en} />
          {part.lead && <BlockView block={part.lead} locale={locale} />}
          {part.subs.length > 0 && (
            <div className={`space-y-10 ${part.lead ? "mt-10" : ""}`}>
              {part.subs.map((sub) => (
                <div key={sub.id}>
                  <H3 id={sub.id} zh={sub.zh} enText={sub.en} en={en} />
                  <BlockView block={sub.block} locale={locale} />
                </div>
              ))}
            </div>
          )}
        </section>
      ))}
    </div>
  );
}
