#!/usr/bin/env python3
"""雷達週報短片產生器（YouTube Shorts，直式 1080x1920，動畫＋AI 配音）。

資料：data/radar.json 的每日統計（機型、航空公司、架數）。腳本用固定模板組旁白，不呼叫 LLM，所以數字不會被編。
配音：edge-tts（微軟線上 TTS，只送出「公開統計數字的句子」）。畫面：Pillow 逐格畫（長條圖長出來、數字跳動、旋轉雷達），
合成：ffmpeg（imageio-ffmpeg 內附，不用另外裝）。
輸出：data/radar-video/<結束日>/ → video.mp4、cover.png、meta.txt（標題／說明／標籤）、script.txt（旁白稿）。

隱私：只用每日統計，不畫地圖、不寫接收器位置與涵蓋範圍（見 CLAUDE.md 與 memory「自家雷達的位置隱私」）。

用法：python3 scripts/radar-weekly-video.py [--days 7] [--voice zh-TW-HsiaoYuNeural] [--no-audio]
聲音可換（edge-tts，實測可用）：zh-CN-YunjianNeural（男，激昂播報，預設）、zh-CN-YunxiNeural（男）、zh-CN-XiaoxiaoNeural（女）、zh-TW-HsiaoChenNeural／HsiaoYuNeural（女，台灣腔）；zh-TW-YunJheNeural 2026-11-29 收不到音訊
依賴：pip install --user edge-tts imageio-ffmpeg Pillow
"""
import argparse
import asyncio
import json
import math
import re
import subprocess
import sys
from collections import Counter
from datetime import date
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
def load_week(n_days):
    data = json.loads((ROOT / "data" / "radar.json").read_text(encoding="utf-8"))
    days = data["days"]
    today = date.today().isoformat()  # 今天還沒結束，數字不完整，不算
    # 接收器離線的日子（unique==0）也不算，不然平均會被拉低、也會誤導
    keys = [k for k in sorted(days) if days[k].get("unique", 0) > 0 and k < today][-n_days:]
    types, airlines = Counter(), Counter()
    for k in keys:
        types.update(days[k].get("types", {}))
        airlines.update(days[k].get("airlines", {}))
    return keys, days, types, airlines, data.get("dex", {})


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


def slide_hook(n, big_label, sub):
    """開場：一個大數字（本週新增幾種機型）。"""
    def draw(t, gt, gtotal):
        im, d = frame(t, gt, gtotal, "雷達圖鑑更新")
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
                lx = 200 - slide
                if icon == "plane":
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


def slide_final(total, best_md, best_n):
    """結尾：本週總數字＋即時雷達網址（不拉訂閱）。"""
    def draw(t, gt, gtotal):
        im, d = frame(t, gt, gtotal, "本週合計")
        s = max(0.01, back(t, 0.05, 0.55))
        d.text((80, 480), str(count_up(total, t, 0.05, 0.7)), font=font(int(380 * min(s, 1.12)), True), fill=ACCENT)
        text_in(d, 80, 900, "架次", font(110, True), TEXT, t, 0.5, rise=80)
        text_in(d, 80, 1060, f"最忙 {best_md}，{best_n} 架", font(52), MUTED, t, 0.7)
        text_in(d, 80, 1330, "即時雷達", font(52), MUTED, t, 0.9)
        text_in(d, 80, 1410, "kbs0830.com/radar", font(80, True), ACCENT, t, 1.0)
        w = 880 * (0.55 + 0.45 * (0.5 + 0.5 * math.sin(t * 6)))
        d.rectangle([80, 1520, 80 + int(w), 1526], fill=ACCENT)
        return im
    return draw


# ---------- 封面 ----------
def make_cover(n, big_label, spot_text, bottom, path):
    """直式封面 1080x1920：藍底大數字＋白底標語。數字都來自統計，標語不誇大。"""
    im = Image.new("RGB", (W, H), ACCENT)
    d = ImageDraw.Draw(im)
    for i, (x, y, sz, kind) in enumerate([(880, 330, 330, "wide"), (210, 1500, 260, "biz"), (900, 1560, 200, "heli"), (160, 700, 150, "narrow")]):
        draw_plane(d, x, y, sz, kind, mix(ACCENT, "#ffffff", 0.16 if i < 2 else 0.1))
    d.rectangle([80, 170, 80 + 110, 180], fill="#ffffff")
    d.text((80, 215), "我自己組的雷達", font=font(84, True), fill="#ffffff")
    d.text((80, 340), "圖鑑本週新增", font=font(70), fill=mix(ACCENT, "#ffffff", 0.8))
    d.text((70, 560), str(n), font=font(560, True), fill="#ffffff")
    d.text((80, 1190), big_label, font=font(170, True), fill="#ffffff")
    d.rounded_rectangle([80, 1420, 1000, 1600], radius=20, fill="#ffffff")
    d.text((540, 1510), spot_text, font=font(72, True), fill=ACCENT, anchor="mm")
    d.text((80, 1700), bottom, font=font(56), fill=mix(ACCENT, "#ffffff", 0.85))
    im.save(path)


# ---------- 組內容 ----------
def new_types(keys, dex):
    """這週圖鑑新增的機型：首次出現日在週期內，且不是圖鑑剛開張那天（那天所有機型都是『新的』）。"""
    baseline = min(v["first"] for v in dex.values())
    out = [(c, v["first"]) for c, v in dex.items() if baseline < v["first"] and keys[0] <= v["first"] <= keys[-1]]
    return sorted(out, key=lambda a: (KIND_RANK.get(info(a[0])[1], 9), a[1]))


