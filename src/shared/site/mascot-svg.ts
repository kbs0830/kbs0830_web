// 吉祥物ピコ Piko（2026-12-16 使用者從三家 AI 的 10 版概念裡選 A3）：
// 網站圖示的終端機視窗幾乎不動——標題列左邊兩顆點、右上角指示燈、臉就是 >_——只多了短手腳。
// 這裡只產生 SVG 字串（沒有 React），頁面用 shared/ui/Mascot.tsx；之後 OG 卡、apple-icon 要用也從這裡拿。
// favicon 不換（縮到 16px 手腳會糊掉），照舊是 brand-icon.ts 的 >_。
// 2026-12-16 第二版（使用者看完上線版：「四個角落太圓，稍微男性化一點不要腮紅之類的」）：
//   身體圓角 22→9（跟 favicon 的終端機視窗同比例，硬朗不像麻糬）、腮紅全拿掉、手腳改成直的短粗方塊、
//   臉的線條加粗＋方頭（square cap／miter），眼睛用方塊，開心臉是 ^ ^＋折線嘴——酷酷的小終端機，不走萌系。
//
// 6 種表情：idle 平常（>_）、blink 眨眼（> 閉成一條線）、happy 開心、sleep 睡覺（zzz）、surprised 驚訝、worried 出事。
// 顏色：只用靛藍系＋暖白；出事時右上角的指示燈亮成 --warn。
// palette 傳 MASCOT_CSS（預設）＝顏色走 CSS 變數，深色模式由 globals.css 的 .mascot 換；傳 MASCOT_LIGHT／MASCOT_DARK＝寫死顏色（OG 卡等沒有 CSS 的地方）。

export type MascotMood = "idle" | "blink" | "happy" | "sleep" | "surprised" | "worried";
export const MASCOT_MOODS: readonly MascotMood[] = ["idle", "blink", "happy", "sleep", "surprised", "worried"];

export type MascotPalette = { body: string; face: string; warn: string };
export const MASCOT_CSS: MascotPalette = { body: "var(--pk-body)", face: "var(--pk-face)", warn: "var(--pk-warn)" };
export const MASCOT_LIGHT: MascotPalette = { body: "#2d5a8e", face: "#fafaf8", warn: "#a04708" };
export const MASCOT_DARK: MascotPalette = { body: "#6295cc", face: "#0f1a2a", warn: "#f0a54a" };

/** 只框身體＋手腳（x 24～176、y 50～164），小尺寸時角色才不會縮成一小塊；睡覺的 zzz 畫在框外右上，靠 overflow:visible 露出來 */
export const MASCOT_VIEWBOX = { x: 20, y: 46, w: 160, h: 120 } as const;

const SW = 7.6; // 臉的線寬（比原圖示 >_ 粗一點，小尺寸也俐落）
const fill = (c: string) => `style="fill:${c}"`;
const line = (d: string, c: string, w = SW, extra = "") =>
  `<path d="${d}" style="fill:none;stroke:${c}" stroke-width="${w}" stroke-linecap="square" stroke-linejoin="miter"${extra}/>`;

/** 身體、手腳、標題列、指示燈（每個表情都一樣，只有出事時燈換色） */
function bodySvg(p: MascotPalette, lamp: "off" | "warn") {
  return [
    // 腳：直的短粗方塊（藏一截在身體後面）
    `<rect x="70" y="146" width="18" height="18" rx="2" ${fill(p.body)}/>`,
    `<rect x="112" y="146" width="18" height="18" rx="2" ${fill(p.body)}/>`,
    // 手：貼在身體兩側往下垂的方塊
    `<rect x="24" y="100" width="16" height="26" rx="2" ${fill(p.body)}/>`,
    `<rect x="160" y="100" width="16" height="26" rx="2" ${fill(p.body)}/>`,
    // 視窗（小圓角，跟 favicon 的終端機同比例）
    `<rect x="36" y="50" width="128" height="104" rx="9" ${fill(p.body)}/>`,
    `<path d="M36 72 L164 72" style="fill:none;stroke:${p.face}" stroke-width="2.5" opacity="0.35"/>`,
    `<circle cx="47" cy="61" r="3" ${fill(p.face)} opacity="0.7"/>`,
    `<circle cx="57" cy="61" r="3" ${fill(p.face)} opacity="0.7"/>`,
    lamp === "warn" ? `<circle cx="151" cy="61" r="6" ${fill(p.warn)}/>` : `<circle cx="151" cy="61" r="5" ${fill(p.face)}/>`,
  ].join("");
}

// 臉的位置：>_ 照原圖示（> 在左、_ 在右下）；其他表情的兩眼一嘴左右對稱
const CX = 100;
const CY = 106;
const GAP = 22;
const L = CX - GAP;
const R = CX + GAP;
const sq = (x: number, y: number, s: number, c: string) => `<rect x="${x - s / 2}" y="${y - s / 2}" width="${s}" height="${s}" rx="1" ${fill(c)}/>`;

/** 只有臉（眼、嘴、汗、zzz），給動畫疊兩層用 */
export function mascotFace(mood: MascotMood, p: MascotPalette = MASCOT_CSS): string {
  const c = p.face;
  switch (mood) {
    case "idle":
      return line("M72 94.8 L83.2 106 L72 117.2", c) + line("M104 117.2 L126 117.2", c);
    case "blink":
      // > 閉成一條線，_ 不動
      return line("M71 106 L84 106", c) + line("M104 117.2 L126 117.2", c);
    case "happy":
      // ^ ^ 眼＋折線嘴（角度俐落，不畫張大的圓嘴）
      return line(`M${L - 7} ${CY + 3} L${L} ${CY - 5} L${L + 7} ${CY + 3}`, c, 6.4) + line(`M${R - 7} ${CY + 3} L${R} ${CY - 5} L${R + 7} ${CY + 3}`, c, 6.4) + line(`M${CX - 10} ${CY + 14} L${CX - 5} ${CY + 19} L${CX + 5} ${CY + 19} L${CX + 10} ${CY + 14}`, c, 5.6);
    case "sleep": {
      const zzz =
        `<g class="pk-zzz" style="fill:none;stroke:${p.body}" stroke-width="3.8" stroke-linecap="square" stroke-linejoin="miter">` +
        `<path d="M166 54 h9 l-9 10 h9"/><path d="M180 38 h7 l-7 8 h7" opacity="0.7"/><path d="M190 26 h5 l-5 6 h5" opacity="0.45"/></g>`;
      return line(`M${L - 7} ${CY + 2} L${L + 7} ${CY + 2}`, c, 6.4) + line(`M${R - 7} ${CY + 2} L${R + 7} ${CY + 2}`, c, 6.4) + sq(CX, CY + 16, 6, c) + zzz;
    }
    case "surprised":
      return sq(L, CY, 16, c) + sq(R, CY, 16, c) + `<rect x="${CX - 5}" y="${CY + 12}" width="10" height="12" rx="1.5" ${fill(c)}/>`;
    case "worried":
      return (
        sq(L, CY + 1, 11, c) +
        sq(R, CY + 1, 11, c) +
        // 八字眉
        line(`M${L - 8} ${CY - 12} L${L + 6} ${CY - 16}`, c, 5.6) +
        line(`M${R + 8} ${CY - 12} L${R - 6} ${CY - 16}`, c, 5.6) +
        // 鋸齒嘴
        line(`M${CX - 12} ${CY + 20} l6 -5 l6 5 l6 -5 l6 5`, c, 4.8) +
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
