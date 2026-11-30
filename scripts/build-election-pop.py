#!/usr/bin/env python3
"""選舉地圖的人口結構資料：下載內政部戶政司「村里戶數、單一年齡人口」，加總到鄉鎮市區 → public/election/pop.json（2026-11-30）。

資料來源：內政部戶政司開放資料 API（政府資料開放平臺資料集 77132，授權：政府資料開放授權條款第 1 版）
  https://www.ris.gov.tw/rs-opendata/api/v1/datastore/ODRP014/<民國年月>   （107 年 1 月起按月提供；不用金鑰；全國 7,781 個村里分 4 頁）

要抓哪幾個月：從 public/election/*.json 裡「2018 年起的每個投票日」推出來，各取「投票日前最後一個月底」的戶籍人口
（例：2026-11-28 的選舉 → 2026-10 底）。所以之後選舉資料多了新的一屆，重跑這支就會自動多抓一個月。
原始 API 回應快取在 --cache 資料夾（預設系統暫存），重跑不會重抓。

輸出格式（陣列，不用物件，檔案才小）：
  town[縣市][鄉鎮鍵][快照月] = [人口, 0–14 歲, 20–39 歲, 65 歲以上, 中位年齡×10]
  county[縣市][快照月]      = 同上（由鄉鎮加總，中位年齡用合併後的單一年齡重算）
  snaps = { "2026-10": "11510", ... }（快照月 → 民國年月，給頁面顯示出處用）
鄉鎮鍵＝地圖用的鍵（現行名稱去掉最後一個字：旗山區 → 旗山），縣市用「台」不用「臺」，跟 public/election 的資料一致。

用法（專案根目錄；只用標準函式庫）：
  python3 scripts/build-election-pop.py [--cache 資料夾]
"""

import argparse
import datetime
import json
import re
import sys
import tempfile
import time
import urllib.request
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ELECTION = ROOT / "public" / "election"
OUT = ELECTION / "pop.json"
API = "https://www.ris.gov.tw/rs-opendata/api/v1/datastore/ODRP014/{ym}"
UA = {"User-Agent": "Mozilla/5.0 (kbs0830 election-pop build script)"}
FIRST_DATE = "2018-01-01"  # 戶政司按月資料從 107 年 1 月起


def fetch_json(url: str, tries: int = 4) -> dict:
    for i in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120) as r:
                return json.loads(r.read().decode("utf-8"))
        except Exception as e:  # noqa: BLE001 — 網路偶爾斷，重試
            if i == tries - 1:
                raise
            print(f"  重試（{e}）", file=sys.stderr)
            time.sleep(3 * (i + 1))
    raise RuntimeError("unreachable")


def election_dates() -> list[str]:
    """public/election 裡 2018 年起的所有投票日（YYYY-MM-DD）。"""
    dates: set[str] = set()
    for f in ("m", "p", "l", "c", "v"):
        d = json.loads((ELECTION / f"{f}.json").read_text(encoding="utf-8"))
        dates.update(v for v in d["dates"].values() if isinstance(v, str))
    ref = json.loads((ELECTION / "ref.json").read_text(encoding="utf-8"))
    dates.update(c["date"] for c in ref["cases"])
    return sorted(x for x in dates if x >= FIRST_DATE)


def snapshot_month(date: str) -> str:
    """投票日前最後一個月底 → "YYYY-MM"。"""
    first = datetime.date.fromisoformat(date).replace(day=1)
    prev = first - datetime.timedelta(days=1)
    return f"{prev.year}-{prev.month:02d}"


def roc(ym: str) -> str:
    return f"{int(ym[:4]) - 1911}{ym[5:]}"


def load_month(ym: str, cache: Path) -> list[dict]:
    rows: list[dict] = []
    page, total = 1, 1
    while page <= total:
        f = cache / f"ris-{roc(ym)}-p{page}.json"
        if f.exists():
            d = json.loads(f.read_text(encoding="utf-8"))
        else:
            d = fetch_json(API.format(ym=roc(ym)) + f"?PAGE={page}")
            if d.get("responseCode") != "OD-0101-S":
                raise RuntimeError(f"{ym} 第 {page} 頁：{d.get('responseCode')} {d.get('responseMessage')}")
            f.write_text(json.dumps(d, ensure_ascii=False), encoding="utf-8")
        total = int(d["totalPage"])
        rows.extend(d["responseData"])
        print(f"  {ym} 第 {page}/{total} 頁（{len(d['responseData'])} 筆）")
        page += 1
    return rows


# 地圖上沒有、但戶政司有的鄉鎮：人口仍算進縣市總數，只是沒有鄉鎮那一筆（烏坵鄉約幾百人，地圖沒畫這一塊）
KNOWN_NOT_ON_MAP = {("金門縣", "烏坵")}


