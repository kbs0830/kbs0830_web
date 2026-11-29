#!/usr/bin/env python3
"""雷達週報短片產生器（YouTube Shorts，直式 1080x1920）。

資料：data/radar.json 的每日統計（機型、航空公司、架數）。腳本用固定模板組旁白，不呼叫 LLM，所以數字不會被編。
配音：edge-tts（微軟線上 TTS，只送出「公開統計數字的句子」）。合成：Pillow 畫面＋ffmpeg（imageio-ffmpeg 內附，不用另外裝）。
輸出：data/radar-video/<結束日>/ → video.mp4、cover.png、meta.txt（標題／說明／標籤）。

隱私：只用每日統計，不畫地圖、不寫接收器位置與涵蓋範圍（見 CLAUDE.md 與 memory「自家雷達的位置隱私」）。

用法：python3 scripts/radar-weekly-video.py [--days 7] [--voice zh-TW-HsiaoChenNeural] [--no-audio]
依賴：pip install --user edge-tts imageio-ffmpeg Pillow
"""
import argparse
import asyncio
import json
import re
import subprocess
import sys
from collections import Counter
from datetime import date
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
W, H = 1080, 1920
BG, SURFACE, TEXT, MUTED, ACCENT = "#fafaf8", "#f0ede8", "#1a1a1a", "#6b6b6b", "#2d5a8e"
FONT_REG, FONT_BOLD = "C:/Windows/Fonts/msjh.ttc", "C:/Windows/Fonts/msjhbd.ttc"

