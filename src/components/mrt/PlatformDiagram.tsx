// 月台示意圖（2026-12-03，parts/18.md §10.2 #6）：島式＝一座月台夾在兩條軌道中間；側式＝兩座月台各在軌道外側。
// 只畫「月台和軌道的位置關係」，不代表實際尺寸、方位；每條軌道標「往哪個方向的列車」（兩個終點站）。純 SVG、沒有 JS（Server Component 也能畫）。
// 疊式（兩層）每層畫一塊：島式疊式＝兩層各一座島式；側疊式＝兩層各一座側式（一座月台＋一條軌道）。
export interface DiagramLevel {
  /** 這一層的名稱（例「上層・地下二樓」），單層不給 */
  title?: string;
  shape: "island" | "side" | "single";
  /** 兩條軌道（或兩座側式月台）的標籤，例「往 松山」 */
  a: string;
  b?: string;
}

const W = 360;
const H = 104;
const rail = "stroke-(--muted)";
const plat = "fill-(--accent-lt) stroke-(--accent)";
const txt = "fill-(--text)";
const muted = "fill-(--muted)";

function Tracks({ y, label, anchor = "start" }: { y: number; label: string; anchor?: "start" | "end" }) {
  const x = anchor === "start" ? 8 : W - 8;
  return (
    <g>
      <line x1="8" x2={W - 8} y1={y} y2={y} className={rail} strokeWidth="2" />
      <line x1="8" x2={W - 8} y1={y + 6} y2={y + 6} className={rail} strokeWidth="2" />
      <text x={x} y={y - 6} textAnchor={anchor} fontSize="12" className={muted}>
        {label}
      </text>
    </g>
  );
}

function Block({ lv, y, en }: { lv: DiagramLevel; y: number; en: boolean }) {
  const t = (n: number) => y + n;
  if (lv.shape === "island") {
    return (
      <g>
        <Tracks y={t(20)} label={lv.a} />
        <rect x="40" y={t(36)} width={W - 80} height="28" rx="2" className={plat} strokeWidth="1.5" />
        <text x={W / 2} y={t(55)} textAnchor="middle" fontSize="12" className={txt}>
          {en ? "Island platform: stand in the middle" : "島式月台：站在中間，兩側各一個方向"}
        </text>
        <Tracks y={t(88)} label={lv.b ?? ""} />
      </g>
    );
  }
  if (lv.shape === "side") {
    return (
      <g>
        <rect x="40" y={t(2)} width={W - 80} height="26" rx="2" className={plat} strokeWidth="1.5" />
        <text x={W / 2} y={t(20)} textAnchor="middle" fontSize="12" className={txt}>
          {lv.a}
        </text>
        <line x1="8" x2={W - 8} y1={t(42)} y2={t(42)} className={rail} strokeWidth="2" />
        <line x1="8" x2={W - 8} y1={t(48)} y2={t(48)} className={rail} strokeWidth="2" />
        <text x={W / 2} y={t(60)} textAnchor="middle" fontSize="12" className={muted}>
          {en ? "tracks in the middle" : "軌道在中間"}
        </text>
        <line x1="8" x2={W - 8} y1={t(66)} y2={t(66)} className={rail} strokeWidth="2" />
        <line x1="8" x2={W - 8} y1={t(72)} y2={t(72)} className={rail} strokeWidth="2" />
        <rect x="40" y={t(78)} width={W - 80} height="26" rx="2" className={plat} strokeWidth="1.5" />
        <text x={W / 2} y={t(96)} textAnchor="middle" fontSize="12" className={txt}>
          {lv.b ?? ""}
        </text>
      </g>
    );
  }
  // single：一座側式月台＋一條軌道（側疊式的每一層）
  return (
    <g>
      <rect x="40" y={t(8)} width={W - 80} height="26" rx="2" className={plat} strokeWidth="1.5" />
      <text x={W / 2} y={t(26)} textAnchor="middle" fontSize="12" className={txt}>
        {lv.a}
      </text>
      <line x1="8" x2={W - 8} y1={t(48)} y2={t(48)} className={rail} strokeWidth="2" />
      <line x1="8" x2={W - 8} y1={t(54)} y2={t(54)} className={rail} strokeWidth="2" />
    </g>
  );
}

const hFor = (lv: DiagramLevel) => (lv.shape === "single" ? 64 : H);

export default function PlatformDiagram({ levels, label, en }: { levels: readonly DiagramLevel[]; label: string; en: boolean }) {
  const gap = levels.some((l) => l.title) ? 22 : 0;
  const blocks = levels.reduce<{ lv: DiagramLevel; top: number; i: number; end: number }[]>((acc, lv, i) => {
    const start = acc.at(-1)?.end ?? 0;
    const top = start + (lv.title ? gap : 0);
    acc.push({ lv, top, i, end: top + hFor(lv) + 6 });
    return acc;
  }, []);
  const total = blocks.at(-1)?.end ?? 0;
  return (
    <svg role="img" aria-label={label} viewBox={`0 0 ${W} ${total}`} className="w-full max-w-[520px]">
      {blocks.map(({ lv, top, i }) => (
        <g key={i}>
          {lv.title && (
            <text x="8" y={top - 6} fontSize="12" fontWeight="500" className={txt}>
              {lv.title}
            </text>
          )}
          <Block lv={lv} y={top} en={en} />
        </g>
      ))}
    </svg>
  );
}