def split_site(site: str, counties: list[str]) -> tuple[str, str]:
    site = site.replace("臺", "台")
    for c in counties:
        if site.startswith(c):
            town = site[len(c) :]
            # 2018、2019 年的資料把高雄市三民區、鳳山區分兩個戶政區，名稱還被截成「三民一」「三民二」「鳳山一」「鳳山二」：還原成區名，之後加總合併
            if not town.endswith(("區", "鄉", "鎮", "市")) and re.fullmatch(r".+[一二]", town):
                town = town[:-1] + "區"
            return c, town
    raise ValueError(f"認不得縣市：{site}")


def stats(ages: list[int]) -> list[int]:
    """單一年齡（0～100，100＝100 歲以上）人數 → [人口, 0–14, 20–39, 65+, 中位年齡×10]。"""
    pop = sum(ages)
    half = pop / 2
    cum, med = 0, 0.0
    for a, n in enumerate(ages):
        if n and cum + n >= half:
            med = a + (half - cum) / n  # 年齡區間內線性內插
            break
        cum += n
    return [pop, sum(ages[0:15]), sum(ages[20:40]), sum(ages[65:]), round(med * 10)]


def aggregate(rows: list[dict], counties: list[str]) -> dict[str, dict[str, list[int]]]:
    towns: dict[tuple[str, str], list[int]] = defaultdict(lambda: [0] * 101)
    for r in rows:
        county, town = split_site(r["site_id"], counties)
        ages = towns[(county, town)]
        for a in range(100):
            ages[a] += int(r[f"people_age_{a:03d}_m"]) + int(r[f"people_age_{a:03d}_f"])
        ages[100] += int(r["people_age_100up_m"]) + int(r["people_age_100up_f"])
    out: dict[str, dict[str, list[int]]] = defaultdict(dict)
    for (county, town), ages in towns.items():
        out[county][town] = ages
    return out


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--cache", default=str(Path(tempfile.gettempdir()) / "kbs0830-ris-cache"))
    args = ap.parse_args()
    cache = Path(args.cache)
    cache.mkdir(parents=True, exist_ok=True)

    geo = json.loads((ELECTION / "geo-town.json").read_text(encoding="utf-8"))["town"]
    counties = sorted(geo, key=len, reverse=True)
    geo_keys = {(c, k) for c, v in geo.items() for k in v["t"]}

    months = sorted({snapshot_month(d) for d in election_dates()})
    print(f"投票日前的月底快照：{', '.join(months)}")

    snaps: dict[str, str] = {}
    town_out: dict[str, dict[str, dict[str, list[int]]]] = defaultdict(lambda: defaultdict(dict))
    county_out: dict[str, dict[str, list[int]]] = defaultdict(dict)
    problems: list[str] = []

    for ym in months:
        rows = load_month(ym, cache)
        snaps[ym] = roc(ym)
        agg = aggregate(rows, counties)
        seen: set[tuple[str, str]] = set()
        for county, towns in agg.items():
            county_ages = [0] * 101
            for town, ages in towns.items():
                key = town[:-1]  # 現行名稱去掉最後一個字（區／鄉／鎮／市）
                if (county, key) in seen:
                    problems.append(f"{ym} {county}：兩個鄉鎮對到同一個鍵「{key}」")
                seen.add((county, key))
                if (county, key) not in geo_keys and (county, key) in KNOWN_NOT_ON_MAP:
                    county_ages = [x + y for x, y in zip(county_ages, ages)]
                    continue
                town_out[county][key][ym] = stats(ages)
                county_ages = [x + y for x, y in zip(county_ages, ages)]
            county_out[county][ym] = stats(county_ages)
        missing = sorted(geo_keys - seen)
        extra = sorted(seen - geo_keys - KNOWN_NOT_ON_MAP)
        if missing:
            problems.append(f"{ym} 地圖有、戶政司沒有：{missing}")
        if extra:
            problems.append(f"{ym} 戶政司有、地圖沒有：{extra}")

    out = {
        "generated": datetime.date.today().isoformat(),
        "fields": ["人口", "0–14 歲", "20–39 歲", "65 歲以上", "中位年齡×10"],
        "snaps": snaps,
        "county": county_out,
        "town": {c: dict(v) for c, v in town_out.items()},
    }
    OUT.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"寫入 {OUT.relative_to(ROOT)}（{OUT.stat().st_size / 1024:.0f} KB）：{len(snaps)} 個快照、{sum(len(v) for v in town_out.values())} 個鄉鎮市區")
    if problems:
        print("\n⚠️ 對不上的地方：")
        for p in problems:
            print("  -", p)
        sys.exit(1)


if __name__ == "__main__":
    main()
