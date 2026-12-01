export default function Eyebrow({
  children,
  className = "",
  lang,
}: {
  children: React.ReactNode;
  className?: string;
  /** 內容是日文時傳 "ja"（作品頁的日文小標，2026-12-01） */
  lang?: string;
}) {
  return (
    <p
      lang={lang}
      className={`text-xs tracking-[0.35em] text-(--muted) uppercase ${className} font-mono`}
    >
      {children}
    </p>
  );
}
