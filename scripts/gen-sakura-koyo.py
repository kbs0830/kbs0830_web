#!/usr/bin/env python3
"""日本氣象廳「生物季節観測」平年日 → src/features/koyo/data/data.json（2026-12-09，新工具 /tools/koyo）。

用法：python3 scripts/gen-sakura-koyo.py        （需要網路；結果進 git，頁面不會在執行時連氣象廳）

來源（都是氣象廳官方頁，平年＝1991～2020 年平均）：
  - さくらの開花／満開：sakura_kaika.html／sakura_mankai.html，頁面直接有「平年日」欄
  - いちょう黄葉／落葉、かえで紅葉／落葉：phn_012／013／014／015.html 只有「觀測日」與「平年差」，
    **沒有平年日欄**，所以平年日 ＝ 觀測日 − 平年差（頁面註明「平年差は、2020年平年値からの差」）。
    頁面同時有兩年（2025、2026），兩年各算一次，**必須算出同一天**，不同就中止（不寫入任何東西）。
    只有一年有值的站，只用那一年（json 裡 `years` 記下用了哪幾年）。
代替種目（北海道的やまもみじ／おおもみじ／いたやかえで）照氣象廳頁面欄位記在 `alt`。
"""
import json
import re
import sys
import time
import urllib.request
from datetime import date, timedelta
from pathlib import Path

BASE = "https://www.data.jma.go.jp/sakura/data/"
PAGES = {
    "bloom": ("sakura_kaika.html", "さくらの開花"),
    "full": ("sakura_mankai.html", "さくらの満開"),
    "ichoYellow": ("phn_012.html", "いちょうの黄葉日"),
    "ichoFall": ("phn_013.html", "いちょうの落葉日"),
    "kaedeRed": ("phn_014.html", "かえでの紅葉日"),
    "kaedeFall": ("phn_015.html", "かえでの落葉日"),
}
OUT = Path(__file__).resolve().parent.parent / "src" / "features" / "koyo" / "data" / "data.json"  # 2026-12-09 重構後的位置


def fetch(name: str) -> str:
    req = urllib.request.Request(BASE + name, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.read().decode("utf-8", errors="replace")


def cells(row_html: str) -> list[str]:
    return [re.sub(r"\s+", "", re.sub(r"<[^>]+>", "", c)).replace("&nbsp;", "") for c in re.findall(r"<t[hd][^>]*>(.*?)</t[hd]>", row_html, re.S | re.I)]


def md(s: str):
    m = re.fullmatch(r"(\d{1,2})月(\d{1,2})日", s)
    return (int(m.group(1)), int(m.group(2))) if m else None


def parse_sakura(html: str):
    """sakura_kaika／sakura_mankai：地點名、観測日、平年差、平年日、昨年差、昨年日、種類。回傳 {地點: (region, (m,d), species)}"""
    out, region = {}, None
    for row in re.findall(r"<tr[^>]*>(.*?)</tr>", html, re.S | re.I):
        c = cells(row)
        if len(c) == 1 and c[0].startswith("【"):
            region = c[0].strip("【】")
            continue
        if len(c) == 7 and c[0] != "地点名":
            normal = md(c[3])
            if normal:
                out[c[0]] = (region, normal, c[6] or "そめいよしの")
    return out


def parse_koyo(html: str, year_a: int, year_b: int):
    """phn_012～015：地點名、(觀測日、平年差、昨年差)×2 年、代替種目。回傳 {地點: ((m,d), alt, years)}，兩年算出不同天就丟例外"""
    out = {}
    for row in re.findall(r"<tr[^>]*>(.*?)</tr>", html, re.S | re.I):
        c = cells(row)
        if len(c) != 8 or c[0] in ("地点名", "観測日"):
            continue
        name, alt = c[0], c[7]
        cands = {}
        for year, obs, diff in ((year_a, c[1], c[2]), (year_b, c[4], c[5])):
            o = md(obs)
            if not o or not re.fullmatch(r"[+-]?\d+", diff):
                continue
            d = date(year, o[0], o[1]) - timedelta(days=int(diff))
            cands[year] = (d.month, d.day)
        if not cands:
            continue
        if len(set(cands.values())) != 1:
            raise SystemExit(f"{name}: 兩年算出的平年日不同 {cands}，中止")
        out[name] = (next(iter(cands.values())), alt, sorted(cands))
    return out


def main():
    if not OUT.exists():  # 只更新既有資料檔；路徑不對就中止，不要在別的地方憑空生一份
        sys.exit(f"找不到 {OUT}，中止（檔案搬家了？先確認 OUT 路徑）")
    htmls = {}
    for key, (page, _title) in PAGES.items():
        htmls[key] = fetch(page)
        time.sleep(1)
    bloom, full = parse_sakura(htmls["bloom"]), parse_sakura(htmls["full"])
    koyo = {}
    for key in ("ichoYellow", "ichoFall", "kaedeRed", "kaedeFall"):
        m = re.search(r"\((\d{4})年-(\d{4})年\)", htmls[key])
        if not m:
            raise SystemExit(f"{key}: 找不到年份標題")
        koyo[key] = parse_koyo(htmls[key], int(m.group(1)), int(m.group(2)))
        years = (int(m.group(1)), int(m.group(2)))
    names = list(dict.fromkeys([*bloom, *koyo["ichoYellow"], *koyo["ichoFall"], *koyo["kaedeRed"], *koyo["kaedeFall"]]))
    stations = []
    for n in names:
        s = {"name": n, "region": (bloom.get(n) or full.get(n) or (None,))[0]}
        if n in bloom and n in full:
            s["sakura"] = {"bloom": list(bloom[n][1]), "full": list(full[n][1]), "species": bloom[n][2]}
        for key, label in (("ichoYellow", "ichoYellow"), ("ichoFall", "ichoFall"), ("kaedeRed", "kaedeRed"), ("kaedeFall", "kaedeFall")):
            if n in koyo[key]:
                dm, alt, ys = koyo[key][n]
                s[label] = {"d": list(dm), **({"alt": alt} if alt else {}), "years": ys}
        stations.append(s)
    data = {
        "fetched": date.today().isoformat(),
        "basis": "1991-2020",
        "koyoYears": list(years),
        "sources": {k: {"title": t, "url": BASE + p} for k, (p, t) in PAGES.items()},
        "definitions": "shishin.pdf",
        "stations": stations,
    }
    OUT.write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"wrote {OUT} stations={len(stations)}")
    for k in ("bloom", "full"):
        print(k, len(bloom if k == "bloom" else full))
    for k, v in koyo.items():
        print(k, len(v))


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    main()
