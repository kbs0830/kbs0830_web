import { fmtWh, LIMITS } from "@/features/power-bank/lib/rules";

// Wh 刻度條（純 SVG，Server／Client 都能用）：0～200 Wh，100／160 兩條門檻線，使用者的行動電源落在哪用箭頭標出來。
// 顏色全用主題變數（淺色／深色自動切換）；3 段底色＝可以帶（強調色淡底）／先問航空公司（面色）／不能帶（警示淡底），段落名寫在條裡面
const W = 360;
const X0 = 12;
const X1 = 348;
const MAX = 200;
const x = (wh: number) => X0 + (Math.min(Math.max(wh, 0), MAX) / MAX) * (X1 - X0);
const BAR_Y = 38;
const BAR_H = 22;

export default function WhScale({ wh, locale = "zh-Hant" }: { wh: number; locale?: "zh-Hant" | "ja" }) {
  const ja = locale === "ja";
  const has = wh > 0;
  const over = wh > MAX;
  const mx = x(wh);
  const label = `${fmtWh(wh)} Wh${over ? "+" : ""}`;
  // 標籤靠邊時改靠左／靠右，免得被切掉
  const anchor = mx < 44 ? "start" : mx > W - 44 ? "end" : "middle";
  const lx = anchor === "start" ? Math.max(mx - 6, X0) : anchor === "end" ? Math.min(mx + 6, X1) : mx;
  const desc = ja
    ? `ワット時の目盛り。100Wh以下は持込み可、100〜160Whは航空会社に確認、160Wh超は持込み不可。${has ? `あなたのモバイルバッテリーは ${label} です。` : ""}`
    : `瓦時刻度條：100 Wh 以下可以帶，100 到 160 Wh 先問航空公司，超過 160 Wh 不能帶。${has ? `你的行動電源是 ${label}。` : ""}`;
  const mid = (a: number, b: number) => (x(a) + x(b)) / 2;
  const txt = BAR_Y + BAR_H / 2 + 4;
  return (
    <div className="space-y-1.5">
    <svg viewBox={`0 0 ${W} 92`} role="img" aria-label={desc} className="block w-full max-w-md h-auto" data-testid="wh-scale">
      <rect x={x(0)} y={BAR_Y} width={x(LIMITS.freeWh) - x(0)} height={BAR_H} fill="var(--accent-lt)" />
      <rect x={x(LIMITS.freeWh)} y={BAR_Y} width={x(LIMITS.maxWh) - x(LIMITS.freeWh)} height={BAR_H} fill="var(--surface)" />
      <rect x={x(LIMITS.maxWh)} y={BAR_Y} width={x(MAX) - x(LIMITS.maxWh)} height={BAR_H} fill="var(--warn-lt)" />
      <rect x={X0} y={BAR_Y} width={X1 - X0} height={BAR_H} fill="none" stroke="var(--border)" />
      <text x={mid(0, LIMITS.freeWh)} y={txt} textAnchor="middle" fontSize="12" fill="var(--accent)">
        {ja ? "持込可（100含む）" : "可以帶（含 100）"}
      </text>
      <text x={mid(LIMITS.freeWh, LIMITS.maxWh)} y={txt} textAnchor="middle" fontSize="12" fill="var(--text)">
        {ja ? "要確認" : "先問航空公司"}
      </text>
      <text x={mid(LIMITS.maxWh, MAX)} y={txt} textAnchor="middle" fontSize="12" fill="var(--warn)">
        {ja ? "不可" : "不能帶"}
      </text>
      {[LIMITS.freeWh, LIMITS.maxWh].map((t) => (
        <g key={t}>
          <line x1={x(t)} x2={x(t)} y1={BAR_Y - 4} y2={BAR_Y + BAR_H + 6} stroke="var(--text)" strokeWidth="1.5" />
          <text x={x(t)} y="82" textAnchor="middle" fontSize="12" fill="var(--text)" fontFamily="var(--font-mono)">
            {t} Wh
          </text>
        </g>
      ))}
      <text x={x(0)} y="82" textAnchor="start" fontSize="11" fill="var(--muted)" fontFamily="var(--font-mono)">
        0
      </text>
      <text x={x(MAX)} y="82" textAnchor="end" fontSize="11" fill="var(--muted)" fontFamily="var(--font-mono)">
        200+
      </text>
      {has && (
        <g>
          <path d={`M${mx - 6} 22 L${mx + 6} 22 L${mx} ${BAR_Y - 2} Z`} fill="var(--text)" stroke="var(--surface)" strokeWidth="1.5" paintOrder="stroke" />
          <text x={lx} y="14" textAnchor={anchor} fontSize="13" fontWeight="500" fill="var(--text)" fontFamily="var(--font-mono)">
            {label}
          </text>
        </g>
      )}
    </svg>
    <p className="text-xs font-light text-(--muted) leading-relaxed text-pretty" data-testid="wh-scale-note">
      {ja ? "境界：ちょうど100Whは「持込可」側（100Wh以下）。100Whを超え160Wh以下は航空会社に確認、160Wh超は不可。" : "邊界：剛好 100 Wh 算「可以帶」這邊（100 Wh 以下含 100）；超過 100 到 160 Wh 先問航空公司；超過 160 Wh 不能帶。"}
    </p>
    </div>
  );
}
