import { ImageResponse } from "next/og";
import { brandIconDataUri } from "@/shared/site/brand-icon";

// 網站圖示（圖形在 shared/site/brand-icon.ts，2026-11-12 換成終端機視窗）。
// 32 用簡化版（分頁上看得清楚），192／512 用完整版（PWA、Android 主畫面）。
export const contentType = "image/png";

// 本機 next dev 用綠色視窗（分頁一眼分得出是本機還是正式站）；正式 build 是靛藍
const ICON_STATUS = process.env.NODE_ENV === "development" ? "dev" : "ok";

const variants = [
  { id: "32", width: 32, height: 32 },
  { id: "192", width: 192, height: 192 },
  { id: "512", width: 512, height: 512 },
];

export function generateImageMetadata() {
  return variants.map(({ id, width, height }) => ({
    id,
    size: { width, height },
    contentType,
  }));
}

// Next 16 傳進來的 id 是 Promise：直接拿去跟字串比永遠對不上，三種尺寸都會退回 32×32
// （manifest 宣告 192/512，Chrome 會報「Resource size is not correct」）。
export default async function Icon({ id }: { id: Promise<string> }) {
  const iconId = await id;
  const { width, height } = variants.find((v) => v.id === iconId) ?? variants[0];
  return new ImageResponse(
    // eslint-disable-next-line @next/next/no-img-element -- ImageResponse（satori）只認 <img>
    <img src={brandIconDataUri(width <= 32 ? "small" : "full", ICON_STATUS)} width={width} height={height} alt="" />,
    { width, height },
  );
}
