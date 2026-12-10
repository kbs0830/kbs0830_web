"use client";

import { useState } from "react";
import { DS_LABEL } from "@/features/election-map/lib/model";
import { describeR, niceTicks, ols, pearson, spearman, POP_METRICS, popMetric, snapLabel, type PopMetricId } from "@/features/election-map/lib/pop";
import { availableY, buildPoints, minPoints, Y_LABEL, type YId } from "@/features/election-map/lib/relation";
import { isRef, type Data, type State } from "@/features/election-map/lib/view";

// 「人口與結果的關係」：每個鄉鎮市區一個點，橫軸＝人口指標、縱軸＝選舉結果，附相關係數與迴歸線。
// 只呈現「地區層級的關係」——不能拿來推論個人怎麼投（生態謬誤），頁面上有寫。圖是純 SVG。

const W = 360;
const H = 290;
const M = { top: 14, right: 12, bottom: 38, left: 40 };
const PW = W - M.left - M.right;
const PH = H - M.top - M.bottom;
const f1 = (x: number) => x.toFixed(1);

const pad = (lo: number, hi: number): [number, number] => {
  const d = (hi - lo) * 0.06 || 1;
  return [lo - d, hi + d];
};

/** 一句白話：關係的方向與強弱，不出現 r、ρ 這些符號（統計數字放在下面的展開區） */
function plain(r: number | null, slope: number | null, step: number, stepLabel: string, xl: string, yl: string, n: number, unit: string): string {
  if (r === null) return `${n} 個${unit}：資料點太少或沒有變化，看不出關係。`;
  const a = Math.abs(r);
  if (a < 0.2) return `${n} 個${unit}裡，${xl}高或低的地方，${yl}差不多，看不出明顯的關係。`;
  const strength = a < 0.4 ? "有一點" : a < 0.7 ? "有" : "很明顯有";
  const dir = r > 0 ? "越高" : "越低";
  const per = slope !== null ? `；平均來說，${xl}每高 ${stepLabel}，${yl}${slope >= 0 ? "高" : "低"} ${Math.abs(slope * step).toFixed(1)} 個百分點` : "";
  return `${n} 個${unit}裡，${xl}越高的地方，${yl}${strength}${dir}的傾向${per}。`;
}

