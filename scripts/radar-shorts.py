#!/usr/bin/env python3
"""雷達 Shorts 產生器（YouTube Shorts，直式 1080x1920，動畫＋AI 配音＋自己合成的音樂與音效）：每 3 天一支，主題輪流換。

風格（2026-12-03 使用者：「畫面要符合 SHORT，要有豐富度，音效要有，節奏感也要有」）：
  深色背景＋旋轉雷達掃描＋格線＋粒子＋飛機剪影往上飛；固定 120 BPM（一拍 0.5 秒），轉場、長條長出、數字跳出都對齊拍點，每拍背景脈動一下；
  大字幕用 edge-tts 的 WordBoundary 時間逐組跳出（數字放大換琥珀色），字幕與內容都放在 Shorts 介面不會蓋住的中間區域（上 12%、下 20%、右 15% 留空）；
  音樂與音效全部用 numpy 當場合成（鼓、低音、和弦、arp、whoosh、tick、pop、riser、hit、ping），沒有下載任何素材，版權乾淨；
  旁白出聲時音樂自動壓低（ducking），整支用 ffmpeg loudnorm 兩段式正規化到 -14 LUFS；開場第一秒就是大數字，結尾也停在大數字，可以接回開頭。
  不用航空公司 LOGO、不用網路上的飛機照片：只有自己畫的剪影與文字。

主題模板（TEMPLATES，順序就是輪替順序；每次跑自動挑下一個，資料不夠就跳下一個，狀態在 <輸出根目錄>/rotation.json）：
  summary 三天總結／airlines 航空公司排行／rhythm 一天的節奏／rare 稀有與寬體機／records 紀錄榜／routes 往來城市
資料：data/radar.json（每日統計）、data/radar-csv/YYYY-MM-DD-flights.csv（逐架次，紀錄榜與航線用，累積天數不夠就跳過）。
旁白用固定模板組，不呼叫 LLM，所以數字不會被編。配音：edge-tts（只送出「公開統計數字的句子」）。
旁白標記：{顯示文字|唸的字} 表示「畫面字幕顯示前者、TTS 唸後者」（機型代碼用，例如 {A330-300|A 三三零 三零零}）。
輸出：<輸出根目錄>/<結束日>-<模板>/ → video.mp4、cover.png、meta.txt（標題／說明／標籤）、script.txt（旁白稿）；
同一天重跑不會覆蓋（資料夾名後面加 -2、-3）。資料是 0 架（雷達斷線）時不產生：印「略過：原因」、結束碼 3。

隱私：只用統計與逐架次的「機型、航空公司、速度、時間、起降城市彙總」。不畫地圖、不寫接收器位置、距離、涵蓋範圍、最低高度、行政區；
位置最多寫「高雄小港機場周邊」（見 CLAUDE.md 與 memory「自家雷達的位置隱私」）。

用法：python3 scripts/radar-shorts.py [--days 3] [--template NAME] [--data-dir DIR] [--out-root DIR] [--voice …] [--no-audio]
  --template 指定模板（不動輪替狀態）；--data-dir 資料根目錄（預設專案 data/）；--out-root 輸出根目錄（預設 <data-dir>/radar-video）。
聲音可換（edge-tts，實測可用）：zh-CN-YunjianNeural（男，激昂播報，預設）、zh-CN-YunxiNeural（男）、zh-CN-XiaoxiaoNeural（女）、zh-TW-HsiaoChenNeural／HsiaoYuNeural（女，台灣腔）；zh-TW-YunJheNeural 2026-11-29 收不到音訊
依賴：pip install --user edge-tts imageio-ffmpeg Pillow numpy
"""
import argparse
import asyncio
import csv
import json
import math
import re
import subprocess
import sys
import wave
from collections import Counter
from datetime import date, timedelta
from functools import lru_cache
from pathlib import Path

import numpy as np
from PIL import Image, ImageColor, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
W, H = 1080, 1920
FPS = 30
BPM = 120
BEAT = 60 / BPM  # 0.5 秒
SR = 44100
# 深色配色：從網站的 #2d5a8e 往亮處延伸；琥珀色只用在「最重要的那個數字」
BRAND = "#2d5a8e"
BG, BG2, SURFACE, TEXT, MUTED, ACCENT, AMBER = "#08111f", "#0f2a4a", "#16294a", "#f5f7fb", "#8da2c0", "#4da3ff", "#ffc83d"
GRID = "#10213a"
FONT_REG, FONT_BOLD = "C:/Windows/Fonts/msjh.ttc", "C:/Windows/Fonts/msjhbd.ttc"
# Shorts 介面安全區：上 12%（≈230px）、下 20%（≈384px）、右 15%（≈162px）不放東西
SAFE_X0, SAFE_X1 = 60, 918
CX = (SAFE_X0 + SAFE_X1) // 2
CAP_Y = 1290  # 字幕中心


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


@lru_cache(maxsize=None)
def rgb(c):
    return ImageColor.getrgb(c)


