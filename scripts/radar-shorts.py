#!/usr/bin/env python3
"""雷達 Shorts 產生器（YouTube Shorts，直式 1080x1920，動畫＋AI 配音）：每 3 天一支，主題輪流換。

主題模板（TEMPLATES，順序就是輪替順序；每次跑自動挑下一個，資料不夠就跳下一個，狀態在 <輸出根目錄>/rotation.json）：
  summary 三天總結／airlines 航空公司排行／rhythm 一天的節奏／rare 稀有與寬體機／records 紀錄榜／routes 往來城市
資料：data/radar.json（每日統計）、data/radar-csv/YYYY-MM-DD-flights.csv（逐架次，紀錄榜與航線用，累積天數不夠就跳過）。
旁白用固定模板組，不呼叫 LLM，所以數字不會被編。配音：edge-tts（只送出「公開統計數字的句子」）。
畫面：Pillow 逐格畫。合成：ffmpeg（imageio-ffmpeg 內附）。
輸出：<輸出根目錄>/<結束日>-<模板>/ → video.mp4、cover.png、meta.txt（標題／說明／標籤）、script.txt（旁白稿）；
同一天重跑不會覆蓋（資料夾名後面加 -2、-3）。資料是 0 架（雷達斷線）時不產生：印「略過：原因」、結束碼 3。

隱私：只用統計與逐架次的「機型、航空公司、速度、時間、起降城市彙總」。不畫地圖、不寫接收器位置、距離、涵蓋範圍、最低高度、行政區；
位置最多寫「高雄小港機場周邊」（見 CLAUDE.md 與 memory「自家雷達的位置隱私」）。

用法：python3 scripts/radar-shorts.py [--days 3] [--template NAME] [--data-dir DIR] [--out-root DIR] [--voice …] [--no-audio]
  --template 指定模板（不動輪替狀態）；--data-dir 資料根目錄（預設專案 data/）；--out-root 輸出根目錄（預設 <data-dir>/radar-video）。
聲音可換（edge-tts，實測可用）：zh-CN-YunjianNeural（男，激昂播報，預設）、zh-CN-YunxiNeural（男）、zh-CN-XiaoxiaoNeural（女）、zh-TW-HsiaoChenNeural／HsiaoYuNeural（女，台灣腔）；zh-TW-YunJheNeural 2026-11-29 收不到音訊
依賴：pip install --user edge-tts imageio-ffmpeg Pillow
"""
import argparse
import asyncio
import csv
import json
import math
import re
import subprocess
import sys
from collections import Counter
from datetime import date, timedelta
from functools import lru_cache
from pathlib import Path

from PIL import Image, ImageColor, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
W, H = 1080, 1920
FPS = 30
BG, SURFACE, TEXT, MUTED, ACCENT = "#fafaf8", "#f0ede8", "#1a1a1a", "#6b6b6b", "#2d5a8e"
FONT_REG, FONT_BOLD = "C:/Windows/Fonts/msjh.ttc", "C:/Windows/Fonts/msjhbd.ttc"

AIRLINES = {
    "CAL": "中華航空", "EVA": "長榮航空", "TTW": "台灣虎航", "SJX": "星宇航空", "UIA": "立榮航空",
    "MDA": "華信航空", "AIQ": "亞洲航空", "HVN": "越南航空", "VJC": "越捷航空", "CPA": "國泰航空",
    "KAL": "大韓航空", "AAR": "韓亞航空", "JAL": "日本航空", "ANA": "全日空", "APJ": "樂桃航空",
    "JJP": "捷星日本", "CEB": "宿霧太平洋", "PAL": "菲律賓航空", "SIA": "新加坡航空",
    "CSN": "中國南方航空", "CES": "中國東方航空", "UPS": "UPS 貨運", "FDX": "聯邦快遞", "THA": "泰國航空",
    "TWB": "德威航空", "HKE": "香港快運", "UAL": "聯合航空", "CXA": "廈門航空", "AMU": "澳門航空",
}
TYPES = {
    "A321": "A321", "A21N": "A321neo", "A320": "A320", "A20N": "A320neo", "A332": "A330-200", "A333": "A330-300",
    "A339": "A330-900", "A359": "A350-900", "B738": "737-800", "B38M": "737 MAX 8", "B77W": "777-300ER",
    "B772": "777-200", "B77L": "777 貨機", "B744": "747-400", "B748": "747-8", "B789": "787-9", "B78X": "787-10",
    "B788": "787-8", "AT76": "ATR 72-600", "B773": "777-300",
}
# 比較少見、值得點名的機型（寬體、四發、貨機等）
NOTABLE = {"B744", "B748", "A388", "A359", "A35K", "B78X", "B77L", "B772", "B773", "A339", "B788", "C17", "P3"}


@lru_cache(maxsize=None)
def font(size, bold=False):
    return ImageFont.truetype(FONT_BOLD if bold else FONT_REG, size)


def spoken_code(code):
    """機型代碼念成『A 三二一』，避免 TTS 念成三百二十一。"""
    digits = "零一二三四五六七八九"
    return re.sub(r"\d", lambda m: digits[int(m.group())], code)


def type_label(code):
    return TYPES.get(code, code)


SPOKEN = {"GL6T": "Global 六千", "GL5T": "Global 五千", "E35L": "Legacy 六百", "CL65": "Challenger 六五零", "E55P": "Phenom 三百", "A169": "A W 一六九"}


def type_spoken(code):
    if code in SPOKEN:
        return SPOKEN[code]
    return spoken_code(info(code)[0]).replace("-", " ").replace("neo", " neo")


def airline_label(code):
    return AIRLINES.get(code.strip(), code)


# ---------- 資料 ----------
def load_window(data_dir, n_days):
    """最近 n_days 天（不含今天；接收器離線的日子 unique==0 也不算）的統計＋逐架次列。"""
    data = json.loads((data_dir / "radar.json").read_text(encoding="utf-8"))
    days = data["days"]
    today = date.today().isoformat()  # 今天還沒結束，數字不完整，不算
    keys = [k for k in sorted(days) if days[k].get("unique", 0) > 0 and k < today][-n_days:]
    types, airlines = Counter(), Counter()
    for k in keys:
        types.update(days[k].get("types", {}))
        airlines.update(days[k].get("airlines", {}))
    return {"keys": keys, "days": days, "types": types, "airlines": airlines, "dex": data.get("dex", {}),
            "flights": load_flights(data_dir, keys), "total": sum(days[k]["unique"] for k in keys)}