export default function ElectionRelation({ s, data }: { s: State; data: Data }) {
  const [xRaw, setX] = useState<PopMetricId>("aging");
  const [yRaw, setY] = useState<YId>("turnout");

  const xm = popMetric(xRaw);
  const ys = data.pop ? availableY(s, data, xRaw) : [];
  const y: YId | null = ys.includes(yRaw) ? yRaw : (ys[0] ?? null);
  const { snap, points } = data.pop && y ? buildPoints(s, data, xRaw, y) : { snap: null, points: [] };
  const scope = s.county ? `${s.county}的鄉鎮市區` : "全台的鄉鎮市區";
  const title = isRef(s) ? `公投 ${s.cyc}` : `${DS_LABEL[s.ds]} ${s.cyc}`;

  let body;
  if (!data.pop) body = <p className="elx-pt">人口資料載入中…</p>;
  else if (!snap) body = <p className="elx-pt">戶政司的月資料從 2018 年起，這一屆（這個投票日）沒有可對照的人口資料。選 2018 年以後的年份試試。</p>;
  else if (!y || points.length < minPoints(s)) body = <p className="elx-pt">這一屆在{scope}層級沒有足夠的資料可以畫。</p>;
  else {
    const xs = points.map((p) => p.x);
    const yv = points.map((p) => p.y);
    const [x0, x1] = pad(Math.min(...xs), Math.max(...xs));
    const [y0, y1] = pad(Math.min(...yv), Math.max(...yv));
    const sx = (v: number) => M.left + ((v - x0) / (x1 - x0)) * PW;
    const sy = (v: number) => M.top + PH - ((v - y0) / (y1 - y0)) * PH;
    const maxPop = Math.max(...points.map((p) => p.pop));
    const r = pearson(xs, yv);
    const rho = spearman(xs, yv);
    const fit = ols(xs, yv);
    const step = xRaw === "median" ? 5 : 10;
    const stepLabel = xRaw === "median" ? `${step} 歲` : `${step} 個百分點`;
    const sel = s.county && s.sel ? `${s.county}/${s.sel}` : null;

    body = (
      <>
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${title}：${scope}的${xm.label}與${Y_LABEL[y]}散布圖，${points.length} 個點，相關係數 ${r === null ? "無法計算" : r.toFixed(2)}`}>
          {niceTicks(y0, y1, 5).map((t) => (
            <g key={`y${t}`}>
              <line x1={M.left} x2={W - M.right} y1={sy(t)} y2={sy(t)} className="elx-gl" />
              <text x={M.left - 5} y={sy(t) + 3.5} textAnchor="end" className="elx-ax">
                {t}
              </text>
            </g>
          ))}
          {niceTicks(x0, x1, 5).map((t) => (
            <text key={`x${t}`} x={sx(t)} y={H - M.bottom + 14} textAnchor="middle" className="elx-ax">
              {t}
            </text>
          ))}
          <text x={M.left + PW / 2} y={H - 5} textAnchor="middle" className="elx-ax">
            {xm.label}（{xm.unit}）
          </text>
          <text x={M.left} y={9} className="elx-ax">
            {Y_LABEL[y]}（%）
          </text>
          {points
            .toSorted((a, b) => b.pop - a.pop) // 大點先畫、小點壓在上面，才點得到
            .map((p) => (
              <circle key={p.id} cx={sx(p.x)} cy={sy(p.y)} r={2 + Math.sqrt(p.pop / maxPop) * 5} fill={p.color} className={`elx-dot${p.id === sel ? " elx-dot-sel" : ""}`}>
                <title>{`${p.name}：${xm.label} ${f1(p.x)}${xm.unit}，${Y_LABEL[y]} ${f1(p.y)}%，戶籍人口 ${p.pop.toLocaleString("zh-TW")}`}</title>
              </circle>
            ))}
          {fit && <line x1={sx(Math.min(...xs))} y1={sy(fit.a + fit.b * Math.min(...xs))} x2={sx(Math.max(...xs))} y2={sy(fit.a + fit.b * Math.max(...xs))} className="elx-fit" />}
        </svg>
        <p className="elx-relsum">{plain(r, fit?.b ?? null, step, stepLabel, xm.label, Y_LABEL[y], points.length, s.county ? "鄉鎮市區" : "鄉鎮市區（全台）")}</p>
        <details className="elx-stat">
          <summary>統計數字與怎麼讀</summary>
          <dl>
            <dt>
              相關係數 r = <b>{r === null ? "—" : r.toFixed(2)}</b>（{describeR(r)}）
            </dt>
            <dd>從 −1 到 1。越接近 1＝點越貼著一條往右上的線，越接近 −1＝往右下的線，0 附近＝看不出直線關係。0.2 以下當作「幾乎看不出關係」、0.4～0.7 中等、0.7 以上明顯。</dd>
            <dt>
              等級相關 ρ = <b>{rho === null ? "—" : rho.toFixed(2)}</b>
            </dt>
            <dd>把數值換成名次再算一次相關（Spearman）。只比「誰高誰低」，少數幾個特別極端的地區影響比較小；跟 r 差很多時，代表關係被少數點拉動。</dd>
            {fit && (
              <>
                <dt>
                  迴歸線斜率：{xm.label}每高 {stepLabel}，{Y_LABEL[y]}平均{fit.b >= 0 ? "高" : "低"} {Math.abs(fit.b * step).toFixed(1)} 個百分點
                </dt>
                <dd>圖上的虛線（最小平方法）。是「平均來說」的傾向，個別地區可能離線很遠。</dd>
              </>
            )}
          </dl>
        </details>
        <p className="elx-note">
          人口：{snapLabel(snap)}的戶籍人口（投票日前最後一個月底）。點的大小＝戶籍人口，顏色＝
          {isRef(s) ? "同意（綠）／不同意（褐）較多" : "該地區第一名的政黨（同地圖）"}；虛線是最小平方法的迴歸線，r 沒有按人口加權（每個鄉鎮市區算一點）。
        </p>
      </>
    );
  }

  return (
    <section className="elx-rel" aria-label="人口與結果的關係">
      <h2>
        人口與結果的關係 <span className="elx-pt">· Population vs result</span>
      </h2>
      <div className="elx-row">
        <span className="elx-lab">橫軸</span>
        <div className="elx-seg filter-scroll" role="group" aria-label="橫軸：人口指標">
          {POP_METRICS.map((m) => (
            <button key={m.id} type="button" aria-pressed={m.id === xRaw} onClick={() => setX(m.id)}>
              {m.label}
            </button>
          ))}
        </div>
      </div>
      <div className="elx-row">
        <span className="elx-lab">縱軸</span>
        <div className="elx-seg filter-scroll" role="group" aria-label="縱軸：選舉結果">
          {(ys.length ? ys : (["turnout"] as YId[])).map((id) => (
            <button key={id} type="button" aria-pressed={id === y} disabled={!ys.length} onClick={() => setY(id)}>
              {Y_LABEL[id]}
            </button>
          ))}
        </div>
      </div>
      {body}
      <ul className="elx-caveat">
        <li>
          <b>一個點是一個地區的平均，不是一個人。</b>「老年人口多的地方投票率較高」不代表老年人比較會投票；地區層級看到的關係，不能直接當成個人的行為。
        </li>
        <li>相關不是因果：都市或偏鄉、產業、族群組成會同時影響年齡結構與投票結果，這裡一個都沒控制。</li>
        <li>是戶籍人口：外地讀書、工作的年輕人常把戶籍留在老家，所以人口結構跟「實際住在那裡的人」會有落差（選舉人名冊也是戶籍制，所以拿來對照結果仍是合理的）。</li>
      </ul>
    </section>
  );
}
