"use client";

import Image from "next/image";
import { useState } from "react";
import Modal from "@/shared/ui/Modal";

// 足跡分頁的一項：認養 NASA Roman 太空望遠鏡第一批影像的一個像素（證書上有的事實：認養一個像素、第一批影像、編號）。
// 列表裡只放小縮圖，點開才在 <Modal> 看大圖。
const PIXEL_ID = "01268009";

export default function RomanPixel({ en }: { en: boolean }) {
  const [open, setOpen] = useState(false);
  const alt = en
    ? `Certificate for adopting pixel ${PIXEL_ID} of the first images from NASA's Nancy Grace Roman Space Telescope, issued to PINGWEI LI`
    : `NASA 南西·葛雷斯·羅曼太空望遠鏡第一批影像、像素 ${PIXEL_ID} 的認養證書，持有人 PINGWEI LI`;
  return (
    <div className="mt-6 sm:mt-8 pt-5 border-t border-(--border) flex items-center gap-4">
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={en ? "View certificate" : "查看證書"}
        className="shrink-0 rounded-sm border border-(--border) overflow-hidden hover:border-(--accent) transition-colors cursor-zoom-in"
      >
        <Image src="/image/roman-pixel-certificate.webp" alt={alt} width={80} height={62} sizes="80px" className="block w-20 h-auto" loading="lazy" />
      </button>
      <p className="text-sm font-light leading-relaxed text-(--muted) min-w-0">
        {en ? (
          <>
            Adopted one pixel of the first images from NASA&apos;s Roman Space Telescope —{" "}
            <span className="font-mono text-xs text-(--text)">#{PIXEL_ID}</span>
          </>
        ) : (
          <>
            認養了 NASA Roman 太空望遠鏡第一批影像中的一個像素，編號{" "}
            <span className="font-mono text-xs text-(--text)">{PIXEL_ID}</span>
          </>
        )}
      </p>
      <Modal open={open} onClose={() => setOpen(false)} label={en ? "Roman pixel certificate" : "Roman 像素認養證書"} className="w-[calc(100%-2rem)] max-w-3xl">
        <div className="p-2 border border-(--border) rounded-sm bg-(--surface)">
          <Image src="/image/roman-pixel-certificate.webp" alt={alt} width={1400} height={1082} sizes="(width < 768px) 100vw, 768px" className="block w-full h-auto" loading="lazy" />
          <button type="button" onClick={() => setOpen(false)} className="mt-2 w-full py-2.5 text-xs font-mono tracking-wide text-(--muted) hover:text-(--accent) transition-colors">
            {en ? "Close" : "關閉"}
          </button>
        </div>
      </Modal>
    </div>
  );
}
