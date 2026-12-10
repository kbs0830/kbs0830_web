#!/usr/bin/env python3
"""證照庫預覽圖產生器（只在桌機手動跑，不進排程）。

data/credentials/files/ 裡的原檔（掃描 JPG 最大 25 MB、PDF）→ data/credentials/previews/<原檔名去副檔名>.webp
（長邊 1600px、webp 品質 80；PDF 轉第 1 頁）。後台 /admin/credentials 的預覽用這些縮圖，原檔只在「開啟原檔／下載」時才送。
全站 CSP（object-src 'none'）跟 X-Frame-Options: DENY 擋掉內嵌 PDF，所以 PDF 也轉成圖片預覽。

用法：python3 scripts/credentials-previews.py [資料夾，預設 data/credentials]；已經有且比原檔新的會跳過。
需要 Pillow、pymupdf（桌機 python3 user site 已裝）。路徑用 DATA_DIR 或 cwd/data，不寫死使用者資料夾。
"""
import os
import sys

from PIL import Image, ImageOps

Image.MAX_IMAGE_PIXELS = None
MAX_EDGE = 1600


def main() -> None:
    base = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.environ.get("DATA_DIR") or os.path.join(os.getcwd(), "data"), "credentials")
    src_dir, out_dir = os.path.join(base, "files"), os.path.join(base, "previews")
    os.makedirs(out_dir, exist_ok=True)
    made = skipped = 0
    for name in sorted(os.listdir(src_dir)):
        stem, ext = os.path.splitext(name)
        src, dst = os.path.join(src_dir, name), os.path.join(out_dir, stem + ".webp")
        if os.path.exists(dst) and os.path.getmtime(dst) >= os.path.getmtime(src):
            skipped += 1
            continue
        ext = ext.lower()
        if ext == ".pdf":
            import pymupdf

            page = pymupdf.open(src)[0]
            pix = page.get_pixmap(dpi=150)
            im = Image.frombytes("RGB", (pix.width, pix.height), pix.samples)
        elif ext in (".jpg", ".jpeg", ".png", ".webp"):
            im = ImageOps.exif_transpose(Image.open(src)).convert("RGB")
        else:
            continue
        im.thumbnail((MAX_EDGE, MAX_EDGE))
        im.save(dst, "WEBP", quality=80, method=6)
        made += 1
        print(f"{name} -> {os.path.getsize(dst) // 1024} KB")
    print(f"完成：新做 {made}、跳過 {skipped}")


if __name__ == "__main__":
    main()
