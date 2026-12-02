"""產生 src/lib/thsr/timetable.json：高鐵時刻表整理檔（2026-12-02，高鐵待避／車次編號小工具用）。

來源：台灣高鐵官網「時刻表與票價」頁公開下載的《時刻表 PDF》（例：2026/2/2 起適用）。
  https://www.thsrc.com.tw/ArticleContent/a3b630bb-1066-4352-a1ef-58c7b4e8ef7c
  交通部 TDX 的高鐵時刻表 API 一定要金鑰（不帶金鑰回 401，2026-12-02 實測），所以改解析官網 PDF。
用法：python scripts/build-thsr-timetable.py              （從官網找最新的「…起適用時刻表.pdf」下載）
      python scripts/build-thsr-timetable.py --pdf 檔案.pdf --effective 2026-02-02 --printed 2025-12-29
需要 pymupdf（pip install pymupdf）。PDF 版面：第 1 頁北上、第 2 頁南下，各兩欄；
表頭 12 站、車次、一～日（有圓點＝只在那幾天行駛，沒圓點＝每日行駛）。表上的時間是「出發時間，終點站為抵達時間」。
驗證：南下車次全是奇數、北上全是偶數；每班的時間沿行駛方向遞增；對不上就失敗，不猜。
"""
import argparse, json, os, re, sys, urllib.request

import pymupdf

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "src", "lib", "thsr", "timetable.json")
PAGE = "https://www.thsrc.com.tw/ArticleContent/a3b630bb-1066-4352-a1ef-58c7b4e8ef7c"
# 南港(0)→左營(11)
ZH = ["南港", "台北", "板橋", "桃園", "新竹", "苗栗", "台中", "彰化", "雲林", "嘉義", "台南", "左營"]
EN = ["Nangang", "Taipei", "Banqiao", "Taoyuan", "Hsinchu", "Miaoli", "Taichung", "Changhua", "Yunlin", "Chiayi", "Tainan", "Zuoying"]


def fetch_latest():
    html = urllib.request.urlopen(PAGE, timeout=30).read().decode("utf-8")
    m = re.search(r'href="(/Attachment/Download\?[^"]+)"[^>]*title="(\d{4})/(\d{1,2})/(\d{1,2})起適用時刻表\.pdf', html)
    if not m:
        sys.exit("找不到「…起適用時刻表.pdf」連結：官網版面可能改了，請用 --pdf 指定檔案")
    url = "https://www.thsrc.com.tw" + m.group(1).replace("&amp;", "&")
    pdf = urllib.request.urlopen(url, timeout=60).read()
    eff = f"{m.group(2)}-{int(m.group(3)):02d}-{int(m.group(4)):02d}"
    return pdf, eff


def parse(doc):
    out = []
    for pi, dirn in ((0, "N"), (1, "S")):
        p = doc[pi]
        W = p.get_text("words")
        allh = [w for w in W if 40 < w[1] < 58 and len(w[4]) == 1]
        hdr = [w for w in allh if w[4] in "南港台北板橋桃園新竹苗栗中彰化雲林嘉義左營"]
        cars = sorted([w for w in allh if w[4] == "車" and w[0] < 1200], key=lambda w: w[0])
        for ci, car in enumerate(cars):
            x0 = car[0] - 5
            x1 = cars[ci + 1][0] - 5 if ci + 1 < len(cars) else x0 + (560 if pi == 1 else 520)
            ph = sorted([w for w in hdr if x0 <= w[0] < x1], key=lambda w: w[0])
            cols = []
            for a, b in zip(ph[0::2], ph[1::2]):
                cols.append((ZH.index(a[4] + b[4]), (a[0] + b[2]) / 2))
            assert len(cols) == 12, (pi, ci, len(cols))
            body = [w for w in W if x0 <= w[0] < x1 and 58 < w[1] < 570]
            days = sorted([w for w in W if 40 < w[1] < 58 and w[4] in "一二三四五六日" and x0 <= w[0] < x1], key=lambda w: w[0])
            dcx = [(w[0] + w[2]) / 2 for w in days]
            assert len(dcx) == 7, (pi, ci, len(dcx))
            anchors = [w for w in body if re.fullmatch(r"\d{3,4}", w[4]) and w[0] < x0 + 60]
            for an in anchors:
                ay = (an[1] + an[3]) / 2
                ws = [w for w in body if abs((w[1] + w[3]) / 2 - ay) < 3.5]
                times = {}
                for w in ws:
                    if re.fullmatch(r"\d\d:\d\d", w[4]):
                        cx = (w[0] + w[2]) / 2
                        st = min(cols, key=lambda c: abs(c[1] - cx))
                        assert abs(st[1] - cx) < 14, (an, w)
                        times[st[0]] = int(w[4][:2]) * 60 + int(w[4][3:])
                dd = [0] * 7
                for w in ws:
                    if w[4] in ("•", "●", "·"):
                        cx = (w[0] + w[2]) / 2
                        dd[min(range(7), key=lambda k: abs(dcx[k] - cx))] = 1
                out.append((int(an[4]), dirn, times, dd))
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--pdf")
    ap.add_argument("--effective")
    ap.add_argument("--printed")
    a = ap.parse_args()
    if a.pdf:
        data = open(a.pdf, "rb").read()
        eff = a.effective
    else:
        data, eff = fetch_latest()
    doc = pymupdf.open(stream=data, filetype="pdf")
    text = doc[0].get_text()
    printed = a.printed
    m = re.search(r"發行日期：(\d{4})/(\d{1,2})/(\d{1,2})", text)
    if m:
        printed = f"{m.group(1)}-{int(m.group(2)):02d}-{int(m.group(3)):02d}"
    if not eff:
        sys.exit("缺 --effective（適用日 YYYY-MM-DD）")
    rows = parse(doc)
    trains = []
    for no, dirn, times, dd in rows:
        assert (no % 2 == 1) == (dirn == "S"), f"車次奇偶與方向不符：{no} {dirn}"
        order = sorted(times, reverse=(dirn == "N"))  # 南下 0→11、北上 11→0
        assert len(order) >= 2, no
        prev, add, stops = -1, 0, []
        for s in order:
            t = times[s] + add
            if t < prev:
                add += 1440
                t += 1440
            assert t >= prev, f"時間倒退：{no}"
            prev = t
            stops.append([s, t])
        trains.append({"no": no, "dir": dirn, "stops": stops, "days": dd if any(dd) else None})
    nos = [t["no"] for t in trains]
    assert len(nos) == len(set(nos)), "車次重複"
    trains.sort(key=lambda t: (t["dir"], t["stops"][0][1], t["no"]))
    out = {
        "source": {"label": "台灣高鐵「時刻表與票價」頁的時刻表 PDF", "labelEn": "THSRC timetable PDF (Schedules and Fares page)", "url": PAGE},
        "effective": eff,
        "printed": printed,
        "stations": [{"zh": z, "en": e} for z, e in zip(ZH, EN)],
        "trains": trains,
    }
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
        f.write("\n")
    print(f"{len(trains)} 班（南下 {sum(t['dir']=='S' for t in trains)}、北上 {sum(t['dir']=='N' for t in trains)}），適用 {eff}，發行 {printed}")


main()
