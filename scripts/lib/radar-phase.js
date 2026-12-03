// @ts-check
// 雷達架次的「飛行階段」「是不是小港起降」「跑道」判斷（2026-12-03，每小時 CSV 擴充欄位）。
// 全是純函式、只看一個架次累積下來的高度／地速／垂直速率／航向（不碰經緯度），規則寫死在這裡、改了要同步 kbs-integrations parts/09.md。
//
// 一個架次累積的欄位（radar-flights.js 的 recordFlights 維護）：
//   alt0／alt1＝第一次／最後一次收到的高度（ft）、altMin／altMax、gsMax、vrMax／vrMin（垂直速率 ft/min）、
//   lowX／lowY／lowN＝「低空（≤ LOW_ALT_FT）且在移動（地速 ≥ 40 kt）」時航向的單位向量和與樣本數（算平均航向用，環狀平均）、
//   trkX／trkY／trkN＝全程航向向量和、ground＝有沒有收到「在地面」的訊號。

const LOW_ALT_FT = 3000; // 低於這個高度的航向才拿來推跑道
const NEAR_GROUND_FT = 1500; // 小港起降：高度在這以下收過
const NET_FT = 1000; // 「有明顯升降」的淨高度變化
const RWY_TOL_DEG = 35; // 跑道方向容許誤差
// 小港（RCKH）只有一條跑道 09／27（磁方位約 090°／270°；磁偏差約 −4°，這個容許誤差吃得掉）
const RUNWAYS = [{ id: "09", hdg: 90 }, { id: "27", hdg: 270 }];

/** 兩個角度差（0～180） @param {number} a @param {number} b */
const angDiff = (a, b) => {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
};

/** 向量和 → 平均航向（度，0～359）；沒樣本回 null @param {number} x @param {number} y @param {number} n */
function meanHeading(x, y, n) {
  if (!n || (Math.abs(x) < 1e-9 && Math.abs(y) < 1e-9)) return null;
  return Math.round((((Math.atan2(x, y) * 180) / Math.PI) + 360) % 360) % 360;
}

/**
 * 飛行階段。優先序由上而下：
 *   ground     最高高度 ≤ 100 ft（或只收到「在地面」）：滑行／停機坪
 *   takeoff    第一次收到時 ≤ 1500 ft，之後淨爬升 ≥ 1000 ft（或最大爬升率 ≥ 500 且淨爬升為正）：離場爬升
 *   landing    最低高度 ≤ 1500 ft、最後一次高度比第一次低（淨下降 ≥ 1000 ft，或最大下降率 ≤ −300）：進場到落地
 *   approach   淨下降 ≥ 1500 ft 但沒降到 1500 ft 以下（還在下降途中，被收到的是下降段）
 *   cruise     最高高度 ≥ 24000 ft 且大致平飛（淨變化 < 3000 ft）
 *   overflight 其餘：中高度平飛經過、低空小飛機／直升機等，沒有起降動作
 * 沒有任何高度資料回 ""。
 * @param {any} s
 * @returns {"ground" | "takeoff" | "landing" | "approach" | "cruise" | "overflight" | ""}
 */
function classifyPhase(s) {
  if (s.altMax === null || s.altMax === undefined) return "";
  const a0 = s.alt0 ?? s.altMax;
  const a1 = s.alt1 ?? s.altMax;
  const net = a1 - a0;
  const vrMax = s.vrMax ?? 0;
  const vrMin = s.vrMin ?? 0;
  if (s.altMax <= 100) return "ground";
  if (a0 <= NEAR_GROUND_FT && (net >= NET_FT || (vrMax >= 500 && net > 0))) return "takeoff";
  if (s.altMin <= NEAR_GROUND_FT && a1 <= a0 && (net <= -NET_FT || vrMin <= -300)) return "landing";
  if (net <= -1500) return "approach";
  if (s.altMax >= 24000 && Math.abs(net) < 3000) return "cruise";
  return "overflight";
}

/**
 * 跑道：只在低空（≤ 3000 ft、地速 ≥ 40 kt）有航向樣本、而且是起降階段（takeoff／landing）時推：
 * 低空平均航向跟 09（90°）或 27（270°）差 ≤ 35° 才回，否則回 ""（不亂猜）。
 * @param {any} s @param {string} phase @returns {"09" | "27" | ""}
 */
function inferRunway(s, phase) {
  if (phase !== "takeoff" && phase !== "landing") return "";
  const h = meanHeading(s.lowX ?? 0, s.lowY ?? 0, s.lowN ?? 0);
  if (h === null || (s.lowN ?? 0) < 2) return "";
  const hit = RUNWAYS.find((r) => angDiff(h, r.hdg) <= RWY_TOL_DEG);
  return hit ? /** @type {"09" | "27"} */ (hit.id) : "";
}

/**
 * 是不是小港起降：arrival／departure／""。
 *   1. 航線（adsbdb）一端是 RCKH：目的地＝arrival、出發地＝departure，但要有低空（≤ 1500 ft）收到的證據（不然只是路過）
 *   2. 沒航線：階段是 landing → arrival、takeoff → departure，而且跑道推得出來（航向對得上小港跑道軸線）
 * @param {any} s @param {string} phase @param {string} runway @param {{ o?: string, d?: string } | null} [route] 航線的 ICAO（o＝出發機場、d＝目的機場）
 * @returns {"arrival" | "departure" | ""}
 */
function khhOperation(s, phase, runway, route) {
  const low = s.altMin !== null && s.altMin !== undefined && s.altMin <= NEAR_GROUND_FT;
  if (route && low && (phase === "landing" || phase === "takeoff" || phase === "ground")) {
    if (route.d === "RCKH" && phase !== "takeoff") return "arrival";
    if (route.o === "RCKH" && phase !== "landing") return "departure";
  }
  if (phase === "landing" && runway) return "arrival";
  if (phase === "takeoff" && runway) return "departure";
  return "";
}

/** 緊急 squawk：回有出現過的 7500／7600／7700（空白分隔） @param {string[]} squawks */
const emergencyOf = (squawks) => (squawks || []).filter((q) => q === "7500" || q === "7600" || q === "7700").join(" ");

module.exports = { classifyPhase, inferRunway, khhOperation, emergencyOf, meanHeading, angDiff, LOW_ALT_FT };
