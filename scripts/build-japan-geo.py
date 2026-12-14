#!/usr/bin/env python3
"""日本 47 都道府縣底圖：Natural Earth admin-1（10m）→ src/shared/japan-map/geo-pref.json（2026-12-14）。

來源：Natural Earth「Admin 1 – States, Provinces」1:10m（public domain，https://www.naturalearthdata.com/about/terms-of-use/）。
  原始檔是全世界的 shapefile（zip 約 15MB）。這支自己讀 .shp／.dbf（不用另裝套件），只留 adm0_a3 = JPN 的 47 筆。
處理：
  - 等距投影：經度乘 cos36°，再縮放成寬 1000 的 viewBox、座標取整數（地圖最大也就畫 1000px 寬，1 單位＝1px 以內）。
  - Douglas-Peucker 簡化（TOL 度）、丟掉跨度小於 MIN_SPAN 度的小島。
  - 東京都只留本州＋伊豆大島附近（北緯 34.2° 以北），小笠原、伊豆南部離島不畫。
  - 沖繩縣搬到左上角的小圖框（跟台灣選舉地圖把金門馬祖放左側一樣），框線另外存 inset；大東群島不畫。
輸出：{"vb":[0,0,W,H],"inset":"M…","p":{"01":{"d":"M…Z","a":[x,y]},…}}；鍵是 JIS 都道府縣代碼（01 北海道～47 沖繩）。

用法：python3 scripts/build-japan-geo.py 已下載的.zip   （沒給就從 naciscdn 下載到暫存資料夾）
"""

import io
import json
import math
import struct
import subprocess
import sys
import tempfile
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "src" / "shared" / "japan-map" / "geo-pref.json"
NE_URL = "https://naciscdn.org/naturalearth/10m/cultural/ne_10m_admin_1_states_provinces.zip"
COS = math.cos(math.radians(36))
TOL = 0.018
MIN_SPAN = 0.07
WIDTH = 1000
# 沖繩搬家：(經度位移, 緯度位移)。原本在 122.9～128.4°E、24～27.9°N，搬到日本海上方（北海道西邊的空白處）
OKI_SHIFT = (6.6, 16.4)


def read_dbf(buf: bytes) -> list[dict]:
    n = struct.unpack("<I", buf[4:8])[0]
    hlen, rlen = struct.unpack("<HH", buf[8:12])
    fields = []
    pos = 32
    while buf[pos] != 0x0D:
        name = buf[pos : pos + 11].split(b"\0")[0].decode("ascii")
        flen = buf[pos + 16]
        fields.append((name, flen))
        pos += 32
    out = []
    for i in range(n):
        rec = buf[hlen + i * rlen : hlen + (i + 1) * rlen]
        off = 1
        row = {}
        for name, flen in fields:
            row[name] = rec[off : off + flen].decode("utf-8", "replace").replace("\0", "").strip()
            off += flen
        out.append(row)
    return out


def read_polygon(shp: bytes, shx: bytes, i: int) -> list[list[tuple[float, float]]]:
    off = struct.unpack(">i", shx[100 + i * 8 : 104 + i * 8])[0] * 2
    content = off + 8
    stype = struct.unpack("<i", shp[content : content + 4])[0]
    if stype == 0:
        return []
    if stype != 5:
        raise ValueError(f"第 {i} 筆不是多邊形（type {stype}）")
    nparts, npts = struct.unpack("<ii", shp[content + 36 : content + 44])
    parts = list(struct.unpack(f"<{nparts}i", shp[content + 44 : content + 44 + 4 * nparts]))
    p0 = content + 44 + 4 * nparts
    xy = struct.unpack(f"<{2 * npts}d", shp[p0 : p0 + 16 * npts])
    pts = [(xy[2 * k], xy[2 * k + 1]) for k in range(npts)]
    parts.append(npts)
    return [pts[parts[k] : parts[k + 1]] for k in range(nparts)]


def rdp(pts: list[tuple[float, float]], eps: float) -> list[tuple[float, float]]:
    if len(pts) < 3:
        return pts
    keep = [False] * len(pts)
    keep[0] = keep[-1] = True
    stack = [(0, len(pts) - 1)]
    while stack:
        i, j = stack.pop()
        if j <= i + 1:
            continue
        (ax, ay), (bx, by) = pts[i], pts[j]
        dx, dy = bx - ax, by - ay
        norm = math.hypot(dx, dy)
        best, bk = -1.0, -1
        for k in range(i + 1, j):
            px, py = pts[k]
            d = abs(dy * (px - ax) - dx * (py - ay)) / norm if norm else math.hypot(px - ax, py - ay)
            if d > best:
                best, bk = d, k
        if best > eps:
            keep[bk] = True
            stack += [(i, bk), (bk, j)]
    return [p for p, k in zip(pts, keep) if k]


