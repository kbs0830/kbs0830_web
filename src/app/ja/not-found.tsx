import Link from "next/link";
import DotList from "@/shared/ui/DotList";
import PageShell from "@/shared/layout/PageShell";
import LostPlane from "@/features/fun/components/LostPlane";
import FlowLines from "@/shared/ui/FlowLines";
import NotFoundTools from "@/features/fun/components/NotFoundTools";

// 日本語ページで notFound() を呼んだときの 404（2026-12-02）。対応するルートがない URL（/ja/xyz）は app/global-not-found.tsx へ。
export default function NotFound() {
  return (
    <PageShell
      locale="ja"
      eyebrow="404"
      title={<DotList items={["迷子", "Page Not Found"]} />}
      intro={<span className="block text-balance">このフライトは存在しません。ゲートが変わったか、そもそも離陸しなかったのかもしれません。</span>}
    >
      <span hidden data-not-found />
      <FlowLines />
      <LostPlane />
      <NotFoundTools locale="ja" />
      <Link href="/ja" className="inline-flex items-center gap-2 text-sm font-light tracking-wide text-(--accent) hover:opacity-70 transition-opacity">
        ホームへ戻る →
      </Link>
    </PageShell>
  );
}
