#!/usr/bin/env python3
"""高雄交通事故統計：下載警政署「傷亡道路交通事故資料」（107～114 年），只留高雄市，彙整成 public/accidents/kaohsiung.json（2026-11-30）。

資料來源：政府資料開放平臺「xxx年傷亡道路交通事故資料」（提供機關：警政署，授權：政府資料開放授權條款第 1 版）。
  A1＝造成人員當場或 24 小時內死亡的事故；A2＝造成人員受傷或超過 24 小時才死亡的事故。
  每年一個 ZIP（約 30～45 MB，解壓後 450～610 MB）：A1 一個 CSV、A2 每月一個 CSV；UTF-8（有 BOM）。
  ⚠️ 每一列是「一位當事者」，不是一起事故——同一起事故會有 2～16 列（當事者順位 1、2、3…）。這支腳本先把列合併成事故再統計。

為什麼用 curl 下載：opdadm.moi.gov.tw 的憑證缺 Subject Key Identifier，Python 3.14 的 ssl 驗證不過；
不為了這個把憑證驗證關掉，改呼叫系統的 curl（Windows 10 起內建）。

輸出（public/accidents/kaohsiung.json，彙整後約幾百 KB，不含任何一起事故的日期或個資）：
  years、geo（高雄各行政區的邊界，取自選舉地圖的鄉鎮界）、cells（熱點格子）、hotspots（各年排行）、
  yearly／hourly／weekHour／causes／involve／form／ages。座標用地圖座標（跟 geo 同一把尺）。

新增一年：手動的話在 DATASETS 加一行（民國年 → data.gov.tw 資料集編號）再重跑；原始 ZIP 快取在 --zip-dir，重跑不會重抓。
排程（--sync，scripts/accident-stats-update.ps1 每天呼叫）：警政署每年才上架一包（114 年那包 2026-03-06 才出現，更新頻率「不定期」），
  所以平常只做輕量檢查——（a）上一個完整年度的資料集還沒進 DATASETS 就用 data.gov.tw 的 REST API 往上掃新編號找它，
  （b）每包 ZIP 的大小（HEAD 的 Content-Length）跟上次建置時比。都沒變就什麼都不做；有變才重新下載變動的 ZIP、整批重建（約 5～10 分鐘）。
  狀態存在 --zip-dir/state.json：built＝上次「成功寫進 repo」時各年 ZIP 的大小，pending＝這次剛建好、等呼叫端確認 commit／push 成功後用 --accept-state 轉正
  （推失敗就不轉正，隔天會再重建，不會漏）。

用法（專案根目錄；只用標準函式庫＋系統 curl）：
  python3 scripts/build-kaohsiung-accidents.py [--zip-dir 資料夾]            手動重建
  python3 scripts/build-kaohsiung-accidents.py --sync --zip-dir 資料夾        排程用（沒新資料就直接結束）
  python3 scripts/build-kaohsiung-accidents.py --accept-state --zip-dir 資料夾  把 pending 轉成 built
  --force：不管有沒有變都重建並寫檔（generated 日期會更新）
"""

import argparse
import collections
import concurrent.futures
import csv
import datetime
import gzip
import io
import json
import math
import re
import subprocess
import sys
import tempfile
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "accidents" / "kaohsiung.json"
GEO = ROOT / "public" / "election" / "geo-town.json"
DATASETS = {107: 158862, 108: 158863, 109: 158864, 110: 158865, 111: 161199, 112: 167905, 113: 172969, 114: 177136}
CITY = "高雄市"

