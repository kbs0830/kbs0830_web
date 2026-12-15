// 吉祥物ピコ Piko（2026-12-16 使用者從三家 AI 的 10 版概念裡選 A3）：
// 網站圖示的終端機視窗幾乎不動——標題列左邊兩顆點、右上角指示燈、臉就是 >_——只多了迷你短手腳跟腮紅。
// 這裡只產生 SVG 字串（沒有 React），頁面用 shared/ui/Mascot.tsx；之後 OG 卡、apple-icon 要用也從這裡拿。
// favicon 不換（縮到 16px 手腳跟腮紅會糊掉），照舊是 brand-icon.ts 的 >_。
//
// 6 種表情：idle 平常（>_）、blink 眨眼（> 閉成一條線）、happy 開心、sleep 睡覺（zzz）、surprised 驚訝、worried 出事。
// 顏色：只用靛藍系＋暖白；腮紅櫻花粉 #f2a7b8 只畫在臉上（透明度 0.4），出事時右上角的指示燈亮成 --warn。
// palette 傳 MASCOT_CSS（預設）＝顏色走 CSS 變數，深色模式由 globals.css 的 .mascot 換；傳 MASCOT_LIGHT／MASCOT_DARK＝寫死顏色（OG 卡等沒有 CSS 的地方）。

export type MascotMood = "idle" | "blink" | "happy" | "sleep" | "surprised" | "worried";
export const MASCOT_MOODS: readonly MascotMood[] = ["idle", "blink", "happy", "sleep", "surprised", "worried"];

export type MascotPalette = { body: string; face: string; blush: string; warn: string };
export const MASCOT_CSS: MascotPalette = { body: "var(--pk-body)", face: "var(--pk-face)", blush: "#f2a7b8", warn: "var(--pk-warn)" };
export const MASCOT_LIGHT: MascotPalette = { body: "#2d5a8e", face: "#fafaf8", blush: "#f2a7b8", warn: "#a04708" };
export const MASCOT_DARK: MascotPalette = { body: "#6295cc", face: "#0f1a2a", blush: "#f2a7b8", warn: "#f0a54a" };

/** 只框身體＋手腳（x 23～177、y 50～164），小尺寸時角色才不會縮成一小塊；睡覺的 zzz 畫在框外右上，靠 overflow:visible 露出來 */
export const MASCOT_VIEWBOX = { x: 20, y: 46, w: 160, h: 120 } as const;

const SW = 6.4; // 臉的線寬（>_ 跟原圖示同比例）
const fill = (c: string) => `style="fill:${c}"`;
const line = (d: string, c: string, w = SW, extra = "") =>
  `<path d="${d}" style="fill:none;stroke:${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${extra}/>`;

/** 身體、手腳、標題列、指示燈（每個表情都一樣，只有出事時燈換色） */
function bodySvg(p: MascotPalette, lamp: "off" | "warn") {
  return [
    // 腳（藏一半在身體後面）
    `<rect x="70.56" y="152" width="16" height="12" rx="5" ${fill(p.body)}/>`,
    `<rect x="113.44" y="152" width="16" height="12" rx="5" ${fill(p.body)}/>`,
    // 手
    line("M38 112.4 L27 122.8", p.body, 8),
    line("M162 112.4 L173 122.8", p.body, 8),
    // 視窗
    `<rect x="36" y="50" width="128" height="104" rx="22" ${fill(p.body)}/>`,
    line("M48.1 72 L151.9 72", p.face, 2.5, ' opacity="0.35"'),
    `<circle cx="51" cy="61" r="3" ${fill(p.face)} opacity="0.7"/>`,
    `<circle cx="61" cy="61" r="3" ${fill(p.face)} opacity="0.7"/>`,
    lamp === "warn" ? `<circle cx="147.5" cy="62" r="6" ${fill(p.warn)}/>` : `<circle cx="147.5" cy="62" r="5" ${fill(p.face)}/>`,
  ].join("");
}

// 臉的位置：>_ 照原圖示（> 在左、_ 在右下）；其他表情的兩眼一嘴左右對稱
const CX = 100;
const CY = 106;
const GAP = 22;
const ER = 8; // 眼睛大小

