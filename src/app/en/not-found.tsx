import Link from "next/link";
import DotList from "@/components/ui/DotList";
import PageShell from "@/components/layout/PageShell";
import LostPlane from "@/components/fun/LostPlane";
import FlowLines from "@/components/fun/FlowLines";
import NotFoundTools from "@/components/fun/NotFoundTools";

// 英文頁裡呼叫 notFound() 時的 404（2026-12-01 雙語版）。對不到任何路由的網址（例如 /en/xyz）走 app/global-not-found.tsx（中英雙語）。
// 跟中文版一樣的飛機主題；「你是不是要找」（NotFoundSuggest）只有中文資料，這裡不放。
export default function NotFound() {
  return (
    <PageShell
      locale="en"
      eyebrow="404"
      title={<DotList items={["迷子", "Page Not Found"]} />}
      intro={<span className="block text-balance">This flight doesn&apos;t exist — the gate may have changed, or it never took off.</span>}
    >
      {/* 給 WebVitals 認的標記：404 頁的指標記成 /404（TODO R2） */}
      <span hidden data-not-found />
      <FlowLines />
      <LostPlane />
      <NotFoundTools locale="en" />
      <Link
        href="/en"
        className="inline-flex items-center gap-2 text-sm font-light tracking-wide text-(--accent) hover:opacity-70 transition-opacity"
      >
        Back home →
      </Link>
    </PageShell>
  );
}