# 選舉地圖的鄉鎮界座標 ← 經緯度（線性近似；用「事故點落在自己所屬行政區多邊形內」的比例校準，不是公式推導）
# x = CX + KX * 經度、y = CY + KY * 緯度。校準時命中率約 85%（邊界是 2010 年版、簡化過，路名上的行政區也不一定等於事故所在區）
CX, KX, CY, KY = -8.8669, 0.98724, 1.30563, -1.05766
CELL = 0.002  # 熱點格子大小（度）：約 200 公尺，大致一個路口加周邊
TOP_N = 15  # 每個期間的熱點排行取幾名
MIN_HIT_RATE = 0.75  # 座標轉換的命中率低於這個就停（代表轉換壞了）
# 高雄市的經緯度範圍（含一點餘裕）。範圍外的座標是填錯的（原始資料裡有 (120.0, 22.0) 這種海上的點，甚至有台北的座標）
BBOX = (120.1, 121.1, 22.4, 23.55)
# 同一個「完全相同的座標」對到 ≥ 這麼多種不同的路口／路段，就是預設座標（地理編碼失敗時被填入同一個點），不是真的路口。
# 實測：2018 年有 1,284 起事故共用 (120.30152, 22.62716)、卻對應 1,161 種地點文字
MAX_PLACES_PER_POINT = 6
# 第二種預設座標：只有路名（「成功路 123 號前」）的事故被放在整條路的同一個點。特徵是「不同地點文字數 ÷ 事故數」很高：
# 真的路口大多 0.1～0.5（118 起只有 17 種寫法），預設點 0.8～0.98（144 起有 120 種、126 起有 124 種）。事故數太少（< MIN_N_FOR_RATIO）看不出來，不判。
MIN_N_FOR_RATIO = 20
MAX_VARIETY_RATIO = 0.65
# 第三種預設座標：座標有 ±10 公尺的抖動（2025 年的版本），「完全相同座標」看不出來。
# 但同一格（200 公尺）同一年裡會冒出一大堆互不相干的路名（實例：一格 162 起、162 種座標、混了光華二路／興中一路／三多二路…；
# 另一格同時有鳥松、鳳山、大樹、仁武、三民的路）。真的路口一格裡只會有 1～3 條路。
MIN_N_CELL_YEAR = 10
MIN_ROADS_CELL_YEAR = 12
MIN_ROAD_RATIO = 0.4
# 第四道：格子中心離任何行政區多邊形太遠（海上）就是定位錯。允許的距離（地圖座標單位，0.004 ≈ 400 公尺；邊界是簡化過的，沿海的真事故會落在線外一點點）
LAND_MARGIN = 0.004


# ───────────────────────── 下載 ─────────────────────────


def curl(url: str, out: Path | None = None) -> bytes:
    cmd = ["curl", "-s", "-L", "--max-time", "900", "-A", "Mozilla/5.0 (kbs0830 accident-stats build script)"]
    if out:
        cmd += ["-o", str(out)]
    r = subprocess.run([*cmd, url], capture_output=True, check=False)
    if r.returncode != 0:
        raise RuntimeError(f"curl 失敗（{r.returncode}）：{url}")
    return r.stdout


def rest_dataset(dataset_id: int) -> dict | None:
    """data.gov.tw 的官方 REST API（GET /api/v2/rest/dataset/{id}）。編號不存在回 None；網路或格式錯誤丟例外（不要當成「沒有」）。"""
    raw = curl(f"https://data.gov.tw/api/v2/rest/dataset/{dataset_id}")
    try:
        j = json.loads(raw.decode("utf-8"))
    except ValueError as e:
        raise RuntimeError(f"data.gov.tw REST 回傳不是 JSON（dataset {dataset_id}）：{raw[:80]!r}") from e
    if j.get("success"):
        return j["result"]
    if (j.get("error") or {}).get("error_type") == "Not Found":
        return None
    raise RuntimeError(f"data.gov.tw REST 回傳錯誤（dataset {dataset_id}）：{j.get('error')}")


def dataset_zip_url(dataset_id: int) -> str:
    r = rest_dataset(dataset_id)
    urls = [d.get("resourceDownloadUrl") for d in (r or {}).get("distribution", []) if d.get("resourceFormat") == "ZIP" and d.get("resourceDownloadUrl")]
    if not urls:
        raise RuntimeError(f"資料集 {dataset_id}：REST API 找不到 ZIP 下載網址")
    return urls[0]


def remote_size(url: str) -> int:
    """HEAD 取 Content-Length（跟著轉址，取最後一組標頭）。"""
    r = subprocess.run(["curl", "-sIL", "--max-time", "60", "-A", "Mozilla/5.0 (kbs0830 accident-stats build script)", url], capture_output=True, check=False)
    sizes = re.findall(r"(?im)^content-length:\s*(\d+)", r.stdout.decode("latin-1"))
    if r.returncode != 0 or not sizes:
        raise RuntimeError(f"HEAD 取不到檔案大小（curl {r.returncode}）：{url}")
    return int(sizes[-1])


def ensure_zip(zip_dir: Path, roc: int, expect: int | None = None) -> Path:
    """expect＝遠端現在的檔案大小：快取的檔案大小不同（上游更新、或上次下載到一半）就重抓；下載完再核對一次。"""
    f = zip_dir / f"y{roc}" / f"a{roc}.zip"
    expect = EXPECT.get(roc) if expect is None else expect
    if f.exists() and f.stat().st_size > 1_000_000 and (expect is None or f.stat().st_size == expect):
        return f
    f.parent.mkdir(parents=True, exist_ok=True)
    print(f"  下載 {roc} 年…", flush=True)
    curl(dataset_zip_url(DATASETS[roc]), f)
    if expect is not None and f.stat().st_size != expect:
        raise RuntimeError(f"{roc} 年 ZIP 下載後大小 {f.stat().st_size:,} ≠ 遠端 {expect:,}（下載不完整？）")
    return f


