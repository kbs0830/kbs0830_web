// 首頁區塊編號（2026-12-14）：中英文首頁桌機（lg 以上）在 01 製作物後面多一個「02 Live · 仕組み」，後面的區塊各往後一號；
// 手機、平板沒有 Live（不 mount），編號照舊。兩個數字都在 HTML 裡、用 CSS 切（不靠 JS，不會閃）。日文首頁沒有 Live，傳 shift={false}
export default function SectionNo({ n, shift = true }: { n: number; shift?: boolean }) {
  const pad = (x: number) => String(x).padStart(2, "0");
  if (!shift) return <>{pad(n)}</>;
  return (
    <>
      <span className="lg:hidden">{pad(n)}</span>
      <span className="hidden lg:inline">{pad(n + 1)}</span>
    </>
  );
}