def mix(c1, c2, a):
    p, q = rgb(c1), rgb(c2)
    return tuple(int(p[i] + (q[i] - p[i]) * a) for i in range(3))


INFO = {
    "B763": ("767-300", "客機"), "B739": ("737-900", "客機"), "E190": ("E190", "客機"), "F50": ("Fokker 50", "螺旋槳客機"),
    "A169": ("AW169", "直升機"), "GL6T": ("Global 6000", "公務機"), "GL5T": ("Global 5000", "公務機"),
    "E35L": ("Legacy 600", "公務機"), "CL65": ("Challenger 650", "公務機"), "E55P": ("Phenom 300", "公務機"),
    "FA7X": ("Falcon 7X", "公務機"), "GLEX": ("Global Express", "公務機"), "P3": ("P-3", "軍用巡邏機"),
    "B360": ("Beech 360", "螺旋槳機"), "DHC6": ("Twin Otter", "螺旋槳機"),
}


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


RATE, PITCH = "+18%", "+3Hz"


LIVE_URL = "https://www.youtube.com/channel/UC6-bs8uaBaugLxMIdsN203Q/live"  # 同 src/shared/site/site.ts 的 RADAR_LIVE_URL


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
          f"最稀奇的，{tsp(spot_code)}，{spot_kind}！" + (f"{md_spoken(spot_first)}第一次抓到！" if new else f"{dw}只出現{types.get(spot_code, 0)}次！")),
    ]
    if others:
        rows = [(c, info(c)[0], info(c)[1], md(f)) for c, f in others]
        slides.append(S(slide_newlist(rows), f"還有，{'、'.join(tsp(c) for c, _ in others[:3])}！"))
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
    slides = [S(slide_hook(f"{best_h:02d}:00", "最忙時段", span_of(w), "一天的節奏"), f"飛機最多的時候，是{hour_spoken(best_h)}！"),
              S(slide_hours(vals, best_h), text),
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
          f"最多的是{tsp(top[0][0])}，{top[0][1]}架次！{tsp(top[1][0])}第二，{top[1][1]}架次！"),
        S(slide_spot(rc, info(rc)[0], kind_text(rc), md(w["keys"][0]), f"{dw}只出現 {rn} 次"),
          f"最少見的，{tsp(rc)}，{kind_text(rc)}，{dw}只出現{rn}次！"),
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
        return "".join([al, "，" + (tsp(r["aircraft_type"]) if ty else "") if ty else ""]) or "未識別機型"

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


async def tts(text, path, voice, rate, pitch):
    import edge_tts
    await edge_tts.Communicate(text, voice, rate=rate, pitch=pitch).save(str(path))


# ---------- 畫面工具 ----------
PULSE = 0.0  # 每拍一次的脈動（1→0），每格開頭設定，畫面各處讀它


def fit(s, maxw, size, bold=True, lo=40):
    size = size // 4 * 4  # 字級量化，避免字型快取爆量
    while size > lo and font(size, bold).getlength(s) > maxw:
        size -= 4
    return font(size, bold)


def text_in(d, x, y, txt, f, fill, t, start, anchor="la", rise=40, dur=0.25):
    a = prog(t, start, dur)
    if a > 0:
        d.text((x, y + rise * (1 - a)), txt, font=f, fill=mix(BG, fill, a), anchor=anchor)


def count_up(v, t, start, dur=0.7):
    return int(round(v * prog(t, start, dur)))


@lru_cache(maxsize=1)
def bg_base():
    top, bot = np.array(rgb(BG), float), np.array(rgb(BG2), float)
    g = (top[None, :] + (bot - top)[None, :] * np.linspace(0, 1, H)[:, None] ** 1.6)
    return Image.fromarray(np.repeat(g[:, None, :], W, axis=1).astype("uint8"))


def _seeded(n, f):
    r = np.random.default_rng(7)
    return [f(r) for _ in range(n)]


PARTS = _seeded(46, lambda r: (float(r.uniform(0, W)), float(r.uniform(0, H)), float(r.uniform(18, 70)), int(r.integers(2, 6))))
PLANES = [(150, 400, 120, 150, "narrow"), (930, 1300, 170, 210, "wide"), (300, 1700, 90, 120, "prop"), (800, 200, 140, 130, "narrow"), (560, 900, 200, 260, "quad")]


