import Link from "next/link";
import DotList from "@/shared/ui/DotList";
import Mascot from "@/shared/ui/Mascot";
import PageShell from "@/shared/layout/PageShell";
import LostPlane from "@/features/fun/components/LostPlane";
import FlowLines from "@/shared/ui/FlowLines";
import NotFoundTools from "@/features/fun/components/NotFoundTools";
import NotFoundSuggest from "@/features/fun/components/NotFoundSuggest";

export default function NotFound() {
  return (
    <PageShell
      eyebrow="404"
      title={
        // 吉祥物ピコ（2026-12-16）站在標題旁、遊戲畫面外，驚訝臉；不畫進 LostPlane 的 canvas
        <span className="flex items-center gap-3 sm:gap-5">
          <DotList className="min-w-0" items={["迷子", "Page Not Found"]} />
          <Mascot mood="surprised" size={64} className="w-12 sm:w-16" />
        </span>
      }
      intro={
        <>
          {/* 中英各自 balance，不會剩「飛過。」一行 */}
          <span className="block text-balance break-keep">這個航班不存在——可能換了登機門，或從來沒有起飛過。</span>
          <span className="block text-balance">This flight doesn&apos;t exist — the gate may have changed, or it never took off.</span>
          <span className="block text-balance" lang="ja">このフライトは存在しません。ゲートが変わったか、そもそも離陸しなかったのかもしれません。</span>
        </>
      }
    >
      {/* 給 WebVitals 認的標記：404 頁的指標記成 /404，不用訪客打錯的原始網址（TODO R2） */}
      <span hidden data-not-found />
      <FlowLines />
      <LostPlane />
      <NotFoundSuggest />
      <NotFoundTools />
      <Link
        href="/"
        className="inline-flex items-center gap-2 text-sm font-light tracking-wide text-(--accent) hover:opacity-70 transition-opacity"
      >
        返回首頁 · Back Home →
      </Link>
    </PageShell>
  );
}