def span(r):
    xs, ys = [p[0] for p in r], [p[1] for p in r]
    return max(max(xs) - min(xs), max(ys) - min(ys))


def centroid(r):
    a = cx = cy = 0.0
    for (x0, y0), (x1, y1) in zip(r, r[1:] + r[:1]):
        c = x0 * y1 - x1 * y0
        a += c
        cx += (x0 + x1) * c
        cy += (y0 + y1) * c
    if abs(a) < 1e-12:
        return sum(p[0] for p in r) / len(r), sum(p[1] for p in r) / len(r)
    return cx / (3 * a), cy / (3 * a)


def area(r):
    return abs(sum(x0 * y1 - x1 * y0 for (x0, y0), (x1, y1) in zip(r, r[1:] + r[:1]))) / 2


def main() -> int:
    sys.stdout.reconfigure(encoding="utf-8")
    if len(sys.argv) > 1:
        zpath = Path(sys.argv[1])
    else:
        zpath = Path(tempfile.gettempdir()) / "ne_10m_admin_1_states_provinces.zip"
        if not zpath.exists():
            subprocess.run(["curl", "-s", "-L", "--fail", "-o", str(zpath), NE_URL], check=True)
    z = zipfile.ZipFile(zpath)
    base = "ne_10m_admin_1_states_provinces"
    recs = read_dbf(z.read(f"{base}.dbf"))
    shp, shx = z.read(f"{base}.shp"), z.read(f"{base}.shx")
    version = z.read(f"{base}.VERSION.txt").decode().strip()

    prefs: dict[str, list] = {}
    for i, r in enumerate(recs):
        if r.get("adm0_a3") != "JPN":
            continue
        iso = r.get("iso_3166_2", "")
        if not iso.startswith("JP-"):
            continue
        code = iso[3:].zfill(2)
        rings = []
        for ring in read_polygon(shp, shx, i):
            if span(ring) < MIN_SPAN:
                continue
            cx, cy = centroid(ring)
            if code == "13" and cy < 34.2:
                continue  # 伊豆南部、小笠原
            if code == "47":
                if cx > 130.5:
                    continue  # 大東群島
                ring = [(x + OKI_SHIFT[0], y + OKI_SHIFT[1]) for x, y in ring]
            ring = rdp(ring, TOL)
            if len(ring) >= 4:
                rings.append(ring)
        prefs.setdefault(code, []).extend(rings)
    if len(prefs) != 47:
        raise SystemExit(f"只找到 {len(prefs)} 個都道府縣：{sorted(prefs)}")

    allp = [p for rs in prefs.values() for r in rs for p in r]
    lon0 = min(p[0] for p in allp)
    lat1 = max(p[1] for p in allp)
    lon1 = max(p[0] for p in allp)
    lat0 = min(p[1] for p in allp)
    pad = 0.15
    scale = WIDTH / ((lon1 - lon0 + 2 * pad) * COS)
    X = lambda lon: round((lon - lon0 + pad) * COS * scale)  # noqa: E731
    Y = lambda lat: round((lat1 - lat + pad) * scale)  # noqa: E731
    H = Y(lat0 - pad)

    out = {}
    npts = 0
    for code in sorted(prefs):
        rings = prefs[code]
        d = ""
        for r in rings:
            pts = []
            for x, y in r[:-1] if r[0] == r[-1] else r:
                q = (X(x), Y(y))
                if not pts or pts[-1] != q:
                    pts.append(q)
            if len(pts) < 3:
                continue
            npts += len(pts)
            d += "M" + "L".join(f"{x} {y}" for x, y in pts) + "Z"
        big = max(rings, key=area)
        cx, cy = centroid(big)
        out[code] = {"d": d, "a": [X(cx), Y(cy)]}
    # 沖繩小圖框：沖繩所有點的外框再留一點邊
    oki = [p for r in prefs["47"] for p in r]
    fx0, fx1 = X(min(p[0] for p in oki)) - 14, X(max(p[0] for p in oki)) + 14
    fy0, fy1 = Y(max(p[1] for p in oki)) - 14, Y(min(p[1] for p in oki)) + 14
    inset = f"M{fx0} {fy0}H{fx1}V{fy1}H{fx0}Z"
    geo = {"vb": [0, 0, WIDTH, H], "inset": inset, "source": f"Natural Earth admin-1 10m v{version}", "p": out}
    OUT.parent.mkdir(parents=True, exist_ok=True)
    text = json.dumps(geo, ensure_ascii=False, separators=(",", ":")) + "\n"
    OUT.write_text(text, encoding="utf-8")
    print(f"寫入 {OUT.relative_to(ROOT)}：47 個都道府縣、{npts} 點、{len(text.encode()) // 1024} KB，viewBox 0 0 {WIDTH} {H}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