def load_flights(data_dir, keys):
    """逐架次 CSV；檔案還沒累積到的日子就是空的。"""
    rows = []
    for k in keys:
        f = data_dir / "radar-csv" / f"{k}-flights.csv"
        if not f.exists():
            continue
        with f.open(encoding="utf-8-sig", newline="") as fh:
            rows += list(csv.DictReader(fh))
    return rows


def md(k):
    return f"{int(k[5:7])}/{int(k[8:10])}"


def md_spoken(k):
    return f"{int(k[5:7])}月{int(k[8:10])}日"


# ---------- 動畫工具 ----------
def ease(x):
    x = max(0.0, min(1.0, x))
    return 1 - (1 - x) ** 3


def prog(t, start, dur):
    return ease((t - start) / dur)


def back(t, start, dur):
    """衝過頭再彈回來（overshoot），有彈性的出場。"""
    x = max(0.0, min(1.0, (t - start) / dur))
    c1 = 2.2
    return 1 + (c1 + 1) * (x - 1) ** 3 + c1 * (x - 1) ** 2


# 背景飛過的小飛機：(y, 速度, 起點偏移, 拖尾長度)，固定值所以每次重畫一樣
PLANES = [(560, 340, 0, 110), (860, 260, 410, 80), (1180, 420, 770, 140), (1420, 300, 190, 90), (1640, 380, 600, 120), (420, 230, 880, 70)]


def planes(d, t):
    for y, v, off, tail in PLANES:
        x = (off + t * v) % (W + 400) - 200
        d.line([x - tail, y + tail * 0.18, x, y], fill=SURFACE, width=4)
        d.polygon([(x, y), (x - 18, y - 8), (x - 14, y), (x - 18, y + 8)], fill=mix(BG, ACCENT, 0.35))


def wipe(im, t):
    """每張畫面開頭一道藍色橫掃轉場（約 0.2 秒）。"""
    p = t / 0.28
    if 0 <= p < 1:
        ImageDraw.Draw(im).rectangle([int(W * max(0.0, (p - 0.5) * 2)), 0, int(W * min(1.0, p * 2)), H], fill=ACCENT)
    return im


@lru_cache(maxsize=None)
def rgb(c):
    return ImageColor.getrgb(c)


def mix(c1, c2, a):
    p, q = rgb(c1), rgb(c2)
    return tuple(int(p[i] + (q[i] - p[i]) * a) for i in range(3))


def text_in(d, x, y, txt, f, fill, t, start, anchor="la", rise=50, dur=0.3):
    """文字從下方淡入滑上來。"""
    a = prog(t, start, dur)
    if a > 0:
        d.text((x, y + rise * (1 - a)), txt, font=f, fill=mix(BG, fill, a), anchor=anchor)


def count_up(v, t, start, dur=0.7):
    return int(round(v * prog(t, start, dur)))