def build(keys, days, types, airlines, dex):
    total = sum(days[k]["unique"] for k in keys)
    best = max(keys, key=lambda k: days[k]["unique"])
    best_n = days[best]["unique"]
    top_air = airlines.most_common(5)
    a1 = top_air[0]
    new = new_types(keys, dex)
    if new:
        spot_code, spot_first = new[0]
        others = new[1:5]
        note = None
    else:  # 沒有新機型就改講本週最少見的一種
        rare = sorted(((c, n) for c, n in types.items() if n <= 3), key=lambda a: (KIND_RANK.get(info(a[0])[1], 9), a[1]))
        spot_code = rare[0][0] if rare else types.most_common(1)[0][0]
        spot_first = keys[0]
        n_rare = types.get(spot_code, 0)
        note = f"本週只出現 {n_rare} 次"
        others = [(c, keys[0]) for c, _ in rare[1:5]]
    label, kind = info(spot_code)
    n = len(new) or len(others) + 1
    n_label = "種新機型" if new else "種少見機型"

    slides = [
        (slide_hook(n, n_label, f"{md(keys[0])} – {md(keys[-1])}，首次被抓到" if new else f"{md(keys[0])} – {md(keys[-1])}"),
         f"本週，雷達圖鑑新增{n}種機型！" if new else f"本週，抓到{n}種少見機型！", "+18%", "+4Hz"),
        (slide_spot(spot_code, label, kind, md(spot_first), note),
         f"最稀奇的，{type_spoken(spot_code)}，{kind}！" + (f"{md_spoken(spot_first)}第一次抓到！" if new else f"本週只出現{types.get(spot_code, 0)}次！"), "+18%", "+3Hz"),
    ]
    if others:
        rows = [(c, info(c)[0], info(c)[1], md(f)) for c, f in others]
        names = "、".join(type_spoken(c) for c, _ in others[:3])
        slides.append((slide_newlist(rows), f"還有，{names}！", "+18%", "+3Hz"))
    slides.append((slide_ranking("航空公司", [(airline_label(c), n_, c.strip()) for c, n_ in top_air], "badge"),
                   f"航空公司，{airline_label(a1[0])}最多，{a1[1]}架次！" + (f"{airline_label(top_air[1][0])}第二，{top_air[1][1]}架次！" if len(top_air) > 1 else ""), "+18%", "+3Hz"))
    slides.append((slide_final(total, md(best), best_n), f"本週共{total}架次！即時雷達，連結在說明欄。", "+18%", "+4Hz"))

    spot_full = f"{label}{kind}"
    if new:
        titles = [
            f"我自製的雷達，一週新抓到 {n} 種機型！最稀奇的是{spot_full}",
            f"雷達圖鑑本週 +{n}：連{spot_full}都被我抓到了",
            f"自架雷達一週 {total} 架次，還抓到{spot_full}",
        ]
    else:
        titles = [
            f"我自製的雷達，一週抓到 {total} 架飛機！最少見的是{spot_full}",
            f"自架雷達一週 {total} 架次，最忙那天 {best_n} 架",
            f"雷達實測：{airline_label(a1[0])}最多（{a1[1]} 架次）",
        ]
    new_line = ("本週圖鑑新增：" + "、".join(f"{info(c)[0]}{info(c)[1]}" for c, _ in new) + "\n") if new else ""
    desc = (
        f"我家自架 ADS-B 雷達的本週統計：{md(keys[0])}–{md(keys[-1])} 共 {total} 架次。\n"
        f"{new_line}最常見航空公司 {airline_label(a1[0])}。\n\n"
        "即時雷達：https://kbs0830.com/radar\n"
        "想自己架一台？教學：https://kbs0830.com/blog/diy-adsb-receiver-raspberry-pi-rtl-sdr\n"
        "接收器怎麼做的：https://kbs0830.com/projects/fr24-receiver\n\n"
        "旁白為 AI 合成語音；數字來自自架接收器的統計。航空公司標誌為各公司所有，僅用於標示。\n"
        "#ADS-B #飛機 #雷達 #航空 #Shorts"
    )
    cover_args = (n, n_label, f"最稀奇：{spot_full}", f"本週共 {total} 架次")
    return slides, titles[0], desc, titles, cover_args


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


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--days", type=int, default=7)
    ap.add_argument("--voice", default="zh-CN-YunjianNeural")
    ap.add_argument("--no-audio", action="store_true", help="只輸出封面與 meta，不配音不合成")
    args = ap.parse_args()

    keys, days, types, airlines, dex = load_week(args.days)
    if len(keys) < 3:
        sys.exit("有資料的天數少於 3 天，不產生週報")
    slides, title, desc, titles, cover_args = build(keys, days, types, airlines, dex)

    out = ROOT / "data" / "radar-video" / keys[-1]
    out.mkdir(parents=True, exist_ok=True)
    alt = "\n".join(titles)
    (out / "meta.txt").write_text(f"{title}\n\n{desc}\n\n--- 備選標題 ---\n{alt}\n", encoding="utf-8")
    make_cover(*cover_args, out / "cover.png")
    (out / "script.txt").write_text("\n".join(s[1] for s in slides), encoding="utf-8")
    if args.no_audio:
        return print(f"完成（無影片）：{out}")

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
    lst.write_text("".join(f"file '{c.name}'\n" for c in clips), encoding="utf-8")
    run([ffmpeg_exe(), "-y", "-f", "concat", "-safe", "0", "-i", str(lst), "-c", "copy", str(out / "video.mp4")])
    for c in clips:
        c.unlink()
        c.with_suffix(".mp3").unlink()
    lst.unlink()
    print(f"完成：{out}（{gtotal:.0f} 秒）")
    print(title)


if __name__ == "__main__":
    main()
