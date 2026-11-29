#!/usr/bin/env python3
"""下載航空公司 LOGO 到 assets/airline-logos/<ICAO>.png（給 radar-weekly-video.py 用）。

來源：Wikidata（用 ICAO 代碼 P230 找航空公司、取 LOGO 屬性 P154）→ Wikimedia Commons 的縮圖（伺服器端轉成 PNG，不處理 SVG）。
只抓 data/radar.json 出現過的航空公司；已經有檔案的不重抓（想換就先刪檔）。
LOGO 是各航空公司的商標，只用來標示「這是哪家航空公司」；assets/airline-logos/ 已加進 .gitignore，不進 repo。
來源網址與檔名記在 assets/airline-logos/sources.json，方便之後查授權或補標示。

用法：python3 scripts/fetch-airline-logos.py [--all]   （--all：連 radar.json 沒出現過的內建名單也抓）
"""
import json
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets" / "airline-logos"
UA = "radar-weekly-video/1.0 (personal hobby project; logo lookup)"  # 不放個人資訊
WIDTH = 400


def get(url, binary=False):
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=40) as r:
        data = r.read()
    return data if binary else json.loads(data)


def codes_from_radar():
    d = json.loads((ROOT / "data" / "radar.json").read_text(encoding="utf-8"))
    seen = set()
    for day in d["days"].values():
        seen.update(k.strip() for k in day.get("airlines", {}))
    return sorted(seen)


# ICAO 對不到、或對錯的航空公司，改用 Wikidata 英文標籤精確比對（2026-11-29 目視檢查後整理；新增航空公司時也先看一眼抓到的圖對不對）
NAMES = {
    "CAL": ["China Airlines"], "UIA": ["UNI Air"], "TTW": ["Tigerair Taiwan", "Tigerair Taiwan Limited"],
    "MDA": ["Mandarin Airlines"], "THA": ["Thai Airways International", "Thai Airways"],
    "CES": ["China Eastern Airlines"], "CSN": ["China Southern Airlines"], "CXA": ["Xiamen Airlines"],
    "DKH": ["Juneyao Air", "Juneyao Airlines"], "CQH": ["Spring Airlines"], "TWB": ["T'way Air", "Tway Air"],
    "ACA": ["Air Canada"], "MAS": ["Malaysia Airlines"], "QQE": ["Qatar Airways Cargo"],
}


# 直接指定 Commons 檔名（候選依序嘗試，第一個抓得到的就用）。Wikidata 沒設定 LOGO 的航空公司在這裡補
FILES = {
    "CAL": ["China Airlines wordmark.svg", "China Airlines Logo.svg", "China Airlines logo.svg", "China Airlines.svg", "China Airlines Logo.png"],
    "CES": ["China Eastern Airlines Logo.svg", "China Eastern Airlines logo.svg", "China Eastern Airlines.svg", "China Eastern Airlines logo.png"],
    "UIA": ["Uni Air Logo.svg", "Uni Air logo.svg", "Uni Air International.png"],
    "TTW": ["Tigerair Taiwan logo.svg", "Tigerair Taiwan logo.png"],
    "THA": ["Thai Airways logo.svg"],
    "CSN": ["China Southern Airlines wordmark logo.svg"],
    "CXA": ["Xiamen Air Logo.svg", "Xiamen airlines logo.jpg"],
    "CQH": ["Spring Airlines Logo.png", "Logo Spring Airlines.jpg"],
    "TWB": ["T'way Air logo.svg", "T'way Airlines Logo.png"],
    "MDA": ["Mandarin Airlines logo.svg", "Mandarin Airlines Logo.svg", "Mandarin Airlines logo.png"],
    "DKH": ["Juneyao Air Logo.svg", "Juneyao Airlines logo.svg", "Juneyao Air logo.svg"],
    "MAS": ["Malaysia Airlines Logo.svg", "MalaysiaAirlinesLogo Enrich.png"],
}


def fetch_file(name):
    """抓 Commons 檔案的 PNG 縮圖；404 回 None，429 等一下重試。"""
    dl = "https://commons.wikimedia.org/wiki/Special:FilePath/" + urllib.parse.quote(name) + f"?width={WIDTH}"
    for attempt in range(4):
        try:
            return get(dl, binary=True)
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return None
            if e.code == 429:
                time.sleep(30 * (attempt + 1))
                continue
            raise
    return None


