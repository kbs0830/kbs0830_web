#!/usr/bin/env python3
"""雷達週報短片產生器（YouTube Shorts，直式 1080x1920，動畫＋AI 配音）。

資料：data/radar.json 的每日統計（機型、航空公司、架數）。腳本用固定模板組旁白，不呼叫 LLM，所以數字不會被編。
配音：edge-tts（微軟線上 TTS，只送出「公開統計數字的句子」）。畫面：Pillow 逐格畫（長條圖長出來、數字跳動、旋轉雷達），
合成：ffmpeg（imageio-ffmpeg 內附，不用另外裝）。
輸出：data/radar-video/<結束日>/ → video.mp4、cover.png、meta.txt（標題／說明／標籤）、script.txt（旁白稿）。

隱私：只用每日統計，不畫地圖、不寫接收器位置與涵蓋範圍（見 CLAUDE.md 與 memory「自家雷達的位置隱私」）。

用法：python3 scripts/radar-weekly-video.py [--days 7] [--voice zh-TW-HsiaoYuNeural] [--no-audio]
聲音可換：zh-TW-HsiaoChenNeural（女，預設）、zh-TW-HsiaoYuNeural（女）、zh-TW-YunJheNeural（男，2026-11-29 實測收不到音訊）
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


def type_spoken(code):
    return spoken_code(TYPES.get(code, code)).replace("-", " ").replace("neo", " neo")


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
    return keys, days, types, airlines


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
def slide_title(keys, total):
    def draw(t, gt, gtotal):
        im, d = frame(t, gt, gtotal, "雷達週報", "Radar Weekly")
        text_in(d, 80, 620, f"{md(keys[0])} – {md(keys[-1])}", font(64, True), MUTED, t, 0.1)
        text_in(d, 80, 760, "這週天上飛過", font(84), TEXT, t, 0.2)
        n = count_up(total, t, 0.3, 1.0)
        pop = 1 + 0.06 * math.sin(min(1, max(0, (t - 1.3) / 0.4)) * math.pi)  # 數字到位時彈一下
        d.text((80, 900), f"{n}", font=font(int(330 * pop), True), fill=ACCENT)
        text_in(d, 80, 1290, "架次飛機", font(84), TEXT, t, 0.5)
        text_in(d, 80, 1420, "我家自架 ADS-B 雷達全部收進來", font(44), MUTED, t, 0.8)
        return im
    return draw


def slide_daily(keys, days):
    vals = [days[k]["unique"] for k in keys]
    top = max(vals)

    def draw(t, gt, gtotal):
        im, d = frame(t, gt, gtotal, "每天收到幾架", "同一架飛機一天只算一次")
        x0, y_base, bar_w, gap = 100, 1500, 90, 30
        for i, (k, v) in enumerate(zip(keys, vals)):
            a = prog(t, 0.25 + i * 0.07, 0.5)
            h = int(800 * v / top * a)
            x = x0 + i * (bar_w + gap)
            d.rectangle([x, y_base - h, x + bar_w, y_base], fill=ACCENT if v == top else SURFACE)
            if a > 0.05:
                d.text((x + bar_w / 2, y_base - h - 20), str(int(round(v * a))), font=font(36, True), fill=TEXT, anchor="ms")
            d.text((x + bar_w / 2, y_base + 20), md(k), font=font(30), fill=MUTED, anchor="mt")
        text_in(d, 80, 420, "最忙！", font(64, True), ACCENT, t, 1.0)
        return im
    return draw


def slide_ranking(title, sub, rows):
    top = max(c for _, c in rows)

    def draw(t, gt, gtotal):
        im, d = frame(t, gt, gtotal, title, sub)
        y = 460
        for i, (label, c) in enumerate(rows):
            st = 0.2 + i * 0.16
            a = prog(t, st, 0.35)
            col = ACCENT if i == 0 else TEXT
            if a > 0:
                d.text((80 - 60 * (1 - a), y), label, font=font(52, True), fill=mix(BG, TEXT, a))
                d.text((W - 80, y), str(count_up(c, t, st, 0.6)), font=font(52, True), fill=mix(BG, col, a), anchor="ra")
                bw = int((W - 160) * c / top * prog(t, st, 0.6))
                d.rectangle([80, y + 90, 80 + bw, y + 110], fill=ACCENT if i == 0 else SURFACE)
            y += 230
        return im
    return draw


def slide_notable(items):
    def draw(t, gt, gtotal):
        im, d = frame(t, gt, gtotal, "少見的稀客", "這一週有出現")
        y = 520
        for i, (code, c) in enumerate(items):
            st = 0.2 + i * 0.3
            text_in(d, 80, y, type_label(code), font(100, True), ACCENT, t, st, rise=80, dur=0.4)
            text_in(d, 80, y + 130, f"出現 {c} 次", font(44), MUTED, t, st + 0.1)
            y += 300
        return im
    return draw


def slide_outro():
    def draw(t, gt, gtotal):
        im, d = frame(t, gt, gtotal, "想看即時的？")
        text_in(d, 80, 700, "完整即時雷達", font(72), TEXT, t, 0.15)
        text_in(d, 80, 810, "kbs0830.com/radar", font(84, True), ACCENT, t, 0.3)
        w = 880 * (0.55 + 0.45 * (0.5 + 0.5 * math.sin(t * 5)))  # 底線呼吸
        d.rectangle([80, 925, 80 + int(w), 931], fill=ACCENT)
        text_in(d, 80, 1010, "連結在說明欄", font(48), MUTED, t, 0.6)
        a = prog(t, 0.9, 0.35)
        if a > 0:
            d.rounded_rectangle([80, 1150, 80 + int(560 * a), 1270], radius=12, fill=ACCENT)
            if a > 0.8:
                d.text((360, 1210), "訂閱 · 每週更新", font=font(46, True), fill="#ffffff", anchor="mm")
        return im
    return draw


# ---------- 組內容 ----------
def build(keys, days, types, airlines):
    total = sum(days[k]["unique"] for k in keys)
    best = max(keys, key=lambda k: days[k]["unique"])
    top_types = types.most_common(5)
    top_air = airlines.most_common(5)
    notable = [(c, n) for c, n in sorted(types.items(), key=lambda a: a[1]) if c in NOTABLE][:3]
    t1, a1 = top_types[0], top_air[0]

    # (畫面函式, 旁白, 語速, 音高)：旁白短而有力，語速與音高每段不同，抑揚頓挫
    slides = [
        (slide_title(keys, total), f"這週天上，飛過{total}架次！我家自架的雷達，全都收進來了！", "+34%", "+6Hz"),
        (slide_daily(keys, days), f"最瘋狂的是{md_spoken(best)}！一天就{days[best]['unique']}架！", "+30%", "+4Hz"),
        (slide_ranking("最常出現的機型", "本週前五名", [(type_label(c), n) for c, n in top_types]),
         f"機型冠軍，{type_spoken(t1[0])}！{t1[1]}架次！"
         + (f"亞軍是{type_spoken(top_types[1][0])}，{top_types[1][1]}架次！" if len(top_types) > 1 else ""), "+30%", "+3Hz"),
        (slide_ranking("最常出現的航空公司", "本週前五名", [(airline_label(c), n) for c, n in top_air]),
         f"航空公司呢？{airline_label(a1[0])}稱霸，{a1[1]}架次！"
         + (f"{airline_label(top_air[1][0])}緊追在後，{top_air[1][1]}架次！" if len(top_air) > 1 else ""), "+30%", "+3Hz"),
    ]
    if notable:
        names = "、".join(type_spoken(c) for c, _ in notable)
        slides.append((slide_notable(notable), f"還有稀客！{names}，這週也露臉了！", "+28%", "+5Hz"))
    slides.append((slide_outro(), "想看即時畫面？連結在說明欄！訂閱我，每週一起看飛機！", "+30%", "+5Hz"))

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
        pr.stdin.write(draw(t * 1.3, gt0 + t, gtotal).tobytes())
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
    ap.add_argument("--voice", default="zh-TW-HsiaoChenNeural")
    ap.add_argument("--no-audio", action="store_true", help="只輸出封面與 meta，不配音不合成")
    args = ap.parse_args()

    keys, days, types, airlines = load_week(args.days)
    if len(keys) < 3:
        sys.exit("有資料的天數少於 3 天，不產生週報")
    slides, title, desc = build(keys, days, types, airlines)

    out = ROOT / "data" / "radar-video" / keys[-1]
    out.mkdir(parents=True, exist_ok=True)
    (out / "meta.txt").write_text(f"{title}\n\n{desc}\n", encoding="utf-8")
    slides[0][0](1.8, 1.8, 30).save(out / "cover.png")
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