def draw_bg(T):
    im = bg_base().copy()
    d = ImageDraw.Draw(im)
    off = (T * 36) % 90
    g = mix(BG, ACCENT, 0.07 + 0.08 * PULSE)
    for x in range(0, W + 1, 90):
        d.line([x, 0, x, H], fill=g, width=1)
    for y in range(-90, H, 90):
        d.line([0, y + off, W, y + off], fill=g, width=1)
    cx, cy = CX, 700
    for k, r in enumerate((150, 290, 430)):
        rr = r + 10 * PULSE * (k + 1) / 3
        d.ellipse([cx - rr, cy - rr, cx + rr, cy + rr], outline=mix(BG, ACCENT, 0.16 + 0.18 * PULSE), width=3)
    ang = T * 2 * math.pi / (BEAT * 8)  # 8 拍轉一圈
    for k in range(26):
        a = ang - k * 0.05
        d.line([cx, cy, cx + 430 * math.cos(a), cy + 430 * math.sin(a)], fill=mix(BG, ACCENT, 0.55 * (1 - k / 26) ** 1.6), width=6)
    for x, y0, sp, sz in PARTS:
        y = (y0 - T * sp) % H
        d.ellipse([x - sz / 2, y - sz / 2, x + sz / 2, y + sz / 2], fill=mix(BG, ACCENT, 0.22 + 0.2 * (sz / 6)))
    for x, y0, sp, s, kind in PLANES:  # 飛機剪影往上飛過（自己畫的，不是任何機型的官方圖）
        y = (y0 - T * sp) % (H + 700) - 350
        draw_plane(d, x, y, s, kind, mix(BG, ACCENT, 0.14), T)
    return im, d


def title_bar(d, t, title, sub=None):
    d.rectangle([SAFE_X0, 258, SAFE_X0 + int(72 * prog(t, 0, 0.25)), 263], fill=AMBER)
    text_in(d, SAFE_X0, 276, title, font(56, True), TEXT, t, 0.05)
    if sub:
        text_in(d, SAFE_X0, 352, sub, font(34), MUTED, t, 0.2)


def pings(d, t, start, cy=640):
    for k in range(3):
        a = (t - start - k * BEAT / 2) / 0.9
        if 0 < a < 1:
            r = 120 + 330 * ease(a)
            d.ellipse([CX - r, cy - r, CX + r, cy + r], outline=mix(BG, AMBER, 1 - a), width=5)


def rowt(i, base=0.2):
    return base + i * BEAT  # 第 i 列在第 i 拍出現


# ---------- 各張畫面（回傳 draw(im, d, t)，並用 draw.ticks 標出要配 tick 音效的時間）----------
def slide_hook(n, big_label, sub, title="雷達圖鑑更新"):
    """開場：一個大數字。第一格就看得到數字（約 60%），0.4 秒內跳到定值。"""
    def draw(im, d, t):
        pings(d, t, 0.5)
        title_bar(d, t, title)
        text_in(d, SAFE_X0, 352, sub, font(36), MUTED, t, 0.1)
        val = int(round(n * (0.6 + 0.4 * prog(t, 0, 0.4)))) if isinstance(n, int) else n
        size = int(440 * max(0.7, min(1.12, back(t, 0, 0.45))) * (1 + 0.05 * PULSE))
        d.text((CX, 660), str(val), font=fit(str(val), 858, size, lo=120), fill=AMBER, anchor="mm", stroke_width=2, stroke_fill=BG)
        text_in(d, CX, 930, big_label, fit(big_label, 858, 112), TEXT, t, 0.35, anchor="ma", rise=70)
    draw.ticks = [0.35]
    return draw


def slide_spot(code, label, kind, first_md, note):
    """主角：最稀奇的一種。大剪影彈出＋名稱＋分類。"""
    def draw(im, d, t):
        title_bar(d, t, "最稀奇的一種")
        s = max(0.0, back(t, 0.05, 0.5))
        if s > 0.02:
            draw_plane(d, CX, 640 + 8 * math.sin(t * 3), int(470 * s * (1 + 0.03 * PULSE)), plane_kind(code), ACCENT, t)
        text_in(d, CX, 920, label, fit(label, 858, 104), TEXT, t, 0.5, anchor="ma", rise=60)
        if kind:
            text_in(d, CX, 1030, kind, font(54, True), AMBER, t, 1.0, anchor="ma")
        text_in(d, CX, 1096, note or f"{first_md} 首次抓到", font(36), MUTED, t, 1.5, anchor="ma")
    draw.ticks = [0.5, 1.0]
    return draw


def slide_newlist(rows):
    """其他新機型：剪影＋名稱＋分類＋日期，一拍一列滑進來。rows: [(code, label, kind, date)]"""
    rows = rows[:4]

    def draw(im, d, t):
        title_bar(d, t, "還有這些")
        for i, (code, label, kind, dt) in enumerate(rows):
            y, st = 410 + i * 170, rowt(i)
            a = prog(t, st, 0.3)
            if a > 0:
                slide = 160 * (1 - max(0.0, back(t, st, 0.4)))
                draw_plane(d, 110 - slide, y + 62, 84, plane_kind(code), mix(BG, ACCENT, a), t)
                d.text((190 - slide, y + 4), label, font=fit(label, 520, 52), fill=mix(BG, TEXT, a))
                d.text((190 - slide, y + 70), kind or "", font=font(32), fill=mix(BG, MUTED, a))
                d.text((SAFE_X1 + slide, y + 10), dt, font=font(40), fill=mix(BG, AMBER, a), anchor="ra")
                d.rectangle([SAFE_X0, y + 140, SAFE_X0 + int((SAFE_X1 - SAFE_X0) * prog(t, st + 0.05, 0.4)), y + 143], fill=SURFACE)
    draw.ticks = [rowt(i) for i in range(len(rows))]
    return draw


