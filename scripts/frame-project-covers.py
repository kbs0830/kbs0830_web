"""作品卡片封面產生器（2026-11-29）。

把截圖裁成 16:9，做成 1376×774 圓角小視窗（髮絲邊＋柔和陰影），放在透明 1600×900 畫布中間。
透明留白在網頁上會露出卡片的 bg-(--surface)，淺色／深色模式各自是對的底色；所有作品同一個視窗大小，
白底、黑底、漸層底的截圖排在一起才不會花。

用法：python3 scripts/frame-project-covers.py <原圖資料夾> <輸出資料夾> [slug ...]
  原圖：commit 77d121a 的 public/image/projects/*.jpg（`git archive 77d121a public/image/projects | tar -x -C <暫存>`）
  kbs0830-web 用的是重截的 Hero（2026-12-08 首頁改版後重拍）：正式站 1440×810（16:9）、deviceScaleFactor 1、淺色、reducedMotion reduce、等打字效果跑完再拍，
  路徑用環境變數 HERO_PNG 傳進來。
輸出放 public/image/projects/cover/<slug>.webp；換圖記得換檔名（next/image 跟 Cloudflare 會快取舊網址）。
"""
import sys, os
from PIL import Image, ImageDraw, ImageFilter
SRC, OUT = sys.argv[1], sys.argv[2]
CW, CH = 1600, 900
WW, WH = 1376, 774          # 視窗 16:9，左右各留 112、上下各留 63
R = 14
def frame(name, slug, box=None, pad=None, bg=None):
    im = Image.open(name if os.path.isabs(name) else os.path.join(SRC, name)).convert("RGB")
    if box: im = im.crop(box)
    if pad is not None:  # 整張放進 16:9，用原圖底色補邊（示意圖／封面用，不裁內容）
        bg = bg or im.getpixel((2, 2)); w, h = im.size
        tw, th = (w, round(w * 9 / 16)) if w / h > 16 / 9 else (round(h * 16 / 9), h)
        tw, th = round(tw * (1 + pad)), round(th * (1 + pad))
        c = Image.new("RGB", (tw, th), bg); c.paste(im, ((tw - w) // 2, (th - h) // 2)); im = c
    w, h = im.size
    assert abs(w / h - 16 / 9) < 0.03, (slug, w, h, w / h)
    im = im.resize((WW, WH), Image.LANCZOS)
    canvas = Image.new("RGBA", (CW, CH), (0, 0, 0, 0))
    x0, y0 = (CW - WW) // 2, (CH - WH) // 2
    # 柔和陰影（深色底上幾乎看不見，沒關係）
    sh = Image.new("RGBA", (CW, CH), (0, 0, 0, 0))
    ImageDraw.Draw(sh).rounded_rectangle((x0, y0 + 10, x0 + WW, y0 + WH + 10), R, fill=(20, 18, 15, 40))
    canvas = Image.alpha_composite(canvas, sh.filter(ImageFilter.GaussianBlur(18)))
    mask = Image.new("L", (WW, WH), 0); ImageDraw.Draw(mask).rounded_rectangle((0, 0, WW - 1, WH - 1), R, fill=255)
    win = im.convert("RGBA"); win.putalpha(mask)
    canvas.alpha_composite(win, (x0, y0))
    # 髮絲邊：半透明中灰，白圖在淺底、黑圖在深底都分得開
    ImageDraw.Draw(canvas).rounded_rectangle((x0, y0, x0 + WW - 1, y0 + WH - 1), R, outline=(128, 124, 118, 70), width=2)
    os.makedirs(OUT, exist_ok=True)
    canvas.save(os.path.join(OUT, slug + ".webp"), "WEBP", quality=88, method=6)
    print(slug, os.path.getsize(os.path.join(OUT, slug + ".webp")) // 1024, "KB")

jobs = {
  "foodlens-advisor":   dict(name="foodlens-advisor.jpg",   box=(372, 26, 1222, 504)),
  "ticketing-system":   dict(name="ticketing-system.jpg",   box=(186, 92, 1414, 783)),
  "yen-rate-analyzer":  dict(name="yen-rate-analyzer.jpg",  box=(0, 0, 1600, 900)),
  "expense-tracker":    dict(name="expense-tracker.jpg",    box=(0, 0, 1100, 619)),
  "lukou-pailei":       dict(name="lukou-pailei.jpg",       box=(0, 50, 1600, 950)),
  "sql-analysis":       dict(name="sql-analysis.jpg",       box=(0, 0, 1600, 900)),
  "aqi-classification": dict(name="aqi-classification.jpg", pad=0.02),
  "churn-preprocessing":dict(name="churn-preprocessing.jpg",pad=0.02),
  "ma-backtest":        dict(name="ma-backtest.jpg",        pad=0.0),
  "school":             dict(name="school.jpg",             pad=0.0),
  "vocational-records": dict(name="vocational-records.jpg", pad=0.0),
  "fr24-receiver":      dict(name="fr24-receiver.jpg",      pad=0.0, bg=(250, 250, 248)),
  "auto-following-robot": dict(name="auto-following-robot.jpg", box=(100, 730, 1800, 1686)),
  "kbs0830-web":        dict(name=os.environ.get("HERO_PNG", "kbs0830-web-hero.png")),
  "election-map":      dict(name="election-map.png", box=(0, 0, 1600, 900)),   # 2026-11-29：/tools/election-map 桌機 1600×900 截圖
  "signalforge":       dict(name="signalforge.png", box=(0, 0, 1600, 900)),    # 2026-12-17：https://traffic.kbs0830.com 首頁 1600×900 截圖（智慧配時、離峰、改善後）
}
only = sys.argv[3:] 
for slug, j in jobs.items():
    if only and slug not in only: continue
    frame(j["name"], slug, j.get("box"), j.get("pad"), j.get("bg"))