def frame(t, gt, gtotal, title, sub=None):
    """共用外框：頂端進度條、旋轉雷達掃描、標題滑入、網址。"""
    im = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(im)
    planes(d, t)
    d.rectangle([0, 0, int(W * gt / gtotal), 10], fill=ACCENT)
    cx, cy, r = 900, 210, 70
    d.ellipse([cx - r, cy - r, cx + r, cy + r], outline=SURFACE, width=4)
    d.ellipse([cx - r // 2, cy - r // 2, cx + r // 2, cy + r // 2], outline=SURFACE, width=3)
    ang = t * 2 * math.pi * 0.9
    for k in range(12):  # 拖尾
        a = ang - k * 0.09
        d.line([cx, cy, cx + r * math.cos(a), cy + r * math.sin(a)], fill=mix(BG, ACCENT, 1 - k / 12), width=4)
    d.rectangle([80, 150, 80 + int(64 * prog(t, 0, 0.3)), 154], fill=ACCENT)
    text_in(d, 80, 190, title, font(76, True), TEXT, t, 0.05)
    if sub:
        text_in(d, 80, 300, sub, font(38), MUTED, t, 0.2)
    d.text((80, H - 120), "kbs0830.com/radar", font=font(38), fill=MUTED)
    return im, d


# ---------- 各張畫面（回傳 draw(t, gt, gtotal)）----------
LOGO_DIR = ROOT / "assets" / "airline-logos"  # CAL.png、EVA.png…，用 scripts/fetch-airline-logos.py 下載，也可以自己放

# 機型代碼 → 顯示名稱、分類（圖鑑新機型要能講得出「這是什麼」；沒列到的就顯示代碼、不寫分類）
INFO = {
    "B763": ("767-300", "客機"), "B739": ("737-900", "客機"), "E190": ("E190", "客機"), "F50": ("Fokker 50", "螺旋槳客機"),
    "A169": ("AW169", "直升機"), "GL6T": ("Global 6000", "公務機"), "GL5T": ("Global 5000", "公務機"),
    "E35L": ("Legacy 600", "公務機"), "CL65": ("Challenger 650", "公務機"), "E55P": ("Phenom 300", "公務機"),
    "FA7X": ("Falcon 7X", "公務機"), "GLEX": ("Global Express", "公務機"), "P3": ("P-3", "軍用巡邏機"),
    "B360": ("Beech 360", "螺旋槳機"), "DHC6": ("Twin Otter", "螺旋槳機"),
}
# 挑「最稀奇」的優先順序：直升機 > 軍用 > 公務機 > 螺旋槳 > 其他
KIND_RANK = {"直升機": 0, "軍用巡邏機": 1, "公務機": 2, "螺旋槳客機": 3, "螺旋槳機": 3}


def info(code):
    return INFO.get(code) or (TYPES.get(code, code), "")


def plane_kind(code):
    """依機型分剪影：窄體、寬體、四發、螺旋槳、公務機、直升機。"""
    kind = info(code)[1]
    if kind == "直升機":
        return "heli"
    if kind == "公務機":
        return "biz"
    if code in ("B744", "B748", "A388"):
        return "quad"
    if "螺旋槳" in kind or code in ("AT76", "DHC6", "B360", "P3"):
        return "prop"
    if code.startswith(("A33", "A34", "A35", "B77", "B78", "B76")):
        return "wide"
    return "narrow"


def draw_plane(d, cx, cy, s, kind, fill, t=0.0):
    """俯視飛機剪影（機頭朝上），s 是機身全長。自己畫的，不是任何機型的官方圖。"""
    if kind == "heli":
        d.ellipse([cx - s * 0.11, cy - s * 0.2, cx + s * 0.11, cy + s * 0.1], fill=fill)
        d.rectangle([cx - s * 0.025, cy + s * 0.08, cx + s * 0.025, cy + s * 0.5], fill=fill)
        d.polygon([(cx - s * 0.1, cy + s * 0.5), (cx + s * 0.1, cy + s * 0.5), (cx, cy + s * 0.42)], fill=fill)
        for k in range(2):  # 旋翼一直在轉
            a = t * 14 + k * math.pi / 2
            d.line([cx - s * 0.36 * math.cos(a), cy - s * 0.05 - s * 0.36 * math.sin(a),
                    cx + s * 0.36 * math.cos(a), cy - s * 0.05 + s * 0.36 * math.sin(a)], fill=fill, width=max(2, int(s * 0.016)))
        return
    span = {"narrow": 0.40, "wide": 0.50, "quad": 0.50, "prop": 0.52, "biz": 0.30}[kind]
    sweep = 0.05 if kind == "prop" else 0.20
    fw = 0.06 if kind in ("wide", "quad") else 0.045
    d.rounded_rectangle([cx - s * fw, cy - s * 0.5, cx + s * fw, cy + s * 0.5], radius=int(s * fw), fill=fill)
    for sg in (-1, 1):
        d.polygon([(cx + sg * s * 0.04, cy - s * 0.06), (cx + sg * s * span, cy - s * 0.06 + s * sweep),
                   (cx + sg * s * span, cy - s * 0.06 + s * (sweep + 0.07)), (cx + sg * s * 0.04, cy + s * 0.08)], fill=fill)
        d.polygon([(cx + sg * s * 0.03, cy + s * 0.38), (cx + sg * s * 0.19, cy + s * 0.50),
                   (cx + sg * s * 0.19, cy + s * 0.54), (cx + sg * s * 0.03, cy + s * 0.47)], fill=fill)
        if kind == "biz":  # 公務機：發動機在機尾兩側
            d.rounded_rectangle([cx + sg * s * 0.09 - s * 0.03, cy + s * 0.28, cx + sg * s * 0.09 + s * 0.03, cy + s * 0.44], radius=int(s * 0.03), fill=fill)
            continue
        for f in ((0.45, 0.75) if kind == "quad" else (0.5,)):
            ex = cx + sg * s * (0.04 + f * (span - 0.04))
            ey = cy - s * 0.06 + s * sweep * f
            d.rounded_rectangle([ex - s * 0.035, ey - s * 0.07, ex + s * 0.035, ey + s * 0.05], radius=int(s * 0.03), fill=fill)


def draw_badge(im, d, x, y, size, code):
    """航空公司 LOGO 牌：白底圓角卡片＋官方 LOGO（assets/airline-logos/<代碼>.png，由 fetch-airline-logos.py 下載）。
    沒有 LOGO 檔的小公司只放灰底代碼，不用顏色冒充品牌。回傳卡片寬度。"""
    w = int(size * 2.9)
    f = LOGO_DIR / f"{code}.png"
    if f.exists():
        d.rounded_rectangle([x, y, x + w, y + size], radius=size // 6, fill="#ffffff", outline=SURFACE, width=3)
        logo = Image.open(f).convert("RGBA")
        logo.thumbnail((w - 28, size - 24))
        im.paste(logo, (x + (w - logo.width) // 2, y + (size - logo.height) // 2), logo)
    else:
        d.rounded_rectangle([x, y, x + w, y + size], radius=size // 6, fill=SURFACE)
        d.text((x + w / 2, y + size / 2), code[:3], font=font(int(size * 0.4), True), fill=MUTED, anchor="mm")
    return w


def pings(d, t, start):
    """從雷達圖示往外擴散的圈圈（數字到位時用）。"""
    for k in range(3):
        a = (t - start - k * 0.18) / 0.7
        if 0 < a < 1:
            r = 70 + 260 * ease(a)
            d.ellipse([900 - r, 210 - r, 900 + r, 210 + r], outline=mix(BG, ACCENT, 1 - a), width=4)


def slide_hook(n, big_label, sub, title="雷達圖鑑更新"):
    """開場：一個大數字。"""
    def draw(t, gt, gtotal):
        im, d = frame(t, gt, gtotal, title)
        text_in(d, 80, 330, sub, font(48, True), MUTED, t, 0.1)
        s = max(0.01, back(t, 0.1, 0.6))
        d.text((80, 640), str(count_up(n, t, 0.1, 0.7)), font=font(int(560 * min(s, 1.15)), True), fill=ACCENT)
        text_in(d, 80, 1250, big_label, font(130, True), TEXT, t, 0.7, rise=90, dur=0.35)
        pings(d, t, 0.9)
        return im
    return draw


def slide_spot(code, label, kind, first_md, note):
    """主角：這週最稀奇的一種。大剪影彈出＋名稱＋分類＋首次日期。"""
    def draw(t, gt, gtotal):
        im, d = frame(t, gt, gtotal, "最稀奇的一種")
        s = max(0.0, back(t, 0.05, 0.55))
        if s > 0.02:
            draw_plane(d, W / 2, 800, int(560 * s), plane_kind(code), ACCENT, t)
        text_in(d, W / 2, 1200, label, font(120, True), TEXT, t, 0.5, anchor="ma", rise=80)
        if kind:
            text_in(d, W / 2, 1360, kind, font(64, True), ACCENT, t, 0.7, anchor="ma")
        text_in(d, W / 2, 1460, note or f"{first_md} 首次抓到", font(46), MUTED, t, 0.9, anchor="ma")
        return im
    return draw


def slide_newlist(rows):
    """其他新機型：剪影＋名稱＋分類＋日期，逐列滑進來。rows: [(code, label, kind, date)]"""
    def draw(t, gt, gtotal):
        im, d = frame(t, gt, gtotal, "還有這些")
        y = 440
        for i, (code, label, kind, dt) in enumerate(rows):
            st = 0.08 + i * 0.12
            a = prog(t, st, 0.3)
            if a > 0:
                slide = 140 * (1 - max(0.0, back(t, st, 0.4)))
                draw_plane(d, 120 - slide, y + 36, 84, plane_kind(code), mix(BG, ACCENT, a), t)
                d.text((220 - slide, y - 6), label, font=font(54, True), fill=mix(BG, TEXT, a))
                d.text((220 - slide, y + 66), kind or "", font=font(34), fill=mix(BG, MUTED, a))
                d.text((W - 80 + slide, y + 6), dt, font=font(44), fill=mix(BG, MUTED, a), anchor="ra")
                d.rectangle([80, y + 135, 80 + int((W - 160) * prog(t, st + 0.05, 0.5)), y + 139], fill=SURFACE)
            y += 215
        return im
    return draw


def slide_ranking(title, rows, icon):
    """rows: [(label, count, code)]；icon: 'plane' 或 'badge'。"""
    top = max(c for _, c, _ in rows)

    def draw(t, gt, gtotal):
        im, d = frame(t, gt, gtotal, title)
        y = 440
        for i, (label, c, code) in enumerate(rows):
            st = 0.08 + i * 0.1
            a = prog(t, st, 0.3)
            col = ACCENT if i == 0 else TEXT
            if a > 0:
                slide = 140 * (1 - max(0.0, back(t, st, 0.4)))
                lx = (150 if icon == "dot" else 200) - slide
                if icon == "dot":
                    d.ellipse([84 - slide, y + 18, 124 - slide, y + 58], fill=mix(BG, ACCENT if i == 0 else MUTED, a))
                elif icon == "plane":
                    draw_plane(d, 80 + 40 - slide, y + 30, 80, plane_kind(code), mix(BG, ACCENT if i == 0 else MUTED, a))
                else:
                    lx = 80 + draw_badge(im, d, int(80 - slide), y - 12, 84, code) + 25 - slide
                d.text((lx, y), label, font=font(56, True), fill=mix(BG, TEXT, a))
                d.text((W - 80 + slide, y), str(count_up(c, t, st, 0.5)), font=font(56, True), fill=mix(BG, col, a), anchor="ra")
                bw = int((W - 160) * c / top * max(0.0, back(t, st + 0.05, 0.5)))
                pulse = i == 0 and t > 0.8 and int((t - 0.8) * 5) % 2 == 0
                d.rectangle([80, y + 95, 80 + bw, y + 117], fill=(TEXT if pulse else ACCENT) if i == 0 else SURFACE)
            y += 235
        return im
    return draw


def slide_final(title, total, unit, note):
    """結尾：一個總數字＋即時雷達網址（不拉訂閱）。"""
    def draw(t, gt, gtotal):
        im, d = frame(t, gt, gtotal, title)
        s = max(0.01, back(t, 0.05, 0.55))
        d.text((80, 480), str(count_up(total, t, 0.05, 0.7)), font=font(int(380 * min(s, 1.12)), True), fill=ACCENT)
        text_in(d, 80, 900, unit, font(110, True), TEXT, t, 0.5, rise=80)
        text_in(d, 80, 1060, note, font(52), MUTED, t, 0.7)
        text_in(d, 80, 1330, "即時雷達", font(52), MUTED, t, 0.9)
        text_in(d, 80, 1410, "kbs0830.com/radar", font(80, True), ACCENT, t, 1.0)
        w = 880 * (0.55 + 0.45 * (0.5 + 0.5 * math.sin(t * 6)))
        d.rectangle([80, 1520, 80 + int(w), 1526], fill=ACCENT)
        return im
    return draw


def slide_hours(vals, best_h):
    """一天的節奏：24 根長條（每小時天上同時最多幾架，幾天平均），最忙的一根用藍色。vals: 24 個 float 或 None。"""
    top = max(v for v in vals if v is not None) or 1

    def draw(t, gt, gtotal):
        im, d = frame(t, gt, gtotal, "一天的節奏", "每小時天上同時最多幾架（平均）")
        x0, base, hmax, bw, gap = 80, 1500, 820, 28, 11
        d.line([x0, base, W - 80, base], fill=SURFACE, width=4)
        for h in range(24):
            x = x0 + h * (bw + gap)
            v = vals[h]
            if v is not None:
                bh = int(hmax * v / top * max(0.0, back(t, 0.1 + h * 0.03, 0.5)))
                if bh > 0:
                    d.rectangle([x, base - bh, x + bw, base], fill=ACCENT if h == best_h else mix(BG, ACCENT, 0.3))
            if h % 6 == 0:
                d.text((x + bw // 2, base + 20), f"{h:02d}", font=font(36), fill=MUTED, anchor="ma")
        text_in(d, 80, 1640, f"最忙 {best_h:02d}:00，約 {vals[best_h]:.1f} 架", font(60, True), TEXT, t, 1.0)
        return im
    return draw


def slide_records(rows):
    """紀錄榜：每列一個紀錄。rows: [(標籤, 大字, 說明)]"""
    def draw(t, gt, gtotal):
        im, d = frame(t, gt, gtotal, "紀錄榜")
        y = 440
        for i, (lab, big, note) in enumerate(rows):
            st = 0.08 + i * 0.25
            a = prog(t, st, 0.35)
            if a > 0:
                slide = 160 * (1 - max(0.0, back(t, st, 0.45)))
                d.text((80 - slide, y), lab, font=font(48, True), fill=mix(BG, MUTED, a))
                d.text((80 - slide, y + 70), big, font=font(150, True), fill=mix(BG, ACCENT, a))
                d.text((80 - slide, y + 260), note, font=font(44), fill=mix(BG, TEXT, a))
                d.rectangle([80, y + 335, 80 + int((W - 160) * prog(t, st + 0.05, 0.5)), y + 339], fill=SURFACE)
            y += 440
        return im
    return draw


# ---------- 封面 ----------
def make_cover(kicker, sub, big, big_label, tag, bottom, path):
    """直式封面 1080x1920：藍底大字＋白底標語。數字都來自統計，標語不誇大。"""
    im = Image.new("RGB", (W, H), ACCENT)
    d = ImageDraw.Draw(im)
    for i, (x, y, sz, kind) in enumerate([(880, 330, 330, "wide"), (210, 1500, 260, "biz"), (900, 1560, 200, "heli"), (160, 700, 150, "narrow")]):
        draw_plane(d, x, y, sz, kind, mix(ACCENT, "#ffffff", 0.16 if i < 2 else 0.1))
    d.rectangle([80, 170, 80 + 110, 180], fill="#ffffff")
    d.text((80, 215), kicker, font=font(84, True), fill="#ffffff")
    d.text((80, 340), sub, font=font(70), fill=mix(ACCENT, "#ffffff", 0.8))
    big = str(big)
    sz = min(560, int(940 / (0.62 * max(1, len(big)))))  # 字多就縮小，不要超出畫面
    d.text((70, 560 + (560 - sz) // 2), big, font=font(sz, True), fill="#ffffff")
    d.text((80, 1190), big_label, font=font(170 if len(big_label) <= 6 else 120, True), fill="#ffffff")
    d.rounded_rectangle([80, 1420, 1000, 1600], radius=20, fill="#ffffff")
    d.text((540, 1510), tag, font=font(72 if len(tag) <= 12 else 56, True), fill=ACCENT, anchor="mm")
    d.text((80, 1700), bottom, font=font(56), fill=mix(ACCENT, "#ffffff", 0.85))
    im.save(path)


# ---------- 模板 ----------
RATE, PITCH = "+18%", "+3Hz"
LIVE_URL = "https://www.youtube.com/channel/UC6-bs8uaBaugLxMIdsN203Q/live"  # 同 src/lib/site/site.ts 的 RADAR_LIVE_URL
CITY = {
    "TPE": "桃園", "TSA": "台北松山", "RMQ": "台中", "TNN": "台南", "CYI": "嘉義", "HUN": "花蓮", "TTT": "台東", "MZG": "澎湖", "KNH": "金門",
    "LZN": "南竿", "MFK": "北竿", "HKG": "香港", "MFM": "澳門", "NRT": "東京成田", "HND": "東京羽田", "KIX": "大阪", "NGO": "名古屋",
    "FUK": "福岡", "OKA": "那霸", "CTS": "札幌", "ICN": "首爾", "GMP": "首爾金浦", "PUS": "釜山", "BKK": "曼谷", "DMK": "曼谷廊曼",
    "HKT": "普吉", "CNX": "清邁", "SIN": "新加坡", "KUL": "吉隆坡", "SGN": "胡志明市", "HAN": "河內", "DAD": "峴港", "CXR": "芽莊",
    "MNL": "馬尼拉", "CRK": "克拉克", "CEB": "宿霧", "PVG": "上海浦東", "SHA": "上海虹橋", "PEK": "北京", "CAN": "廣州", "SZX": "深圳",
    "XMN": "廈門", "HGH": "杭州", "NKG": "南京", "WUH": "武漢", "CGO": "鄭州", "CKG": "重慶", "CTU": "成都", "DPS": "峇里島", "CGK": "雅加達",
    "PNH": "金邊", "REP": "暹粒", "SFO": "舊金山", "LAX": "洛杉磯", "SEA": "西雅圖",
}


def dw_of(w):
    n = len(w["keys"])
    return {1: "一天", 2: "兩天", 3: "三天"}.get(n, f"{n}天")


def span_of(w):
    k = w["keys"]
    return md(k[0]) if len(k) == 1 else f"{md(k[0])} – {md(k[-1])}"


def kind_text(code):
    k = info(code)[1]
    return k or {"wide": "寬體客機", "quad": "四發客機"}.get(plane_kind(code), "客機")


def hour_spoken(h):
    if h == 0:
        return "午夜十二點"
    if h < 12:
        return f"上午{h}點"
    if h == 12:
        return "中午十二點"
    return f"{'下午' if h < 18 else '晚上'}{h - 12}點"


def pick_title(titles, history):
    """挑第一個沒用過的標題；全用過就在最後一個後面加日期。"""
    for t in titles:
        if t not in history:
            return t
    return f"{titles[0]}（{date.today().month}/{date.today().day}）"


def make_desc(intro, tags):
    return (f"{intro}\n\n即時雷達：https://kbs0830.com/radar\n24 小時直播：{LIVE_URL}\n"
            "想自己架一台？教學：https://kbs0830.com/blog/diy-adsb-receiver-raspberry-pi-rtl-sdr\n"
            "接收器怎麼做的：https://kbs0830.com/projects/fr24-receiver\n\n"
            "旁白為 AI 合成語音；數字來自高雄小港機場周邊的自架接收器統計。航空公司標誌為各公司所有，僅用於標示。\n"
            + " ".join(tags + ["#Shorts"]))


def S(draw, text):
    return (draw, text, RATE, PITCH)


def tpl_summary(w):
    keys, days, types, airlines, dex = w["keys"], w["days"], w["types"], w["airlines"], w["dex"]
    if not types or not airlines:
        return None, "沒有機型或航空公司資料"
    dw, total = dw_of(w), w["total"]
    best = max(keys, key=lambda k: days[k]["unique"])
    best_n = days[best]["unique"]
    top_air = airlines.most_common(5)
    a1 = top_air[0]
    baseline = min(v["first"] for v in dex.values()) if dex else keys[0]
    new = sorted(((c, v["first"]) for c, v in dex.items() if baseline < v["first"] and keys[0] <= v["first"] <= keys[-1]),
                 key=lambda a: (KIND_RANK.get(info(a[0])[1], 9), a[1]))
    if new:
        spot_code, spot_first = new[0]
        others, note = new[1:5], None
    else:  # 沒有新機型就改講這幾天最少見的一種
        rare = sorted(((c, n) for c, n in types.items() if n <= 3), key=lambda a: (KIND_RANK.get(info(a[0])[1], 9), a[1]))
        spot_code = rare[0][0] if rare else types.most_common(1)[0][0]
        spot_first = keys[0]
        note = f"{dw}只出現 {types.get(spot_code, 0)} 次"
        others = [(c, keys[0]) for c, _ in rare[1:5]]
    label, kind = info(spot_code)
    n = len(new) or len(others) + 1
    n_label = "種新機型" if new else "種少見機型"
    spot_kind = kind_text(spot_code)
    slides = [
        S(slide_hook(n, n_label, f"{span_of(w)}，首次被抓到" if new else span_of(w)),
          f"這{dw}，雷達圖鑑新增{n}種機型！" if new else f"這{dw}，抓到{n}種少見機型！"),
        S(slide_spot(spot_code, label, kind, md(spot_first), note),
          f"最稀奇的，{type_spoken(spot_code)}，{spot_kind}！" + (f"{md_spoken(spot_first)}第一次抓到！" if new else f"{dw}只出現{types.get(spot_code, 0)}次！")),
    ]
    if others:
        rows = [(c, info(c)[0], info(c)[1], md(f)) for c, f in others]
        slides.append(S(slide_newlist(rows), f"還有，{'、'.join(type_spoken(c) for c, _ in others[:3])}！"))
    slides.append(S(slide_ranking("航空公司", [(airline_label(c), n_, c.strip()) for c, n_ in top_air], "badge"),
                    f"航空公司，{airline_label(a1[0])}最多，{a1[1]}架次！" + (f"{airline_label(top_air[1][0])}第二，{top_air[1][1]}架次！" if len(top_air) > 1 else "")))
    slides.append(S(slide_final(f"{dw}合計", total, "架次", f"最忙 {md(best)}，{best_n} 架"), f"{dw}共{total}架次！即時雷達，連結在說明欄。"))
    spot_full = f"{label}{kind}"
    titles = ([f"我自製的雷達，{dw}新抓到 {n} 種機型！最稀奇的是{spot_full}", f"雷達圖鑑 +{n}：連{spot_full}都被我抓到了", f"自架雷達{dw} {total} 架次，還抓到{spot_full}"] if new else
              [f"我自製的雷達，{dw}抓到 {total} 架飛機！最少見的是{spot_full}", f"自架雷達{dw} {total} 架次，最忙那天 {best_n} 架", f"雷達實測：{airline_label(a1[0])}最多（{a1[1]} 架次）"])
    intro = (f"我家自架 ADS-B 雷達的{dw}統計：{md(keys[0])}–{md(keys[-1])} 共 {total} 架次。\n"
             + (("圖鑑新增：" + "、".join(f"{info(c)[0]}{info(c)[1]}" for c, _ in new) + "\n") if new else "")
             + f"最常見航空公司 {airline_label(a1[0])}。")
    return dict(slides=slides, titles=titles, tags=["#ADS-B", "#飛機", "#雷達", "#航空"], intro=intro,
                cover=("我自己組的雷達", f"圖鑑這{dw}新增" if new else f"這{dw}少見機型", n, n_label, f"最稀奇：{spot_full}", f"{dw}共 {total} 架次")), None


def tpl_airlines(w):
    airlines, total = w["airlines"], w["total"]
    if len(airlines) < 4:
        return None, "航空公司少於 4 家"
    dw = dw_of(w)
    top = airlines.most_common(5)
    share = round(100 * sum(n for _, n in top[:3]) / sum(airlines.values()))
    (c1, n1), (c2, n2), (c3, n3) = top[:3]
    slides = [
        S(slide_hook(len(airlines), "家航空公司", span_of(w), "航空公司"), f"{dw}內，天上飛過{len(airlines)}家航空公司！"),
        S(slide_ranking("航空公司排行", [(airline_label(c), n, c.strip()) for c, n in top], "badge"),
          f"第一名，{airline_label(c1)}，{n1}架次！第二名，{airline_label(c2)}，{n2}架次！第三名，{airline_label(c3)}，{n3}架次！"),
        S(slide_final("前三名占", share, "%", "有航空公司代碼的架次中"), f"前三名就占了百分之{share}！即時雷達，連結在說明欄。"),
    ]
    titles = [f"雷達實測：{dw}內 {len(airlines)} 家航空公司，{airline_label(c1)}稱霸（{n1} 架次）",
              f"誰飛最多？自架雷達{dw}排行：{airline_label(c1)}、{airline_label(c2)}、{airline_label(c3)}",
              f"前三名航空公司占了 {share}%｜自架雷達{dw}統計"]
    intro = f"我家自架 ADS-B 雷達{dw}（{md(w['keys'][0])}–{md(w['keys'][-1])}）的航空公司排行：{airline_label(c1)} {n1}、{airline_label(c2)} {n2}、{airline_label(c3)} {n3} 架次。"
    return dict(slides=slides, titles=titles, tags=["#ADS-B", "#航空公司", "#飛機", "#雷達"], intro=intro,
                cover=("我自己組的雷達", f"{dw}航空公司排行", len(airlines), "家航空公司", f"第一名：{airline_label(c1)}", f"{dw}共 {total} 架次")), None


def tpl_rhythm(w):
    keys, days = w["keys"], w["days"]
    vals = []
    for h in range(24):
        xs = [days[k]["hourPeak"][h] for k in keys if len(days[k].get("hourPeak") or []) == 24 and days[k]["hourPeak"][h] is not None]
        vals.append(sum(xs) / len(xs) if xs else None)
    have = [v for v in vals if v is not None]
    if len(have) < 12 or max(have) < 1:
        return None, "每小時資料不到 12 個小時"
    dw = dw_of(w)
    best_h = max(range(24), key=lambda h: vals[h] if vals[h] is not None else -1)
    night = [v for v in vals[0:6] if v is not None]
    quiet = len(night) >= 3 and sum(night) / len(night) <= 0.35 * vals[best_h]
    avg = round(w["total"] / len(keys))
    text = f"一天的節奏。最忙是{hour_spoken(best_h)}，天上同時最多約{vals[best_h]:.0f}架。"
    if quiet:
        text += f"凌晨零點到五點，平均只有{sum(night) / len(night):.1f}架，因為小港機場夜間有宵禁。"
    slides = [S(slide_hours(vals, best_h), text),
              S(slide_final("一天平均", avg, "架次", f"{dw}共 {w['total']} 架次"), f"平均一天{avg}架次！即時雷達，連結在說明欄。")]
    titles = [f"飛機什麼時候最多？自架雷達實測一天的節奏：{best_h:02d}:00 最忙",
              f"一天 24 小時的天空：{best_h:02d}:00 最擠，半夜幾乎沒飛機" if quiet else f"一天 24 小時的天空：{best_h:02d}:00 最擠",
              f"自架雷達{dw}平均：一天 {avg} 架次，最忙在 {best_h:02d}:00"]
    intro = f"我家自架 ADS-B 雷達{dw}（{md(keys[0])}–{md(keys[-1])}）每小時天上同時最多幾架的平均：最忙是 {best_h:02d}:00，約 {vals[best_h]:.1f} 架。" + ("\n夜間小港機場有宵禁，凌晨很安靜。" if quiet else "")
    return dict(slides=slides, titles=titles, tags=["#ADS-B", "#飛機", "#雷達", "#小港機場"], intro=intro,
                cover=("我自己組的雷達", "一天的節奏", f"{best_h:02d}:00", "最忙時段", f"天上最多約 {vals[best_h]:.0f} 架", f"{dw}平均一天 {avg} 架次")), None


def is_special(c):
    return plane_kind(c) in ("wide", "quad", "heli", "biz") or c in NOTABLE or info(c)[1] in KIND_RANK


def tpl_rare(w):
    types = w["types"]
    sp = sorted(((c, n) for c, n in types.items() if is_special(c)), key=lambda a: -a[1])
    if len(sp) < 3:
        return None, "特別機型少於 3 種"
    dw = dw_of(w)
    total_sp = sum(n for _, n in sp)
    top = sp[:5]
    rarest = min(sp, key=lambda a: (KIND_RANK.get(info(a[0])[1], 9), a[1]))
    rc, rn = rarest
    slides = [
        S(slide_hook(len(sp), "種特別機型", span_of(w), "稀有與寬體機"), f"{dw}內，天上出現{len(sp)}種特別機型！寬體機、公務機、直升機都算！"),
        S(slide_ranking("特別的機型", [(info(c)[0], n, c) for c, n in top], "plane"),
          f"最多的是{type_spoken(top[0][0])}，{top[0][1]}架次！{type_spoken(top[1][0])}第二，{top[1][1]}架次！"),
        S(slide_spot(rc, info(rc)[0], kind_text(rc), md(w["keys"][0]), f"{dw}只出現 {rn} 次"),
          f"最少見的，{type_spoken(rc)}，{kind_text(rc)}，{dw}只出現{rn}次！"),
        S(slide_final("特別機型", total_sp, "架次", f"{dw}合計"), f"特別機型共{total_sp}架次！即時雷達，連結在說明欄。"),
    ]
    names = f"{info(top[0][0])[0]}、{info(top[1][0])[0]}"
    titles = [f"自架雷達{dw}抓到 {len(sp)} 種特別機型：{names}…", f"寬體機、公務機、直升機｜{dw}特別機型 {total_sp} 架次",
              f"最少見的是{info(rc)[0]}{kind_text(rc)}！自架雷達{dw}實測"]
    intro = f"我家自架 ADS-B 雷達{dw}（{md(w['keys'][0])}–{md(w['keys'][-1])}）收到的特別機型：" + "、".join(f"{info(c)[0]} {n}" for c, n in top) + " 架次。"
    return dict(slides=slides, titles=titles, tags=["#ADS-B", "#寬體機", "#波音", "#空中巴士", "#飛機"], intro=intro,
                cover=("我自己組的雷達", f"{dw}特別機型", len(sp), "種特別機型", f"最少見：{info(rc)[0]}", f"{dw}共 {total_sp} 架次")), None


def flight_rows(w):
    """逐架次裡可用的列：停留 ≥ 60 秒（排掉瞬間收到一次的雜訊）、有機型或呼號。"""
    out = []
    for r in w["flights"]:
        try:
            if int(r.get("duration_s") or 0) >= 60 and (r.get("aircraft_type") or r.get("callsign")) and r.get("first_seen"):
                out.append(r)
        except ValueError:
            continue
    return out


def who(r):
    al = AIRLINES.get((r.get("airline_icao") or "").strip()) or (r.get("airline_name") or "").strip()
    ty = type_label(r["aircraft_type"]) if r.get("aircraft_type") else ""
    return al, ty


def tpl_records(w):
    rows = flight_rows(w)
    if len(rows) < 30:
        return None, f"逐架次資料只有 {len(rows)} 列（要 30 列以上）"
    fast = [r for r in rows if r.get("max_gs_kt") and 100 <= int(r["max_gs_kt"]) <= 700]
    if not fast:
        return None, "沒有可用的地速資料"
    early = min(rows, key=lambda r: r["first_seen"][11:16])
    late = max(rows, key=lambda r: r["first_seen"][11:16])
    fr = max(fast, key=lambda r: int(r["max_gs_kt"]))
    kt = int(fr["max_gs_kt"])
    dw = dw_of(w)

    def desc(r, with_date):
        al, ty = who(r)
        d = f"{int(r['first_seen'][5:7])}/{int(r['first_seen'][8:10])}" if with_date else ""
        return " · ".join(x for x in (al, ty, d) if x) or "（未識別）"

    def spoken(r):
        al, ty = who(r)
        return "".join([al, "，" + (type_spoken(r["aircraft_type"]) if ty else "") if ty else ""]) or "未識別機型"

    et, lt = early["first_seen"][11:16], late["first_seen"][11:16]
    slides = [
        S(slide_hook(kt, "節 最快地速", span_of(w), "紀錄榜"), f"{dw}的紀錄榜！最快地速，{kt}節！"),
        S(slide_records([("最早一班", et, desc(early, True)), ("最晚一班", lt, desc(late, True)), ("最快地速", f"{kt} 節", desc(fr, True))]),
          f"最早一班，{int(et[:2])}點{int(et[3:])}分，{spoken(early)}。最晚一班，{int(lt[:2])}點{int(lt[3:])}分，{spoken(late)}。最快地速{kt}節，{spoken(fr)}。"),
        S(slide_final(f"{dw}合計", w["total"], "架次", "每一架都有紀錄"), f"{dw}共{w['total']}架次！即時雷達，連結在說明欄。"),
    ]
    titles = [f"自架雷達紀錄榜：最快地速 {kt} 節！最早 {et}、最晚 {lt}", f"{dw}內最快的一架飛了 {kt} 節（雷達實測）", f"雷達紀錄榜：誰最早起、誰最晚下班？"]
    intro = f"我家自架 ADS-B 雷達{dw}（{md(w['keys'][0])}–{md(w['keys'][-1])}）的紀錄：最早一班 {et}、最晚一班 {lt}、最快地速 {kt} 節（地速不是空速，會受風影響）。"
    return dict(slides=slides, titles=titles, tags=["#ADS-B", "#飛機", "#雷達", "#紀錄"], intro=intro,
                cover=("我自己組的雷達", f"{dw}紀錄榜", kt, "節 最快地速", f"最早 {et}・最晚 {lt}", f"{dw}共 {w['total']} 架次")), None


def tpl_routes(w):
    seen, cities = set(), Counter()
    for r in flight_rows(w):
        o, d = (r.get("origin_iata") or "").strip(), (r.get("destination_iata") or "").strip()
        if "KHH" not in (o, d) or o == d:
            continue
        key = (r.get("callsign"), r["first_seen"][:10]) if r.get("callsign") else None
        if key and key in seen:  # 跨整點被切成兩列的同一班
            continue
        seen.add(key)
        cities[d if o == "KHH" else o] += 1
    total = sum(cities.values())
    if total < 12 or len(cities) < 4:
        return None, f"有起降地的高雄航班只有 {total} 班、{len(cities)} 個城市（要 12 班、4 個城市以上）"
    dw = dw_of(w)
    top = cities.most_common(5)
    nm = lambda c: CITY.get(c, c)
    slides = [
        S(slide_hook(len(cities), "個城市", span_of(w), "往來城市"), f"{dw}內，有{len(cities)}個城市的飛機，飛來或飛去高雄！"),
        S(slide_ranking("往來城市", [(nm(c), n, c) for c, n in top], "dot"),
          f"最常往來，{nm(top[0][0])}，{top[0][1]}班！{nm(top[1][0])}，{top[1][1]}班！{nm(top[2][0])}，{top[2][1]}班！"),
        S(slide_final("往來高雄", total, "班", "雷達收到、有起降地的航班"), f"{dw}共收到{total}班往來高雄的航班！即時雷達，連結在說明欄。"),
    ]
    titles = [f"高雄的天空連到哪？自架雷達{dw}抓到 {len(cities)} 個往來城市", f"{nm(top[0][0])}、{nm(top[1][0])}、{nm(top[2][0])}｜高雄航班往來最多的城市",
              f"{dw} {total} 班往來高雄：第一名是{nm(top[0][0])}"]
    intro = f"我家自架 ADS-B 雷達{dw}（{md(w['keys'][0])}–{md(w['keys'][-1])}）收到的高雄航班，往來城市前幾名：" + "、".join(f"{nm(c)} {n}" for c, n in top) + " 班。"
    return dict(slides=slides, titles=titles, tags=["#ADS-B", "#高雄", "#航線", "#飛機"], intro=intro,
                cover=("我自己組的雷達", f"{dw}往來城市", len(cities), "個城市", f"第一名：{nm(top[0][0])}", f"{dw} {total} 班往來高雄")), None


TEMPLATES = {"summary": tpl_summary, "airlines": tpl_airlines, "rhythm": tpl_rhythm, "rare": tpl_rare, "records": tpl_records, "routes": tpl_routes}


def choose(w, last, forced):
    """依輪替順序從 last 的下一個開始試，第一個資料夠的就用；回傳 (名稱, 內容, 略過原因們)。"""
    names = list(TEMPLATES)
    order = [forced] if forced else [names[(names.index(last) + 1 + i) % len(names)] if last in names else names[i] for i in range(len(names))]
    skipped = []
    for n in order:
        c, why = TEMPLATES[n](w)
        if c:
            return n, c, skipped
        skipped.append(f"{n}：{why}")
    return None, None, skipped


# ---------- 輪替狀態 ----------
def read_rotation(out_root):
    f = out_root / "rotation.json"
    try:
        return json.loads(f.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {"last": None, "history": []}


def write_rotation(out_root, st, name, title, folder):
    st["last"] = name
    st["history"] = (st.get("history", []) + [{"date": date.today().isoformat(), "template": name, "title": title, "dir": folder}])[-40:]
    (out_root / "rotation.json").write_text(json.dumps(st, ensure_ascii=False, indent=1), encoding="utf-8")


# ---------- 影音 ----------
def ffmpeg_exe():
    import imageio_ffmpeg
    return imageio_ffmpeg.get_ffmpeg_exe()


def audio_seconds(path):
    out = subprocess.run([ffmpeg_exe(), "-i", str(path)], capture_output=True, text=True).stderr
    m = re.search(r"Duration: (\d+):(\d+):([\d.]+)", out)
    return int(m[1]) * 3600 + int(m[2]) * 60 + float(m[3])


async def tts(text, path, voice, rate, pitch):
    import edge_tts
    await edge_tts.Communicate(text, voice, rate=rate, pitch=pitch).save(str(path))


def render_clip(draw, dur, gt0, gtotal, mp3, clip):
    n = max(1, math.ceil(dur * FPS))
    cmd = [ffmpeg_exe(), "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
           "-i", str(mp3), "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p",
           "-c:a", "aac", "-af", "apad", "-frames:v", str(n), "-shortest", str(clip)]
    pr = subprocess.Popen(cmd, stdin=subprocess.PIPE, stderr=subprocess.PIPE)
    for f in range(n):
        t = f / FPS
        pr.stdin.write(wipe(draw(t * 1.3, gt0 + t, gtotal), t * 1.3).tobytes())
    pr.stdin.close()
    err = pr.stderr.read().decode("utf-8", "ignore")
    if pr.wait() != 0:
        sys.exit(f"ffmpeg 失敗：\n{err[-1500:]}")


def run(cmd):
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode != 0:
        sys.exit(f"ffmpeg 失敗：\n{r.stderr[-1500:]}")


def unique_dir(root, base):
    """同一天重跑不覆蓋：<base>、<base>-2、<base>-3…，第一個還不存在的。"""
    d, i = root / base, 2
    while d.exists():
        d, i = root / f"{base}-{i}", i + 1
    return d


def skip(reason):
    print(f"略過：{reason}")
    sys.exit(3)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--days", type=int, default=3)
    ap.add_argument("--template", choices=list(TEMPLATES), help="指定模板（不動輪替狀態）")
    ap.add_argument("--data-dir", type=Path, default=ROOT / "data")
    ap.add_argument("--out-root", type=Path, help="輸出根目錄（預設 <data-dir>/radar-video）")
    ap.add_argument("--voice", default="zh-CN-YunjianNeural")
    ap.add_argument("--no-audio", action="store_true", help="只輸出封面與 meta，不配音不合成")
    args = ap.parse_args()
    out_root = args.out_root or args.data_dir / "radar-video"

    w = load_window(args.data_dir, args.days)
    if not w["keys"] or w["total"] == 0:
        skip("最近沒有雷達資料（0 架，可能是接收器斷線），不產生")
    if w["keys"][-1] < (date.today() - timedelta(days=args.days + 4)).isoformat():
        skip(f"最後一天有資料是 {w['keys'][-1]}，太久以前，不產生")
    st = read_rotation(out_root)
    name, c, skipped = choose(w, st.get("last"), args.template)
    for s in skipped:
        print(f"跳過模板 {s}")
    if not c:
        skip("所有模板資料都不夠：" + "；".join(skipped))
    history = [h.get("title") for h in st.get("history", [])]
    title = pick_title(c["titles"], history)
    out_root.mkdir(parents=True, exist_ok=True)
    out = unique_dir(out_root, f"{w['keys'][-1]}-{name}")
    out.mkdir()
    alt = "\n".join(t for t in c["titles"] if t != title)
    (out / "meta.txt").write_text(f"{title}\n\n{make_desc(c['intro'], c['tags'])}\n\n--- 備選標題 ---\n{alt}\n\n--- 模板 ---\n{name}\n", encoding="utf-8")
    make_cover(*c["cover"], out / "cover.png")
    slides = c["slides"]
    (out / "script.txt").write_text("\n".join(s[1] for s in slides), encoding="utf-8")
    if args.no_audio:
        return print(f"完成（無影片）：{out}（模板 {name}）")

    durs = []
    for i, (_, text, rate, pitch) in enumerate(slides):
        mp3 = out / f"s{i}.mp3"
        asyncio.run(tts(text, mp3, args.voice, rate, pitch))
        durs.append(audio_seconds(mp3) + 0.06)  # 句尾只留 0.06 秒，節奏緊
    gtotal, gt0, clips = sum(durs), 0.0, []
    for i, (s, dur) in enumerate(zip(slides, durs)):
        clip = out / f"s{i}.mp4"
        render_clip(s[0], dur, gt0, gtotal, out / f"s{i}.mp3", clip)
        clips.append(clip)
        gt0 += dur

    lst = out / "list.txt"
    lst.write_text("".join(f"file '{c_.name}'\n" for c_ in clips), encoding="utf-8")
    run([ffmpeg_exe(), "-y", "-f", "concat", "-safe", "0", "-i", str(lst), "-c", "copy", str(out / "video.mp4")])
    for c_ in clips:
        c_.unlink()
        c_.with_suffix(".mp3").unlink()
    lst.unlink()
    if not args.template:  # 手動指定模板不算進輪替
        write_rotation(out_root, st, name, title, out.name)
    print(f"完成：{out}（{gtotal:.0f} 秒）")
    print(f"模板：{name}")
    print(title)


if __name__ == "__main__":
    main()