AIRLINES = {
    "CAL": "中華航空", "EVA": "長榮航空", "TTW": "台灣虎航", "SJX": "星宇航空", "UIA": "立榮航空",
    "MDA": "華信航空", "AIQ": "亞洲航空", "HVN": "越南航空", "VJC": "越捷航空", "CPA": "國泰航空",
    "KAL": "大韓航空", "AAR": "韓亞航空", "JAL": "日本航空", "ANA": "全日空", "APJ": "樂桃航空",
    "JJP": "捷星日本", "CEB": "宿霧太平洋", "PAL": "菲律賓航空", "SIA": "新加坡航空", "SJX ": "星宇航空",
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


def font(size, bold=False):
    return ImageFont.truetype(FONT_BOLD if bold else FONT_REG, size)


def spoken_code(code):
    """機型代碼念成『A 三二一』，避免 TTS 念成三百二十一。"""
    digits = "零一二三四五六七八九"
    return re.sub(r"\d", lambda m: digits[int(m.group())], code)


def type_label(code):
    return TYPES.get(code, code)


def type_spoken(code):
    label = TYPES.get(code, code)
    return spoken_code(label).replace("-", " ").replace("neo", " neo")


def airline_label(code):
    return AIRLINES.get(code.strip(), code)


# ---------- 資料 ----------
def load_week(n_days):
    data = json.loads((ROOT / "data" / "radar.json").read_text(encoding="utf-8"))
    days = data["days"]
    # 接收器離線的日子（online==0 或 unique==0）不算進去，不然平均會被拉低、也會誤導
    today = date.today().isoformat()  # 今天還沒結束，數字不完整，不算
    keys = [k for k in sorted(days) if days[k].get("unique", 0) > 0 and k < today][-n_days:]
    types, airlines = Counter(), Counter()
    for k in keys:
        types.update(days[k].get("types", {}))
        airlines.update(days[k].get("airlines", {}))
    return keys, days, types, airlines


def md(k):
    return f"{int(k[5:7])}/{int(k[8:10])}"


def md_spoken(k):
    return f"{int(k[5:7])}月{int(k[8:10])}日"


# ---------- 畫面 ----------
def base(title, sub=None):
    im = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(im)
    d.rectangle([80, 150, 80 + 64, 154], fill=ACCENT)
    d.text((80, 190), title, font=font(76, True), fill=TEXT)
    if sub:
        d.text((80, 300), sub, font=font(38), fill=MUTED)
    d.text((80, H - 120), "kbs0830.com/radar", font=font(38), fill=MUTED)
    return im, d


def slide_title(keys, total):
    im, d = base("雷達週報")
    d.text((80, 330), "Radar Weekly", font=font(46), fill=MUTED)
    d.text((80, 760), f"{md(keys[0])} – {md(keys[-1])}", font=font(120, True), fill=ACCENT)
    d.text((80, 940), "我家自架的 ADS-B 雷達", font=font(56), fill=TEXT)
    d.text((80, 1030), f"這一週收到 {total} 架次飛機", font=font(56), fill=TEXT)
    return im


def slide_daily(keys, days):
    im, d = base("每天收到幾架", "同一架飛機一天只算一次")
    vals = [days[k]["unique"] for k in keys]
    top = max(vals)
    x0, y_base, bar_w, gap = 100, 1500, 90, 30
    for i, (k, v) in enumerate(zip(keys, vals)):
        h = int(800 * v / top)
        x = x0 + i * (bar_w + gap)
        d.rectangle([x, y_base - h, x + bar_w, y_base], fill=ACCENT if v == top else SURFACE)
        d.text((x + bar_w / 2, y_base - h - 20), str(v), font=font(36, True), fill=TEXT, anchor="ms")
        d.text((x + bar_w / 2, y_base + 20), md(k), font=font(30), fill=MUTED, anchor="mt")
    return im


def slide_ranking(title, sub, rows):
    """rows: [(label, count)]"""
    im, d = base(title, sub)
    top = max(c for _, c in rows)
    y = 460
    for i, (label, c) in enumerate(rows):
        d.text((80, y), label, font=font(52, True), fill=TEXT)
        d.text((W - 80, y), f"{c}", font=font(52, True), fill=ACCENT if i == 0 else TEXT, anchor="ra")
        d.rectangle([80, y + 90, 80 + int((W - 160) * c / top), y + 110], fill=ACCENT if i == 0 else SURFACE)
        y += 230
    return im


def slide_notable(items):
    im, d = base("少見的機型", "這一週有出現")
    y = 520
    for code, c in items:
        d.text((80, y), type_label(code), font=font(80, True), fill=ACCENT)
        d.text((80, y + 110), f"出現 {c} 次", font=font(44), fill=MUTED)
        y += 270
    return im


def slide_outro():
    im, d = base("想看即時的？")
    d.text((80, 700), "完整即時雷達", font=font(72), fill=TEXT)
    d.text((80, 810), "kbs0830.com/radar", font=font(84, True), fill=ACCENT)
    d.text((80, 980), "連結在說明欄", font=font(48), fill=MUTED)
    d.text((80, 1100), "訂閱，每週一起看天上的飛機", font=font(48), fill=MUTED)
    return im


# ---------- 組內容 ----------
def build(keys, days, types, airlines):
    total = sum(days[k]["unique"] for k in keys)
    best = max(keys, key=lambda k: days[k]["unique"])
    top_types = types.most_common(5)
    top_air = airlines.most_common(5)
    notable = [(c, n) for c, n in sorted(types.items(), key=lambda a: a[1]) if c in NOTABLE][:3]

    slides = []  # (image, narration)
    slides.append((
        slide_title(keys, total),
        f"這是我家自架雷達的本週週報。{md_spoken(keys[0])}到{md_spoken(keys[-1])}，一共收到{total}架次飛機。",
    ))
    slides.append((
        slide_daily(keys, days),
        f"每天收到的架數在這裡。最忙的一天是{md_spoken(best)}，收到{days[best]['unique']}架。",
    ))
    t1 = top_types[0]
    slides.append((
        slide_ranking("最常出現的機型", "本週前五名", [(type_label(c), n) for c, n in top_types]),
        f"最常看到的機型是{type_spoken(t1[0])}，一共{t1[1]}架次。"
        + (f"第二名是{type_spoken(top_types[1][0])}，{top_types[1][1]}架次。" if len(top_types) > 1 else ""),
    ))
    a1 = top_air[0]
    slides.append((
        slide_ranking("最常出現的航空公司", "本週前五名", [(airline_label(c), n) for c, n in top_air]),
        f"航空公司方面，{airline_label(a1[0])}最多，{a1[1]}架次。"
        + (f"{airline_label(top_air[1][0])}第二，{top_air[1][1]}架次。" if len(top_air) > 1 else ""),
    ))
    if notable:
        names = "、".join(type_spoken(c) for c, _ in notable)
        slides.append((slide_notable(notable), f"這週也有比較少見的機型：{names}。"))
    slides.append((
        slide_outro(),
        "想看即時的雷達畫面，連結在說明欄。訂閱我，每週一起看天上的飛機。",
    ))

    title = f"【雷達週報】{md(keys[0])}–{md(keys[-1])} 自架雷達收到 {total} 架次，最多是 {type_label(t1[0])}"
    desc = (
        f"我家自架 ADS-B 雷達的本週統計：{md(keys[0])}–{md(keys[-1])} 共 {total} 架次。\n"
        f"最常見機型 {type_label(t1[0])}、最常見航空公司 {airline_label(a1[0])}。\n\n"
        "即時雷達：https://kbs0830.com/radar\n"
        "接收器怎麼做的：https://kbs0830.com/projects/fr24-receiver\n\n"
        "旁白為 AI 合成語音；數字來自自架接收器的統計。\n"
        "#ADS-B #飛機 #雷達 #航空 #Shorts"
    )
    return slides, title, desc


# ---------- 影音 ----------
def ffmpeg_exe():
    import imageio_ffmpeg
    return imageio_ffmpeg.get_ffmpeg_exe()


def audio_seconds(path):
    out = subprocess.run([ffmpeg_exe(), "-i", str(path)], capture_output=True, text=True).stderr
    m = re.search(r"Duration: (\d+):(\d+):([\d.]+)", out)
    return int(m[1]) * 3600 + int(m[2]) * 60 + float(m[3])


async def tts(text, path, voice):
    import edge_tts
    await edge_tts.Communicate(text, voice, rate="-5%").save(str(path))


def run(cmd):
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode != 0:
        sys.exit(f"ffmpeg 失敗：\n{r.stderr[-1500:]}")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--days", type=int, default=7)
    ap.add_argument("--voice", default="zh-TW-HsiaoChenNeural")
    ap.add_argument("--no-audio", action="store_true", help="只輸出畫面與 meta，不配音不合成")
    args = ap.parse_args()

    keys, days, types, airlines = load_week(args.days)
    if len(keys) < 3:
        sys.exit("有資料的天數少於 3 天，不產生週報")
    slides, title, desc = build(keys, days, types, airlines)

    out = ROOT / "data" / "radar-video" / keys[-1]
    out.mkdir(parents=True, exist_ok=True)
    (out / "meta.txt").write_text(f"{title}\n\n{desc}\n", encoding="utf-8")
    slides[0][0].save(out / "cover.png")

    clips = []
    for i, (im, text) in enumerate(slides):
        png = out / f"s{i}.png"
        im.save(png)
        (out / f"s{i}.txt").write_text(text, encoding="utf-8")
        if args.no_audio:
            continue
        mp3, clip = out / f"s{i}.mp3", out / f"s{i}.mp4"
        asyncio.run(tts(text, mp3, args.voice))
        dur = audio_seconds(mp3) + 0.5
        run([ffmpeg_exe(), "-y", "-loop", "1", "-framerate", "30", "-i", str(png), "-i", str(mp3),
             "-t", f"{dur:.2f}", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", "-af", "apad", str(clip)])
        clips.append(clip)

    if clips:
        lst = out / "list.txt"
        lst.write_text("".join(f"file '{c.name}'\n" for c in clips), encoding="utf-8")
        run([ffmpeg_exe(), "-y", "-f", "concat", "-safe", "0", "-i", str(lst), "-c", "copy", str(out / "video.mp4")])
        for c in clips:
            c.unlink()
            c.with_suffix(".mp3").unlink()
        lst.unlink()
    print(f"完成：{out}")
    print(title)


if __name__ == "__main__":
    main()
