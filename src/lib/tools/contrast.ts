// WCAG 對比度（2026-11-30）。WCAG 2.x 的公式：相對亮度 L = 0.2126 R + 0.7152 G + 0.0722 B（RGB 先做 sRGB→線性），
// 對比度 = (較亮 L + 0.05) / (較暗 L + 0.05)。門檻：
//   - 一般文字：AA 4.5、AAA 7
//   - 大字（24px 以上，或 18.66px＝14pt 以上且粗體）：AA 3、AAA 4.5
//   - 非文字元件（按鈕框線、圖示、對焦框，WCAG 2.1 的 1.4.11）：AA 3
// WCAG 的比值不能四捨五入：4.499 不算過。顯示時一律「捨去」到小數兩位，避免畫面寫 4.50 但其實沒過。

export interface Rgb {
  r: number;
  g: number;
  b: number;
}

/** "#abc"、"abc"、"#aabbcc"、"rgb(1, 2, 3)" → Rgb；看不懂回 null */
export function parseColor(input: string): Rgb | null {
  const s = input.trim().toLowerCase();
  const rgb = /^rgb\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*\)$/.exec(s);
  if (rgb) {
    const [r, g, b] = rgb.slice(1).map(Number);
    return r > 255 || g > 255 || b > 255 ? null : { r, g, b };
  }
  const hex = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/.exec(s)?.[1];
  if (!hex) return null;
  const full = hex.length === 3 ? [...hex].map((c) => c + c).join("") : hex;
  return { r: parseInt(full.slice(0, 2), 16), g: parseInt(full.slice(2, 4), 16), b: parseInt(full.slice(4, 6), 16) };
}

export const toHex = ({ r, g, b }: Rgb) => `#${[r, g, b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;

const lin = (c: number) => {
  const v = c / 255;
  return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};
export const luminance = ({ r, g, b }: Rgb) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);

export function contrastRatio(a: Rgb, b: Rgb): number {
  const [hi, lo] = [luminance(a), luminance(b)].toSorted((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** 顯示用：捨去到小數兩位（4.499 → "4.49"） */
export const formatRatio = (r: number) => (Math.floor(r * 100 + 1e-9) / 100).toFixed(2);

export interface Grades {
  normalAA: boolean;
  normalAAA: boolean;
  largeAA: boolean;
  largeAAA: boolean;
  uiAA: boolean;
}
export const grade = (ratio: number): Grades => ({
  normalAA: ratio >= 4.5,
  normalAAA: ratio >= 7,
  largeAA: ratio >= 3,
  largeAAA: ratio >= 4.5,
  uiAA: ratio >= 3,
});

// ── 建議：只動前景色的亮度（HSL 的 L），其他不變 ──
function toHsl({ r, g, b }: Rgb): [number, number, number] {
  const [rr, gg, bb] = [r, g, b].map((v) => v / 255);
  const max = Math.max(rr, gg, bb);
  const min = Math.min(rr, gg, bb);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === rr ? (gg - bb) / d + (gg < bb ? 6 : 0) : max === gg ? (bb - rr) / d + 2 : (rr - gg) / d + 4;
  return [h * 60, s, l];
}
function fromHsl(h: number, s: number, l: number): Rgb {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return { r: Math.round((r + m) * 255), g: Math.round((g + m) * 255), b: Math.round((b + m) * 255) };
}

/** 把前景色的亮度往「對比變大」的方向一步步調，直到達到 target；調不到回 null。回傳的色相、飽和度跟原本一樣 */
export function suggestForeground(fg: Rgb, bg: Rgb, target: number): Rgb | null {
  if (contrastRatio(fg, bg) >= target) return fg;
  const [h, s, l0] = toHsl(fg);
  const first = luminance(fg) < luminance(bg) ? -1 : 1;
  for (const dir of [first, -first]) {
    for (let l = l0; l >= 0 && l <= 1; l += dir * 0.005) {
      const c = fromHsl(h, s, l);
      if (contrastRatio(c, bg) >= target) return c;
    }
  }
  return null;
}