function blush(p: MascotPalette) {
  // 放在 >_ 的外下方，不壓到臉的線
  return [CX - 46, CX + 46].map((x) => `<ellipse cx="${x}" cy="128" rx="9" ry="4.6" ${fill(p.blush)} opacity="0.4"/>`).join("");
}

/** 只有臉（眼、嘴、腮紅、汗、zzz），給動畫疊兩層用 */
export function mascotFace(mood: MascotMood, p: MascotPalette = MASCOT_CSS): string {
  const c = p.face;
  const L = CX - GAP;
  const R = CX + GAP;
  switch (mood) {
    case "idle":
      return line("M72 94.8 L83.2 106 L72 117.2", c) + line("M104 117.2 L128 117.2", c) + blush(p);
    case "blink":
      // > 閉成一條線，_ 不動
      return line("M70.5 106 L84.5 106", c) + line("M104 117.2 L128 117.2", c) + blush(p);
    case "happy": {
      const arc = (x: number) => line(`M${x - ER} ${CY + 3.6} Q${x} ${CY - 9.2} ${x + ER} ${CY + 3.6}`, c, 5);
      return arc(L) + arc(R) + `<path d="M${CX - 9} ${CY + 12} Q${CX} ${CY + 26} ${CX + 9} ${CY + 12} Z" ${fill(c)} stroke-linejoin="round"/>` + blush(p);
    }
    case "sleep": {
      const arc = (x: number) => line(`M${x - ER} ${CY - 0.8} Q${x} ${CY + 6.4} ${x + ER} ${CY - 0.8}`, c, 5);
      const zzz =
        `<g class="pk-zzz" style="fill:none;stroke:${p.body}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">` +
        `<path d="M166 54 h9 l-9 10 h9"/><path d="M180 38 h7 l-7 8 h7" opacity="0.7"/><path d="M190 26 h5 l-5 6 h5" opacity="0.45"/></g>`;
      return arc(L) + arc(R) + `<circle cx="${CX}" cy="${CY + 16}" r="3" ${fill(c)}/>` + blush(p) + zzz;
    }
    case "surprised":
      return (
        `<circle cx="${L}" cy="${CY}" r="10" ${fill(c)}/><circle cx="${R}" cy="${CY}" r="10" ${fill(c)}/>` +
        `<ellipse cx="${CX}" cy="${CY + 18}" rx="4.8" ry="6.2" ${fill(c)}/>` +
        blush(p)
      );
    case "worried":
      return (
        `<circle cx="${L}" cy="${CY}" r="6.8" ${fill(c)}/><circle cx="${R}" cy="${CY}" r="6.8" ${fill(c)}/>` +
        // 八字眉
        line(`M${L - 8.8} ${CY - 12.8} L${L + 7.2} ${CY - 17.6}`, c, 5) +
        line(`M${R + 8.8} ${CY - 12.8} L${R - 7.2} ${CY - 17.6}`, c, 5) +
        // 波浪嘴
        line(`M${CX - 8.6} ${CY + 16.6} q4.3 -5 8.6 0 q4.3 5 8.6 0`, c, 5) +
        // 汗
        `<path d="M146 84 q-6 9 0 13 q6 -4 0 -13 Z" ${fill(c)} opacity="0.85"/>`
      );
  }
}

/**
 * 完整的 <svg>。animate：平常臉多疊一層眨眼（.pk-open／.pk-shut，CSS 每幾秒換 0.1 秒），
 * 睡覺的 zzz 帶 .pk-zzz（CSS 讓它往上飄）。沒有 CSS 的地方（OG 卡）就是一張靜態圖。
 */
export function mascotSvg(mood: MascotMood = "idle", { palette = MASCOT_CSS, animate = false }: { palette?: MascotPalette; animate?: boolean } = {}): string {
  const { x, y, w, h } = MASCOT_VIEWBOX;
  const face =
    animate && mood === "idle"
      ? `<g class="pk-open">${mascotFace("idle", palette)}</g><g class="pk-shut">${mascotFace("blink", palette)}</g>`
      : mascotFace(mood, palette);
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${w} ${h}" style="display:block;width:100%;height:auto;overflow:visible">` +
    bodySvg(palette, mood === "worried" ? "warn" : "off") +
    face +
    `</svg>`
  );
}
