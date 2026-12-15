import Link from "next/link";
import DotList from "@/shared/ui/DotList";
import Mascot from "@/shared/ui/Mascot";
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
      title={
        // 吉祥物ピコ（2026-12-16）站在標題旁、遊戲畫面外，驚訝臉；不畫進 LostPlane 的 canvas
        <span className="flex items-center gap-3 sm:gap-5">
          <DotList className="min-w-0" items={["迷子", "Page Not Found"]} />
          <Mascot mood="surprised" size={64} className="w-12 sm:w-16" />
        </span>
      }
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