def logos_by_name(codes):
    """回傳 {code: logo 檔案網址}，用英文標籤精確比對、且是現存的航空公司。"""
    pairs = [(c, n) for c in codes for n in NAMES.get(c, [])]
    if not pairs:
        return {}
    values = " ".join(f'"{n}"@en' for _, n in pairs)
    q = f"""SELECT ?label ?logo WHERE {{
      VALUES ?label {{ {values} }}
      ?a rdfs:label ?label; wdt:P154 ?logo; wdt:P31/wdt:P279* wd:Q46970.
      FILTER NOT EXISTS {{ ?a wdt:P576 ?end }}
    }}"""
    rows = get("https://query.wikidata.org/sparql?format=json&query=" + urllib.parse.quote(q))["results"]["bindings"]
    by_label = {}
    for r in rows:
        by_label.setdefault(r["label"]["value"], r["logo"]["value"])
    out = {}
    for c, n in pairs:
        if c not in out and n in by_label:
            out[c] = by_label[n]
    return out


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    codes = codes_from_radar()
    todo = [c for c in codes if not (OUT / f"{c}.png").exists()]
    print(f"雷達出現過 {len(codes)} 家，需要下載 {len(todo)} 家")
    if not todo:
        return
    by_icao = [c for c in todo if c not in NAMES]
    values = " ".join(f'"{c}"' for c in by_icao)
    # 現存的航空公司（沒有解散日期 P576），ICAO 代碼對得上，且有 LOGO 屬性
    q = f"""SELECT ?code ?logo WHERE {{
      VALUES ?code {{ {values} }}
      ?a wdt:P230 ?code; wdt:P154 ?logo; wdt:P31/wdt:P279* wd:Q46970.
      FILTER NOT EXISTS {{ ?a wdt:P576 ?end }}
    }}"""
    url = "https://query.wikidata.org/sparql?format=json&query=" + urllib.parse.quote(q)
    rows = get(url)["results"]["bindings"] if by_icao else []
    found = logos_by_name([c for c in todo if c in NAMES])
    for r in rows:
        found.setdefault(r["code"]["value"], r["logo"]["value"]) if r["code"]["value"] not in NAMES else None  # 同代碼有多個時取第一個
    sources = {}
    sp = OUT / "sources.json"
    if sp.exists():
        sources = json.loads(sp.read_text(encoding="utf-8"))
    for c in todo:
        for name in FILES.get(c, []):
            data = fetch_file(name)
            time.sleep(2)
            if data and len(data) > 500:
                (OUT / f"{c}.png").write_bytes(data)
                sources[c] = {"commons_file": name, "page": "https://commons.wikimedia.org/wiki/File:" + urllib.parse.quote(name.replace(" ", "_"))}
                print(f"  {c}: {name}（{len(data) // 1024} KB，指定檔名）")
                break
    sp.write_text(json.dumps(sources, ensure_ascii=False, indent=1), encoding="utf-8")
    for c in todo:
        if (OUT / f"{c}.png").exists():
            continue
        if c not in found:
            print(f"  {c}: Wikidata 沒有 LOGO，略過")
            continue
        file_url = found[c]  # http://commons.wikimedia.org/wiki/Special:FilePath/<檔名>
        name = urllib.parse.unquote(file_url.rsplit("/", 1)[-1])
        dl = "https://commons.wikimedia.org/wiki/Special:FilePath/" + urllib.parse.quote(name) + f"?width={WIDTH}"
        try:
            data = get(dl, binary=True)
        except Exception as e:  # noqa: BLE001
            print(f"  {c}: 下載失敗（{e}）")
            continue
        (OUT / f"{c}.png").write_bytes(data)
        sources[c] = {"commons_file": name, "page": "https://commons.wikimedia.org/wiki/File:" + urllib.parse.quote(name.replace(" ", "_"))}
        print(f"  {c}: {name}（{len(data) // 1024} KB）")
        time.sleep(0.6)
    sp.write_text(json.dumps(sources, ensure_ascii=False, indent=1), encoding="utf-8")


if __name__ == "__main__":
    sys.exit(main())