# ───────────────────────── 排程用：偵測上游有沒有新東西 ─────────────────────────

EXPECT: dict[int, int] = {}  # --sync 時：各年 ZIP 的遠端大小（ensure_zip 用來判斷快取是否過期）
TITLE_RE = re.compile(r"^(\d{3})年傷亡道路交通事故資料")
SCAN_BATCH = 64  # 一次平行查幾個編號（約 8 天的新資料集量）
SCAN_LOOKBACK = 200  # 每次從「上次看到的最大編號」往回多查幾個：編號是建立時給的、審核後才上架，晚上架的會比較小
SCAN_THREADS = 8


def load_state(zip_dir: Path) -> dict:
    f = zip_dir / "state.json"
    return json.loads(f.read_text(encoding="utf-8")) if f.exists() else {}


def save_state(zip_dir: Path, state: dict) -> None:
    zip_dir.mkdir(parents=True, exist_ok=True)
    (zip_dir / "state.json").write_text(json.dumps(state, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


def discover_new_years(state: dict) -> None:
    """上一個完整年度（今年 - 1）的資料集還沒進 DATASETS 才查：從已知最大編號往上掃 REST API，找標題「xxx年傷亡道路交通事故資料」的新資料集。
    編號在最前面連續存在（實測 2026-11-30：177136 到 179396 都有、179397 起沒有），掃到一整批都不存在就是盡頭。找到的存進 state["extra"]。"""
    want = datetime.date.today().year - 1911 - 1
    if want in DATASETS:
        return
    start = max(state.get("scanned", 0) - SCAN_LOOKBACK, max(DATASETS.values()) + 1)
    top = state.get("scanned", 0)
    print(f"  {want} 年（{want + 1911}）的資料集還沒加入，往上找新資料集（從編號 {start} 起）…", flush=True)
    nxt = start
    with concurrent.futures.ThreadPoolExecutor(SCAN_THREADS) as ex:
        while True:
            ids = list(range(nxt, nxt + SCAN_BATCH))
            titles = [(i, (r or {}).get("title") if r else None) for i, r in zip(ids, ex.map(rest_dataset, ids))]
            existing = [i for i, t in titles if t is not None]
            for i, t in titles:
                m = t and TITLE_RE.match(t)
                if m and int(m.group(1)) not in DATASETS:
                    DATASETS[int(m.group(1))] = i
                    state.setdefault("extra", {})[m.group(1)] = i
                    print(f"  ★ 找到新資料集：{t}（編號 {i}）", flush=True)
            if not existing:
                break
            top = max(top, max(existing))
            nxt = top + 1
    state["scanned"] = top
    if want not in DATASETS:
        print(f"  還沒找到 {want} 年的資料集（警政署通常隔年 3 月前後才上架）", flush=True)


def check_upstream(zip_dir: Path, state: dict) -> dict[int, int]:
    """各年 ZIP 目前在遠端的大小（順便把下載網址記在 state["urls"]，省得每天都打 REST）。"""
    state.setdefault("extra", {})
    DATASETS.update({int(k): v for k, v in state["extra"].items()})
    discover_new_years(state)
    urls = state.setdefault("urls", {})
    sizes: dict[int, int] = {}
    for roc in sorted(DATASETS):
        url = urls.get(str(roc)) or dataset_zip_url(DATASETS[roc])
        try:
            sizes[roc] = remote_size(url)
        except RuntimeError:
            url = dataset_zip_url(DATASETS[roc])  # 網址可能換了：重查一次
            sizes[roc] = remote_size(url)
        urls[str(roc)] = url
    return sizes


# ───────────────────────── 解析 ─────────────────────────


def split_dead_injured(s: str) -> tuple[int, int]:
    m = re.fullmatch(r"死亡(\d+);受傷(\d+)", s.strip())
    return (int(m.group(1)), int(m.group(2))) if m else (0, 0)


def iter_rows(zp: Path):
    """逐列回傳高雄市的資料（dict）。先用字串比對快速略過其他縣市，再交給 csv 解析。"""
    bad = 0
    with zipfile.ZipFile(zp) as z:
        for info in z.infolist():
            if not info.filename.lower().endswith(".csv") or info.filename.lower().startswith(("file", "manifest", "schema")):
                continue
            with z.open(info) as raw:
                lines = io.TextIOWrapper(raw, encoding="utf-8-sig", newline="")
                header = next(csv.reader([next(lines)]))
                for line in lines:
                    if f",{CITY}" not in line:
                        continue
                    try:
                        row = next(csv.reader([line]))
                    except Exception:  # noqa: BLE001
                        bad += 1
                        continue
                    if len(row) < len(header) - 1:
                        bad += 1
                        continue
                    d = dict(zip(header, row))
                    if d["發生地點"].startswith(CITY):
                        yield d
    if bad:
        print(f"  ⚠️ 有 {bad} 列格式不對被略過", file=sys.stderr)


def national_a1(zp: Path) -> dict[str, int]:
    """全國 A1 的事故數與死亡人數（只讀 A1 那一個小檔，拿來對照高雄；A2 太大不做全國）。"""
    with zipfile.ZipFile(zp) as z:
        names = [i for i in z.infolist() if i.filename.lower().endswith(".csv") and "A1" in i.filename.encode("cp437", "ignore").decode("big5", "ignore")]
        if not names:
            raise RuntimeError(f"{zp.name}：找不到 A1 檔")
        accs: dict[tuple, str] = {}
        with z.open(names[0]) as raw:
            rd = csv.reader(io.TextIOWrapper(raw, encoding="utf-8-sig", newline=""))
            header = next(rd)
            h = {k: i for i, k in enumerate(header)}
            for r in rd:
                if len(r) < len(header) - 1:
                    continue
                accs[(r[h["發生日期"]], r[h["發生時間"]], r[h["發生地點"]], r[h["經度"]], r[h["緯度"]])] = r[h["死亡受傷人數"]]
    return {"a1": len(accs), "dead": sum(split_dead_injured(v)[0] for v in accs.values())}


def norm_loc(loc: str) -> tuple[str, tuple[str, ...]]:
    """地點文字 → (行政區, 路名們)：去掉重複的「高雄市」、門牌號、「前 x 公尺」，路名排序（A / B 跟 B / A 視為同一個路口）。"""
    s = loc.replace(CITY, "")
    m = re.match(r"(..區)", s)
    dist = m.group(1) if m else ""
    s = re.sub(r"前?\d+(?:\.\d+)?公尺.*$", "", s)  # 「…前0.0公尺」「…500.0公尺處北側向中線」
    s = re.sub(r"(?<=[路街巷弄段])\d+(?:之\d+)?號.*$", "", s)  # 門牌號碼（國道 1 號的「號」前面是「道」，不會被砍）
    # 路名的雜訊：「中華三路口」「市場街口」尾巴的口、地點文字裡混進來的開頭「村」（「三民區村建工路」）
    roads = sorted({re.sub(r"^村", "", re.sub(r"(?<=[路街道巷弄段])口$", "", re.sub(r"^..區", "", r.strip()))) for r in s.split("/") if r.strip()})
    return dist, tuple(roads)


def norm_kind(k: str) -> str:
    """車種名稱合併：「小客車(含客、貨兩用)」→「小客車」、「人」→「行人」（原始資料同一類有括號與沒括號兩種寫法）。"""
    k = re.sub(r"\(.*?\)$", "", k.strip())
    return "行人" if k == "人" else (k or "未填")


def place_name(loc: str) -> str:
    dist, roads = norm_loc(loc)
    return f"{dist}{' / '.join(roads)}" if roads else loc.replace(CITY, "")


class Acc:
    """一起事故（由多位當事者的列合併）。"""

    __slots__ = ("cls", "date", "hour", "lon", "lat", "loc", "dead", "inj", "cause", "form", "kinds", "age", "first_kind", "usable")

    def __init__(self, d: dict):
        self.cls = d["事故類別名稱"]
        self.date = d["發生日期"]
        self.hour = int(d["發生時間"].zfill(6)[:2])
        self.lon = float(d["經度"])
        self.lat = float(d["緯度"])
        self.loc = d["發生地點"]
        self.dead, self.inj = split_dead_injured(d["死亡受傷人數"])
        self.cause = d["肇因研判子類別名稱-主要"] or d["肇因研判大類別名稱-主要"] or "未填"
        self.form = d["道路型態大類別名稱"] or "未填"
        self.kinds: set[str] = set()
        self.age: int | None = None
        self.first_kind = ""
        self.usable = True  # 座標可以用在地圖與熱點排行（collect 之後由 find_placeholders 決定）


def save_collected(by_year: dict[int, dict[tuple, Acc]], path: Path) -> None:
    """開發用快取（JSON＋gzip，不用 pickle：快取檔在共用暫存目錄，不該用會執行程式碼的格式讀）。"""
    out = {str(y): [{k: (sorted(getattr(a, k)) if k == "kinds" else getattr(a, k)) for k in Acc.__slots__} for a in accs.values()] for y, accs in by_year.items()}
    path.write_bytes(gzip.compress(json.dumps(out, ensure_ascii=False).encode("utf-8")))


def load_collected(path: Path) -> dict[int, dict[tuple, Acc]]:
    raw = json.loads(gzip.decompress(path.read_bytes()).decode("utf-8"))
    out: dict[int, dict[tuple, Acc]] = {}
    for y, rows in raw.items():
        accs: dict[tuple, Acc] = {}
        for i, r in enumerate(rows):
            a = Acc.__new__(Acc)
            for k, v in r.items():
                setattr(a, k, set(v) if k == "kinds" else v)
            accs[(i,)] = a  # 合併後 key 不再需要，用序號
        out[int(y)] = accs
    return out


def collect(zip_dir: Path, years: list[int]) -> dict[int, dict[tuple, Acc]]:
    out: dict[int, dict[tuple, Acc]] = {}
    for roc in years:
        zp = ensure_zip(zip_dir, roc)
        accs: dict[tuple, Acc] = {}
        rows = 0
        for d in iter_rows(zp):
            rows += 1
            try:
                key = (d["發生日期"], d["發生時間"], d["發生地點"], d["經度"], d["緯度"], d["事故類別名稱"])
                a = accs.get(key)
                if a is None:
                    a = accs[key] = Acc(d)
            except (ValueError, KeyError):
                continue
            kind = d["當事者區分-類別-大類別名稱-車種"] or "未填"
            a.kinds.add(kind)
            if d["當事者順位"] == "1":
                a.first_kind = kind
                # 第 1 當事者的原因／年齡才算進事故層級的統計
                a.cause = d["肇因研判子類別名稱-主要"] or d["肇因研判大類別名稱-主要"] or a.cause
                try:
                    age = int(d["當事者事故發生時年齡"])
                    a.age = age if 0 < age < 110 else None
                except ValueError:
                    a.age = None
        out[roc] = accs
        c = collections.Counter(a.cls for a in accs.values())
        print(f"  {roc + 1911} 年：高雄 {rows:,} 列 → A1 {c['A1']:,} 起、A2 {c['A2']:,} 起")
    return out


# ───────────────────────── 地圖座標 ─────────────────────────


def parse_path(d: str) -> list[list[tuple[float, float]]]:
    polys: list[list[tuple[float, float]]] = []
    cur: list[tuple[float, float]] = []
    for cmd, args in re.findall(r"([MLZ])([^MLZ]*)", d):
        if cmd == "Z":
            if cur:
                polys.append(cur)
            cur = []
            continue
        nums = [float(x) for x in re.findall(r"-?\d+\.?\d*", args)]
        if cmd == "M" and cur:
            polys.append(cur)
            cur = []
        cur.append((nums[0], nums[1]))
    if cur:
        polys.append(cur)
    return polys


def inside(pt: tuple[float, float], polys: list[list[tuple[float, float]]]) -> bool:
    x, y = pt
    c = False
    for poly in polys:
        n = len(poly)
        for i in range(n):
            x1, y1 = poly[i]
            x2, y2 = poly[(i + 1) % n]
            if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
                c = not c
    return c


def to_map(lon: float, lat: float) -> tuple[float, float]:
    return CX + KX * lon, CY + KY * lat


def find_placeholders(by_year: dict[int, dict[tuple, Acc]]) -> set[tuple[float, float]]:
    """預設座標：同一個完全相同的座標對到很多種不同路口。"""
    variety: dict[tuple[float, float], set] = collections.defaultdict(set)
    raw: dict[tuple[float, float], set] = collections.defaultdict(set)
    n: collections.Counter = collections.Counter()
    for accs in by_year.values():
        for a in accs.values():
            xy = (a.lon, a.lat)
            variety[xy].add(norm_loc(a.loc))
            raw[xy].add(a.loc)
            n[xy] += 1
    return {xy for xy in n if len(variety[xy]) >= MAX_PLACES_PER_POINT or (n[xy] >= MIN_N_FOR_RATIO and len(raw[xy]) / n[xy] >= MAX_VARIETY_RATIO)}


def in_bbox(lon: float, lat: float) -> bool:
    return BBOX[0] <= lon <= BBOX[1] and BBOX[2] <= lat <= BBOX[3]


def hit_rate(accs_by_year: dict[int, dict[tuple, Acc]], geo_t: dict) -> float:
    """事故點（地點文字裡的行政區）落在自己行政區多邊形內的比例，驗證座標轉換沒壞。"""
    polys = {v["n"]: parse_path(v["d"]) for v in geo_t.values()}
    ok = n = 0
    for accs in accs_by_year.values():
        for i, a in enumerate(accs.values()):
            if i % 7 or not a.usable:  # 抽樣就夠；座標不可用的不算
                continue
            m = re.match(r"(..區)", place_name(a.loc))
            if m and m.group(1) in polys:
                n += 1
                ok += inside(to_map(a.lon, a.lat), polys[m.group(1)])
    return ok / n if n else 0.0


# ───────────────────────── 彙整 ─────────────────────────

AGE_BRACKETS = [("未滿 18", 0, 17), ("18–24", 18, 24), ("25–44", 25, 44), ("45–64", 45, 64), ("65 以上", 65, 200)]


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--zip-dir", default=str(Path(tempfile.gettempdir()) / "kbs0830-accident-zips"))
    ap.add_argument("--collected-cache", help="開發用：把「讀完 8 年 CSV 合併成事故」的結果存成這個檔，下次直接讀（調整門檻時省掉 4 分鐘）；資料更新後要刪掉")
    ap.add_argument("--sync", action="store_true", help="排程用：先檢查上游，沒新資料就直接結束")
    ap.add_argument("--accept-state", action="store_true", help="把 pending 轉成 built（呼叫端確認 commit／push 成功後才叫）")
    ap.add_argument("--force", action="store_true", help="不管有沒有變都重建並寫檔")
    args = ap.parse_args()
    zip_dir = Path(args.zip_dir)

    state = load_state(zip_dir)
    if args.accept_state:
        if "pending" in state:
            state["built"] = state.pop("pending")
            save_state(zip_dir, state)
        return
    if args.sync:
        EXPECT.update(check_upstream(zip_dir, state))
        save_state(zip_dir, state)  # 發現的新資料集、下載網址、掃描進度先存起來
        if {str(k): v for k, v in EXPECT.items()} == state.get("built") and OUT.exists() and not args.force:
            print("沒有新資料（各年 ZIP 大小與上次建置相同）")
            return

    roc_years = sorted(DATASETS)
    years = [r + 1911 for r in roc_years]
    cache_f = Path(args.collected_cache) if args.collected_cache else None
    if cache_f and cache_f.exists():
        by_year = load_collected(cache_f)
        print(f"（讀取快取 {cache_f.name}）")
    else:
        by_year = collect(zip_dir, roc_years)
        if cache_f:
            save_collected(by_year, cache_f)
    national = {str(r + 1911): national_a1(ensure_zip(zip_dir, r)) for r in roc_years}
    yi = {r: i for i, r in enumerate(roc_years)}
    ny = len(years)

    placeholders = find_placeholders(by_year)
    unusable = {y: 0 for y in years}
    for roc, accs in by_year.items():
        for a in accs.values():
            a.usable = in_bbox(a.lon, a.lat) and (a.lon, a.lat) not in placeholders
            if not a.usable:
                unusable[roc + 1911] += 1
    # 第三道：格子×年份裡路名太雜
    cy_roads: dict[tuple, set] = collections.defaultdict(set)
    cy_n: collections.Counter = collections.Counter()
    for roc, accs in by_year.items():
        for a in accs.values():
            if a.usable:
                k = (math.floor(a.lon / CELL), math.floor(a.lat / CELL), roc)
                cy_n[k] += 1
                cy_roads[k].update(norm_loc(a.loc)[1])
    bad_cy = {k for k, n in cy_n.items() if n >= MIN_N_CELL_YEAR and len(cy_roads[k]) >= MIN_ROADS_CELL_YEAR and len(cy_roads[k]) / n >= MIN_ROAD_RATIO}
    flagged = 0
    for roc, accs in by_year.items():
        for a in accs.values():
            if a.usable and (math.floor(a.lon / CELL), math.floor(a.lat / CELL), roc) in bad_cy:
                a.usable = False
                unusable[roc + 1911] += 1
                flagged += 1
    print(f"路名太雜的格子×年份：{len(bad_cy)} 組，{flagged:,} 起事故（2025 年 {sum(1 for k in bad_cy if k[2] == 114)} 組）")
    # 第四道：離陸地太遠（海上）
    geo_all = json.loads(GEO.read_text(encoding="utf-8"))["town"][CITY]
    land = [parse_path(v["d"]) for v in geo_all["t"].values()]
    boxes = [(min(p[0] for poly in polys for p in poly), max(p[0] for poly in polys for p in poly), min(p[1] for poly in polys for p in poly), max(p[1] for poly in polys for p in poly)) for polys in land]

    def near_land(x: float, y: float) -> bool:
        for dx, dy in ((0, 0), (LAND_MARGIN, 0), (-LAND_MARGIN, 0), (0, LAND_MARGIN), (0, -LAND_MARGIN)):
            px, py = x + dx, y + dy
            for polys, (x0, x1, y0, y1) in zip(land, boxes):
                if x0 <= px <= x1 and y0 <= py <= y1 and inside((px, py), polys):
                    return True
        return False

    land_cache: dict[tuple[int, int], bool] = {}
    at_sea = 0
    for roc, accs in by_year.items():
        for a in accs.values():
            if not a.usable:
                continue
            ck = (math.floor(a.lon / CELL), math.floor(a.lat / CELL))
            ok = land_cache.get(ck)
            if ok is None:
                ok = land_cache[ck] = near_land(*to_map((ck[0] + 0.5) * CELL, (ck[1] + 0.5) * CELL))
            if not ok:
                a.usable = False
                unusable[roc + 1911] += 1
                at_sea += 1
    print(f"離陸地太遠（海上）的事故：{at_sea:,} 起（{sum(1 for v in land_cache.values() if not v):,} 個格子）")
    tot_all = sum(len(a) for a in by_year.values())
    tot_bad = sum(unusable.values())
    print(f"座標不可用（高雄範圍外或預設座標，{len(placeholders)} 個預設點）：{tot_bad:,} / {tot_all:,} 起（{tot_bad / tot_all:.1%}）；各年 {', '.join(f'{y}:{n / len(by_year[y - 1911]):.0%}' for y, n in unusable.items())}")

    rate = hit_rate(by_year, geo_all["t"])
    print(f"座標轉換驗證：事故點落在自己行政區內的比例 {rate:.1%}")
    if rate < MIN_HIT_RATE:
        sys.exit(f"命中率低於 {MIN_HIT_RATE:.0%}：座標轉換（CX／KX／CY／KY）可能壞了")
    vb = geo_all["vb"]

    # 每年／每格：事故數、A1 數、死亡、受傷、肇因、地點
    cells: dict[tuple[int, int], dict] = {}
    yearly = {y: {"a1": 0, "a2": 0, "dead": 0, "injured": 0} for y in years}
    hourly = {"A1": [[0] * 24 for _ in range(ny)], "A2": [[0] * 24 for _ in range(ny)]}
    week_hour = [[0] * 24 for _ in range(7)]
    cause_c: dict[str, dict[str, list[int]]] = {"A1": collections.defaultdict(lambda: [0] * ny), "A2": collections.defaultdict(lambda: [0] * ny)}
    involve: dict[str, dict[str, list[int]]] = {"A1": collections.defaultdict(lambda: [0] * ny), "A2": collections.defaultdict(lambda: [0] * ny)}
    first_kind: dict[str, dict[str, list[int]]] = {"A1": collections.defaultdict(lambda: [0] * ny), "A2": collections.defaultdict(lambda: [0] * ny)}
    form_c: dict[str, dict[str, list[int]]] = {"A1": collections.defaultdict(lambda: [0] * ny), "A2": collections.defaultdict(lambda: [0] * ny)}
    ages = {"A1": [[0] * ny for _ in AGE_BRACKETS], "A2": [[0] * ny for _ in AGE_BRACKETS]}

    for roc, accs in by_year.items():
        i = yi[roc]
        y = roc + 1911
        for a in accs.values():
            cls = a.cls
            if cls not in ("A1", "A2"):
                continue
            yearly[y]["a1" if cls == "A1" else "a2"] += 1
            yearly[y]["dead"] += a.dead
            yearly[y]["injured"] += a.inj
            hourly[cls][i][a.hour] += 1
            wd = datetime.date(int(a.date[:4]), int(a.date[4:6]), int(a.date[6:8])).weekday()  # 週一=0
            week_hour[wd][a.hour] += 1
            cause_c[cls][a.cause][i] += 1
            form_c[cls][a.form][i] += 1
            first_kind[cls][norm_kind(a.first_kind or "未填")][i] += 1
            for k in {norm_kind(x) for x in a.kinds}:
                involve[cls][k][i] += 1
            if a.age is not None:
                for b, (_, lo, hi) in enumerate(AGE_BRACKETS):
                    if lo <= a.age <= hi:
                        ages[cls][b][i] += 1
                        break
            if not a.usable:
                continue
            ck = (math.floor(a.lon / CELL), math.floor(a.lat / CELL))
            c = cells.setdefault(ck, {"n": [0] * ny, "a1": [0] * ny, "dead": [0] * ny, "inj": [0] * ny, "cause": [collections.Counter() for _ in range(ny)], "loc": collections.Counter(), "loc2": collections.Counter()})
            c["n"][i] += 1
            if cls == "A1":
                c["a1"][i] += 1
            c["dead"][i] += a.dead
            c["inj"][i] += a.inj
            c["cause"][i][a.cause] += 1
            pn = place_name(a.loc)
            c["loc"][pn] += 1
            if " / " in pn:
                c["loc2"][pn] += 1  # 路口（兩條路）

    def mxy(ck: tuple[int, int]) -> tuple[int, int]:
        lon, lat = (ck[0] + 0.5) * CELL, (ck[1] + 0.5) * CELL
        x, y = to_map(lon, lat)
        return round((x - vb[0]) * 1000), round((y - vb[1]) * 1000)

    # 診斷：排行前 8 的格子（人工看一眼是不是真的路口）
    for ck, c in sorted(cells.items(), key=lambda kv: -sum(kv[1]["n"]))[:8]:
        print(f"  熱點 {(c['loc2'] or c['loc']).most_common(1)[0][0]}：{sum(c['n']):,} 起（A1 {sum(c['a1'])}），地點文字 {len(c['loc'])} 種")

    cell_list = sorted(cells.items(), key=lambda kv: -sum(kv[1]["n"]))
    out_cells = [[*mxy(ck), *c["n"], *c["a1"]] for ck, c in cell_list]

    def top(period: int | None, only_a1: bool = False) -> list[dict]:
        idx = range(ny) if period is None else [period]
        rows = []
        for ck, c in cells.items():
            n = sum((c["a1"] if only_a1 else c["n"])[i] for i in idx)
            if n == 0:
                continue
            cause = collections.Counter()
            for i in idx:
                cause.update(c["cause"][i])
            x, yy = mxy(ck)
            rows.append(
                {
                    # 格子約 200 公尺，裡面常混好幾個路口：名稱優先用最常出現的「路口」，沒有路口才用最常出現的地點
                    "name": (c["loc2"] or c["loc"]).most_common(1)[0][0],
                    "n": n,
                    "a1": sum(c["a1"][i] for i in idx),
                    "dead": sum(c["dead"][i] for i in idx),
                    "inj": sum(c["inj"][i] for i in idx),
                    "cause": cause.most_common(1)[0][0],
                    "xy": [x, yy],
                }
            )
        rows.sort(key=lambda r: (-r["n"], -r["a1"]))
        return rows[:TOP_N]

    def top_causes(d: dict[str, list[int]], keep: int) -> dict[str, list[int]]:
        order = sorted(d, key=lambda k: -sum(d[k]))[:keep]
        return {k: d[k] for k in order}

    geo_out = {
        "vb": vb,
        "towns": [{"n": v["n"], "d": v["d"], "a": v["a"]} for v in geo_all["t"].values()],
    }
    data = {
        "generated": datetime.date.today().isoformat(),
        "years": years,
        "cell": CELL,
        "geo": geo_out,
        "cells": out_cells,
        # 熱點排行：key＝"all"／"2025"（全部事故），"a1:all"／"a1:2025"（只看死亡事故，n＝A1 件數）
        "hotspots": {
            "all": top(None),
            **{str(y): top(i) for i, y in enumerate(years)},
            "a1:all": top(None, True),
            **{f"a1:{y}": top(i, True) for i, y in enumerate(years)},
        },
        "national": national,
        "geoUsable": {str(y): round(1 - unusable[y] / len(by_year[y - 1911]), 4) for y in years},
        "yearly": yearly,
        "hourly": hourly,
        "weekHour": week_hour,
        "causes": {k: top_causes(v, 14) for k, v in cause_c.items()},
        "involve": {k: top_causes(v, 8) for k, v in involve.items()},
        "firstKind": {k: top_causes(v, 8) for k, v in first_kind.items()},
        "form": {k: top_causes(v, 5) for k, v in form_c.items()},
        "ages": {k: {"labels": [b[0] for b in AGE_BRACKETS], "counts": v} for k, v in ages.items()},
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    old = json.loads(OUT.read_text(encoding="utf-8")) if OUT.exists() else None
    if old and not args.force and {**old, "generated": ""} == {**json.loads(json.dumps(data)), "generated": ""}:
        print("內容跟現有檔案相同（只有 generated 日期不同），不寫檔")
    else:
        OUT.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
        print(f"寫入 {OUT.relative_to(ROOT)}（{OUT.stat().st_size / 1024:.0f} KB）：{len(out_cells):,} 個格子")
    if args.sync:
        state["pending"] = {str(k): v for k, v in EXPECT.items()}
        save_state(zip_dir, state)
    for y in years:
        v = yearly[y]
        nat = national[str(y)]
        print(f"  {y}：A1 {v['a1']}（死亡 {v['dead']}）、A2 {v['a2']:,}（受傷 {v['injured']:,}）｜全國 A1 {nat['a1']:,}（死亡 {nat['dead']:,}）")


if __name__ == "__main__":
    main()