def slide_ranking(title, rows, icon):
    """rows: [(label, count, code)]；icon: 'plane'、'badge'（代碼文字牌）、'dot'。長條一拍一條長出來。"""
    rows = rows[:5]
    top = max(c for _, c, _ in rows)

    def draw(im, d, t):
        title_bar(d, t, title)
        for i, (label, c, code) in enumerate(rows):
            y, st = 410 + i * 140, rowt(i)
            a = prog(t, st, 0.25)
            if a <= 0:
                continue
            slide = 160 * (1 - max(0.0, back(t, st, 0.4)))
            first = i == 0
            lx = SAFE_X0 + 120
            if icon == "plane":
                draw_plane(d, SAFE_X0 + 45 - slide, y + 34, 70, plane_kind(code), mix(BG, ACCENT if first else MUTED, a))
            elif icon == "dot":
                d.ellipse([SAFE_X0 + 10 - slide, y + 14, SAFE_X0 + 50 - slide, y + 54], fill=mix(BG, AMBER if first else MUTED, a))
                lx = SAFE_X0 + 80
            else:
                d.rounded_rectangle([SAFE_X0 - slide, y, SAFE_X0 + 120 - slide, y + 60], radius=12, fill=mix(BG, SURFACE, a))
                d.text((SAFE_X0 + 60 - slide, y + 30), code.strip()[:3], font=font(32, True), fill=mix(BG, MUTED, a), anchor="mm")
            d.text((lx - slide, y + 2), label, font=fit(label, 480, 50), fill=mix(BG, TEXT, a))
            d.text((SAFE_X1 + slide, y + 2), str(count_up(c, t, st, 0.5)), font=font(52, True), fill=mix(BG, AMBER if first else TEXT, a), anchor="ra")
            bw = int((SAFE_X1 - SAFE_X0) * c / top * max(0.0, back(t, st + 0.05, 0.45)))
            d.rounded_rectangle([SAFE_X0, y + 80, SAFE_X0 + max(8, bw), y + 98], radius=8, fill=(AMBER if first else ACCENT) if bw > 4 else BG)
    draw.ticks = [rowt(i) for i in range(len(rows))]
    return draw


def slide_final(title, total, unit, note):
    """結尾：一個總數字＋即時雷達網址（不拉訂閱）。數字停在大字，跟開場呼應，可以接回開頭。"""
    def draw(im, d, t):
        title_bar(d, t, title)
        size = int(400 * max(0.7, min(1.1, back(t, 0.05, 0.5))) * (1 + 0.04 * PULSE))
        d.text((CX, 620), str(count_up(total, t, 0.05, 0.6)), font=fit(str(total), 858, size, lo=140), fill=AMBER, anchor="mm", stroke_width=2, stroke_fill=BG)
        text_in(d, CX, 850, unit, fit(unit, 858, 100), TEXT, t, 0.5, anchor="ma", rise=60)
        text_in(d, CX, 975, note, font(42), MUTED, t, 0.9, anchor="ma")
        text_in(d, CX, 1050, "kbs0830.com/radar", font(60, True), ACCENT, t, 1.4, anchor="ma")
        pings(d, t, 0.5, 620)
    draw.ticks = [0.5]
    return draw


def slide_hours(vals, best_h):
    """一天的節奏：24 根長條（每小時天上同時最多幾架，幾天平均），逐根在拍點長出來，最忙的一根琥珀色。"""
    top = max(v for v in vals if v is not None) or 1

    def draw(im, d, t):
        title_bar(d, t, "一天的節奏", "每小時天上同時最多幾架（平均）")
        base, hmax, step = 1030, 560, (SAFE_X1 - SAFE_X0) / 24
        d.line([SAFE_X0, base, SAFE_X1, base], fill=SURFACE, width=4)
        for h in range(24):
            x = SAFE_X0 + h * step
            v = vals[h]
            if v is not None:
                bh = int(hmax * v / top * max(0.0, back(t, 0.15 + h * BEAT / 4, 0.45)))
                if bh > 0:
                    d.rounded_rectangle([x + 3, base - bh, x + step - 6, base], radius=6, fill=AMBER if h == best_h else mix(BG, ACCENT, 0.7))
            if h % 6 == 0:
                d.text((x + step / 2, base + 14), f"{h:02d}", font=font(30), fill=MUTED, anchor="ma")
        text_in(d, SAFE_X0, 1092, f"最忙 {best_h:02d}:00，約 {vals[best_h]:.1f} 架", font(54, True), AMBER, t, 2.2)
    draw.ticks = [0.15 + h * BEAT / 4 for h in range(0, 24, 3)]
    return draw


def slide_records(rows):
    """紀錄榜：每列一個紀錄，一拍出一列。rows: [(標籤, 大字, 說明)]"""
    def draw(im, d, t):
        title_bar(d, t, "紀錄榜")
        for i, (lab, big, note) in enumerate(rows):
            y, st = 400 + i * 245, rowt(i, 0.2) + i * BEAT
            a = prog(t, st, 0.3)
            if a > 0:
                slide = 180 * (1 - max(0.0, back(t, st, 0.45)))
                d.text((SAFE_X0 - slide, y), lab, font=font(38, True), fill=mix(BG, MUTED, a))
                d.text((SAFE_X0 - slide, y + 50), big, font=fit(big, 858, 112), fill=mix(BG, AMBER, a))
                d.text((SAFE_X0 - slide, y + 175), note, font=fit(note, 858, 38, bold=False), fill=mix(BG, TEXT, a))
                d.rectangle([SAFE_X0, y + 228, SAFE_X0 + int((SAFE_X1 - SAFE_X0) * prog(t, st + 0.05, 0.5)), y + 231], fill=SURFACE)
    draw.ticks = [0.2 + i * 2 * BEAT for i in range(len(rows))]
    return draw


# ---------- 封面 ----------
def make_cover(kicker, sub, big, big_label, tag, bottom, path):
    """直式封面 1080x1920：藍底大字＋白底標語。數字都來自統計，標語不誇大。重要字放在安全區內。"""
    im = Image.new("RGB", (W, H), BRAND)
    d = ImageDraw.Draw(im)
    for i, (x, y, sz, kind) in enumerate([(880, 330, 330, "wide"), (210, 1500, 260, "biz"), (900, 1560, 200, "heli"), (160, 700, 150, "narrow")]):
        draw_plane(d, x, y, sz, kind, mix(BRAND, "#ffffff", 0.16 if i < 2 else 0.1))
    d.rectangle([80, 260, 80 + 110, 270], fill="#ffffff")
    d.text((80, 300), kicker, font=font(84, True), fill="#ffffff")
    d.text((80, 420), sub, font=font(70), fill=mix(BRAND, "#ffffff", 0.8))
    big = str(big)
    sz = min(520, int(840 / (0.62 * max(1, len(big)))))  # 字多就縮小，不要超出畫面
    d.text((70, 600 + (520 - sz) // 2), big, font=font(sz, True), fill="#ffffff")
    d.text((80, 1160), big_label, font=font(150 if len(big_label) <= 6 else 110, True), fill="#ffffff")
    d.rounded_rectangle([80, 1330, 900, 1480], radius=20, fill="#ffffff")
    d.text((490, 1405), tag, font=font(64 if len(tag) <= 11 else 48, True), fill=BRAND, anchor="mm")
    d.text((80, 1540), bottom, font=font(52), fill=mix(BRAND, "#ffffff", 0.85))
    im.save(path)


# ---------- 旁白標記與字幕 ----------
TOK = re.compile(r"\{([^|}]*)\|([^}]*)\}")
PUNCT = "，。！？、：；,.!?:;（）() 　"


def tsp(code):
    """機型：字幕顯示型號、TTS 唸中文數字。"""
    return "{" + info(code)[0] + "|" + type_spoken(code) + "}"


def display_text(markup):
    return TOK.sub(lambda m: m[1], markup)


def spoken_text(markup):
    return TOK.sub(lambda m: m[2], markup)


def pieces_of(markup):
    """拆成 [(顯示, 唸的, 是否強調)]；純標點的片段顯示為空字串（當作斷點）。"""
    out, pos = [], 0

    def plain(s):
        for part in re.split(r"(\d+(?:[.:]\d+)?%?)", s):
            if not part:
                continue
            if re.fullmatch(r"\d+(?:[.:]\d+)?%?", part):
                out.append((part, part, True))
            else:
                for q in re.split(r"([，。！？、：；])", part):
                    if q:
                        out.append(("" if q in "，。！？、：；" else q, q, False))
    for m in TOK.finditer(markup):
        plain(markup[pos:m.start()])
        out.append((m[1], m[2], True))
        pos = m.end()
    plain(markup[pos:])
    return out


def strip_p(s):
    return "".join(c for c in s if c not in PUNCT)


def char_times(words, total_len):
    """words: [(start, dur, text)] → 每個字（去標點空白後）開始被唸的時間。"""
    times = []
    for st, du, tx in words:
        tx = strip_p(tx)
        for k in range(len(tx)):
            times.append(st + du * k / max(1, len(tx)))
    if not times:
        return [0.0] * max(1, total_len)
    while len(times) < total_len:
        times.append(times[-1])
    return times


def build_chunks(markup, words, narr_dur):
    """字幕：[(開始, 結束, 文字, 強調)]，時間相對於旁白開頭。數字／機型單獨一組放大；一般文字每組約 6 字內。"""
    ps = pieces_of(markup)
    ct = char_times(words, sum(len(strip_p(sp)) for _, sp, _ in ps))
    chunks, buf, buf_t, pos = [], "", 0.0, 0

    def flush():
        nonlocal buf
        if buf:
            chunks.append([buf_t, 0.0, buf, False])
            buf = ""
    for disp, sp, hl in ps:
        n = len(strip_p(sp))
        t0 = ct[min(pos, len(ct) - 1)]
        pos += n
        if not disp:
            flush()
        elif hl:
            flush()
            chunks.append([t0, 0.0, disp, True])
        else:
            if buf and len(buf) + len(disp) > 6:
                flush()
            if not buf:
                buf_t = t0
            buf += disp
    flush()
    for i, c in enumerate(chunks):
        c[1] = chunks[i + 1][0] if i + 1 < len(chunks) else narr_dur + 0.45
    return [tuple(c) for c in chunks]


def draw_caption(d, t, chunks):
    cur = None
    for c in chunks:
        if c[0] <= t < c[1]:
            cur = c
    if not cur:
        return
    t0, _, text, hl = cur
    pop = 1 + 0.28 * (1 - ease((t - t0) / 0.16))
    f = fit(text, SAFE_X1 - SAFE_X0, int(104 * (1.22 if hl else 1) * pop), lo=44)
    d.text((CX, CAP_Y), text, font=f, fill=AMBER if hl else TEXT, anchor="mm", stroke_width=8, stroke_fill="#040912")


# ---------- 音樂與音效（numpy 合成，沒有任何外部素材）----------
def add(buf, snd, start, gain=1.0):
    i = int(round(start * SR))
    if i < 0:
        snd, i = snd[-i:], 0
    j = min(len(buf), i + len(snd))
    if j > i:
        buf[i:j] += snd[:j - i] * gain


def _t(sec):
    return np.arange(int(sec * SR)) / SR


def s_kick(big=False):
    t = _t(0.6 if big else 0.32)
    ph = 2 * np.pi * np.cumsum(48 + 120 * np.exp(-t * 30)) / SR
    return np.sin(ph) * np.exp(-t * (5 if big else 8)) * (1.0 if big else 0.9)


def s_hat(rng):
    t = _t(0.06)
    return np.diff(rng.standard_normal(len(t) + 1)) * np.exp(-t * 80) * 0.3


def s_clap(rng):
    t = _t(0.16)
    return np.diff(rng.standard_normal(len(t) + 1)) * np.exp(-t * 26) * 0.35


def s_bass(freq, dur):
    t = _t(dur)
    w = np.sin(2 * np.pi * freq * t) + 0.35 * np.sin(4 * np.pi * freq * t) + 0.15 * np.sin(6 * np.pi * freq * t)
    return w * np.minimum(1, t / 0.01) * np.exp(-t * 3.5) * 0.34


def s_pad(freqs, dur):
    t = _t(dur)
    w = sum(np.sin(2 * np.pi * f * t) + 0.3 * np.sin(2 * np.pi * f * 2 * t) for f in freqs) / len(freqs)
    return w * np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 0.6 * 0.12


def s_arp(freq):
    t = _t(0.28)
    w = np.arcsin(np.sin(2 * np.pi * freq * t)) * 2 / np.pi  # 三角波
    return w * np.exp(-t * 11) * np.minimum(1, t / 0.004) * 0.11


def s_whoosh(rng):
    n = int(0.55 * SR)
    noise = rng.standard_normal(n)
    out, y = np.zeros(n), 0.0
    for i in range(n):  # 單極低通，截止頻率隨時間往上掃
        a = 0.02 + 0.42 * (i / n) ** 2
        y += a * (noise[i] - y)
        out[i] = y
    x = np.linspace(0, 1, n)
    return out * (x ** 2) * (1 - x ** 10) * 3.2


def s_riser(rng, dur=1.4):
    t = _t(dur)
    x = t / dur
    noise = np.diff(rng.standard_normal(len(t) + 1)) * 0.5
    sweep = np.sin(2 * np.pi * np.cumsum(180 + 1500 * x ** 2) / SR)
    return (noise * 0.4 + sweep * 0.3) * x ** 2


def s_tick():
    t = _t(0.05)
    return np.sin(2 * np.pi * 1900 * t) * np.exp(-t * 110) * 0.32


def s_pop():
    t = _t(0.14)
    ph = 2 * np.pi * np.cumsum(380 + 520 * (1 - np.exp(-t * 60))) / SR
    return np.sin(ph) * np.exp(-t * 32) * 0.55


def s_hit(rng):
    t = _t(0.6)
    return s_kick(True) * 0.9 + np.diff(rng.standard_normal(len(t) + 1)) * np.exp(-t * 10) * 0.35


def s_ping():
    t = _t(1.2)
    return (np.sin(2 * np.pi * 1318 * t) * np.exp(-t * 5) * 0.35 + np.sin(2 * np.pi * 2637 * t) * np.exp(-t * 7) * 0.12)


CHORDS = [(55.0, (110.0, 130.8, 164.8)), (43.65, (87.3, 110.0, 130.8)), (65.41, (130.8, 164.8, 196.0)), (49.0, (98.0, 123.5, 146.8))]  # Am F C G


def synth_music(total):
    rng = np.random.default_rng(11)
    buf = np.zeros(int(total * SR) + SR)
    nbeats = int(total / BEAT) + 1
    kick, hat, clap = s_kick(), s_hat(rng), s_clap(rng)
    for b in range(nbeats):
        t0 = b * BEAT
        add(buf, kick, t0)
        add(buf, hat, t0 + BEAT / 2)
        if b % 4 in (1, 3):
            add(buf, clap, t0)
    for bar in range(nbeats // 4 + 1):
        root, chord = CHORDS[bar % 4]
        t0 = bar * 4 * BEAT
        add(buf, s_pad(chord, 4 * BEAT), t0)
        for e in range(8):  # 八分音符 bass：切分
            if e in (0, 3, 4, 6):
                add(buf, s_bass(root * (2 if e in (3, 6) else 1), BEAT * 0.45), t0 + e * BEAT / 2)
        for e in range(8):  # arp
            add(buf, s_arp(chord[[0, 1, 2, 1, 2, 1, 0, 2][e]] * 2), t0 + e * BEAT / 2)
    return buf[:int(total * SR)]


def mavg(x, k):
    k = max(1, k)
    c = np.cumsum(np.r_[0, x])
    out = np.empty_like(x)
    h = k // 2
    idx = np.arange(len(x))
    lo, hi = np.clip(idx - h, 0, len(x)), np.clip(idx + h + 1, 0, len(x))
    return (c[hi] - c[lo]) / np.maximum(1, hi - lo)


def mix_audio(total, narr, events):
    """narr: 旁白波形（已放到時間軸上）；events: [(時間, 種類)] → 混好的 float 波形（音樂自動讓旁白）。"""
    rng = np.random.default_rng(5)
    music = synth_music(total)
    sfx = np.zeros(len(music))
    bank = {"tick": s_tick(), "pop": s_pop(), "hit": s_hit(rng), "ping": s_ping(), "riser": s_riser(rng)}
    whoosh = s_whoosh(rng)
    for t, kind in events:
        add(sfx, whoosh if kind == "whoosh" else bank[kind], t - (0.45 if kind == "whoosh" else 1.4 if kind == "riser" else 0), 0.7)
    mask = np.clip(mavg(np.abs(narr), int(0.08 * SR)) / 0.03, 0, 1)
    duck = 1 - 0.7 * mavg(mask, int(0.25 * SR))
    mixed = music * duck * 0.55 + narr * 1.0 + sfx * 0.8
    return np.tanh(mixed * 1.7) / np.tanh(1.7)  # 軟削波壓掉鼓點尖峰，loudnorm 才拉得上 -14 LUFS


def write_wav(path, x):
    pcm = (np.clip(x, -1, 1) * 32767).astype("<i2")
    with wave.open(str(path), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())


# ---------- 影音 ----------
def ffmpeg_exe():
    import imageio_ffmpeg
    return imageio_ffmpeg.get_ffmpeg_exe()


def decode_audio(path):
    r = subprocess.run([ffmpeg_exe(), "-v", "error", "-i", str(path), "-f", "f32le", "-ar", str(SR), "-ac", "1", "-"], capture_output=True)
    return np.frombuffer(r.stdout, dtype="<f4").astype(float)


async def tts(text, voice, rate, pitch):
    import edge_tts
    audio, words = bytearray(), []
    async for ch in edge_tts.Communicate(text, voice, rate=rate, pitch=pitch, boundary="WordBoundary").stream():
        if ch["type"] == "audio":
            audio += ch["data"]
        elif ch["type"] == "WordBoundary":
            words.append((ch["offset"] / 1e7, ch["duration"] / 1e7, ch["text"]))
    return bytes(audio), words


def loudnorm_args(wav):
    """兩段式 loudnorm：先量，再用量到的值做線性正規化到 -14 LUFS／真峰值 -1.5 dB。"""
    r = subprocess.run([ffmpeg_exe(), "-i", str(wav), "-af", "loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json", "-f", "null", "-"], capture_output=True, text=True)
    m = json.loads(r.stderr[r.stderr.rindex("{"):r.stderr.rindex("}") + 1])
    return (f"loudnorm=I=-14:TP=-1.5:LRA=11:measured_I={m['input_i']}:measured_TP={m['input_tp']}:measured_LRA={m['input_lra']}"
            f":measured_thresh={m['input_thresh']}:offset={m['target_offset']}:linear=true")


def measure_lufs(mp4):
    r = subprocess.run([ffmpeg_exe(), "-i", str(mp4), "-af", "ebur128=peak=true", "-f", "null", "-"], capture_output=True, text=True).stderr
    tail = r[r.rindex("Summary:"):] if "Summary:" in r else r
    i = re.search(r"I:\s+(-?[\d.]+) LUFS", tail)
    p = re.search(r"Peak:\s+(-?[\d.]+) dBFS", tail)
    return (float(i[1]) if i else None), (float(p[1]) if p else None)


def compose(T, scene, t, chunks, total, S0):
    """畫一格：背景→內容→字幕→進度條→轉場，最後拍點縮放＋換場抖動。"""
    global PULSE
    PULSE = math.exp(-((T / BEAT) % 1.0) * 5)
    im, d = draw_bg(T)
    scene(im, d, t)
    draw_caption(d, t - 0.15, chunks)
    d.rectangle([SAFE_X0, 232, SAFE_X1, 236], fill=SURFACE)
    d.rectangle([SAFE_X0, 232, SAFE_X0 + int((SAFE_X1 - SAFE_X0) * T / total), 236], fill=AMBER)
    p = t / 0.26  # 換場：一道亮色橫掃
    if 0 <= p < 1:
        d.rectangle([int(W * max(0.0, (p - 0.5) * 2)), 0, int(W * min(1.0, p * 2)), H], fill=ACCENT)
    z = 1 + 0.014 * PULSE
    dx = 14 * math.exp(-t * 9) * math.sin(t * 90) if S0 > 0 else 0.0
    return im.transform((W, H), Image.AFFINE, (1 / z, 0, W * (1 - 1 / z) / 2 + dx, 0, 1 / z, H * (1 - 1 / z) / 2), resample=Image.BILINEAR)


def produce(slides, out, voice):
    """旁白逐段合成（取字級時間）→ 排時間軸（場景長度對齊拍點）→ 混音 → 逐格畫＋封裝。回傳（總秒數、LUFS、峰值）。"""
    scenes, narr_parts = [], []
    S0 = 0.0
    for i, (draw, text, rate, pitch) in enumerate(slides):
        audio, words = asyncio.run(tts(spoken_text(text), voice, rate, pitch))
        mp3 = out / f"s{i}.mp3"
        mp3.write_bytes(audio)
        x = decode_audio(mp3)
        mp3.unlink()
        dur = len(x) / SR
        D = max(2.0, math.ceil((0.15 + dur + 0.35) / (2 * BEAT)) * 2 * BEAT)  # 對齊拍點（一次進位 2 拍）
        scenes.append(dict(draw=draw, start=S0, dur=D, chunks=build_chunks(text, words, dur), x=x))
        S0 += D
    if S0 < 20:  # Shorts 至少約 20 秒：多出的拍數留給最後一張（停在結尾大字，接回開頭）
        scenes[-1]["dur"] += math.ceil((20 - S0) / (4 * BEAT)) * 4 * BEAT
        S0 = sum(s["dur"] for s in scenes)
    total = S0
    narr = np.zeros(int(total * SR) + SR)
    events = []
    for i, s in enumerate(scenes):
        add(narr, s["x"], s["start"] + 0.15)
        if i > 0:
            events.append((s["start"], "whoosh"))
        events += [(s["start"] + t, "tick") for t in getattr(s["draw"], "ticks", [])]
        events += [(s["start"] + 0.15 + c[0], "pop") for c in s["chunks"] if c[3]]
        if i == 0:
            events.append((0.0, "hit"))
        if i == 1:
            events += [(s["start"], "riser"), (s["start"], "hit")]
        if i == len(scenes) - 1:
            events += [(s["start"] + 0.5, "ping"), (s["start"] + 0.5 + 4 * BEAT, "ping")]
    mixed = mix_audio(total, narr[:int(total * SR)], events)
    wav = out / "mix.wav"
    write_wav(wav, mixed)

    n = math.ceil(total * FPS)
    cmd = [ffmpeg_exe(), "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-", "-i", str(wav),
           "-af", loudnorm_args(wav) + ",alimiter=limit=0.78:level=disabled", "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p",
           "-c:a", "aac", "-b:a", "256k", "-ar", "44100", "-movflags", "+faststart", "-frames:v", str(n), "-shortest", str(out / "video.mp4")]
    pr = subprocess.Popen(cmd, stdin=subprocess.PIPE, stderr=subprocess.PIPE)
    k = 0
    for f in range(n):
        T = f / FPS
        while k + 1 < len(scenes) and T >= scenes[k + 1]["start"]:
            k += 1
        s = scenes[k]
        pr.stdin.write(compose(T, s["draw"], T - s["start"], s["chunks"], total, s["start"]).tobytes())
    pr.stdin.close()
    err = pr.stderr.read().decode("utf-8", "ignore")
    if pr.wait() != 0:
        sys.exit(f"ffmpeg 失敗：\n{err[-1500:]}")
    wav.unlink()
    lufs, peak = measure_lufs(out / "video.mp4")
    return total, lufs, peak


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
    (out / "script.txt").write_text("\n".join(display_text(s[1]) for s in slides), encoding="utf-8")
    if args.no_audio:
        return print(f"完成（無影片）：{out}（模板 {name}）")

    total, lufs, peak = produce(slides, out, args.voice)
    if not args.template:  # 手動指定模板不算進輪替
        write_rotation(out_root, st, name, title, out.name)
    print(f"完成：{out}（{total:.0f} 秒）")
    print(f"模板：{name}　響度 {lufs} LUFS　真峰值 {peak} dBFS")
    print(title)


if __name__ == "__main__":
    main()
