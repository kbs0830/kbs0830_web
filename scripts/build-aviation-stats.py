#!/usr/bin/env python3
"""台日航空旅客統計：下載官方檔、整理成 src/features/air-travel-stats/data/aviation-stats.json（2026-11-30）。

資料來源（都是政府公開資料）：
  - 交通部民用航空局「民航運輸各機場營運量－按國際、兩岸及國內航線分」
    政府資料開放平臺 dataset 33238，授權：政府資料開放授權條款第 1 版。
    檔案是 ODS：工作表「5」＝年資料（民國 41 年起）＋最近約 13 個月的月資料；「5-1」＝最新一個月各機場。
  - 日本政府観光局（JNTO）「訪日外客統計」月別・国籍別 xlsx，每月中旬更新。

CAA 只提供最新的月資料，所以每次執行都把新的月份「併進」現有 JSON，歷史會越累積越長。
JNTO 的 xlsx 本身就含 2003 年起全部月份，每次整份重算。

每天由排程工作 kbs0830_AviationStats 呼叫（scripts/aviation-stats-update.ps1：跑這支 → 有變動就測試、commit、推到 main，CI 部署）。
資料沒變時不動檔案（輸出「沒有新資料」）。下載用系統的 curl（Python 3.14 驗不過民航局的憑證）。

用法（在專案根目錄；需要 openpyxl、defusedxml，桌機的 python3 user site 都有）：
  python3 scripts/build-aviation-stats.py
  python3 scripts/build-aviation-stats.py --jnto-xlsx 檔案路徑 --caa-ods 檔案路徑   # 用已下載的檔案，不連網
"""

import argparse
import datetime
import json
import re
import sys
import subprocess
import tempfile
import zipfile
from pathlib import Path

import defusedxml.ElementTree as ET  # 下載來的檔案不信任：用會擋 XXE 的解析器
import openpyxl

ROOT = Path(__file__).resolve().parent.parent
# 2026-12-09 重構後搬到 features/（舊路徑 src/lib/travel/ 讓 12/10～12/12 的排程每天 FileNotFoundError）。
# 檔案不存在就直接停：民航局只給最新月份、要併進既有 JSON，從空的開始等於丟掉累積的月資料（不能用 mkdir 修）
OUT = ROOT / "src" / "features" / "air-travel-stats" / "data" / "aviation-stats.json"
UA = {"User-Agent": "Mozilla/5.0 (kbs0830-aviation-stats build script)"}

CAA_DATASET = "https://data.gov.tw/dataset/33238"
CAA_INDEX_FALLBACK = "https://www.caa.gov.tw/FileAtt.ashx?lang=1&id=30682"
JNTO_PAGE = "https://www.jnto.go.jp/statistics/data/visitors-statistics/"
JNTO_BASE = "https://www.jnto.go.jp"

# JNTO 列名（日文）→ JSON 裡的 key
JNTO_ROWS = {"総数": "total", "台湾": "taiwan", "韓国": "korea", "中国": "china", "香港": "hongkong", "米国": "usa"}

NS_T = "{urn:oasis:names:tc:opendocument:xmlns:table:1.0}"
NS_X = "{urn:oasis:names:tc:opendocument:xmlns:text:1.0}"
NS_O = "{urn:oasis:names:tc:opendocument:xmlns:office:1.0}"


def fetch(url: str, timeout: int = 60) -> bytes:
    """用系統的 curl 下載。不用 urllib：民航局（www.caa.gov.tw）的憑證缺 Subject Key Identifier，Python 3.14 的 ssl 驗證不過
    （2026-11-30 排程化時發現：之前都是 curl 先下載、再用 --caa-ods／--jnto-xlsx 離線跑，直接連網其實從來沒跑通過）。
    不為這個把憑證驗證關掉；curl 用 Windows 內建的憑證庫，驗得過。"""
    r = subprocess.run(["curl", "-s", "-L", "--fail", "--max-time", str(timeout), "-A", UA["User-Agent"], url], capture_output=True, check=False)
    if r.returncode != 0:
        raise RuntimeError(f"curl 失敗（{r.returncode}）：{url}")
    return r.stdout


# ───────────────────────── 民航局 ─────────────────────────


def find_caa_ods_url() -> str:
    """dataset 頁 → 索引 CSV（名稱,版本,時間,路徑）→ 實際 ODS 的網址。"""
    index_url = CAA_INDEX_FALLBACK
    try:
        html = fetch(CAA_DATASET).decode("utf-8", "replace")
        m = re.search(r'"contentUrl":"(https://www\.caa\.gov\.tw/FileAtt\.ashx[^"]+)"', html)
        if m:
            index_url = m.group(1).replace("\\u0026", "&")
    except Exception as e:  # noqa: BLE001 — 頁面改版就退回寫死的網址
        print(f"  dataset 頁讀不到（{e}），改用備用索引網址", file=sys.stderr)
    csv_text = fetch(index_url).decode("utf-8-sig")
    rows = [ln.split(",") for ln in csv_text.splitlines() if ln.strip()]
    for r in rows[1:]:
        if r and r[-1].startswith("http"):
            print(f"  索引 CSV：{r[0]}（{r[1]}，{r[2]}）")
            return r[-1].strip()
    raise RuntimeError("索引 CSV 裡找不到下載路徑")


def read_ods(path: Path) -> dict[str, list[list[str]]]:
    root = ET.fromstring(zipfile.ZipFile(path).read("content.xml"))
    sheets: dict[str, list[list[str]]] = {}
    for tab in root.iter(NS_T + "table"):
        rows: list[list[str]] = []
        for row in tab.iter(NS_T + "table-row"):
            cells: list[str] = []
            for c in row:
                if c.tag not in (NS_T + "table-cell", NS_T + "covered-table-cell"):
                    continue
                rep = min(int(c.get(NS_T + "number-columns-repeated", "1")), 40)
                v = c.get(NS_O + "value")
                if v is None:
                    v = "".join("".join(p.itertext()) for p in c.findall(NS_X + "p"))
                cells.extend([v] * rep)
            while cells and cells[-1] == "":
                cells.pop()
            if cells and int(row.get(NS_T + "number-rows-repeated", "1")) < 5:
                rows.append(cells)
        sheets[tab.get(NS_T + "name")] = rows
    return sheets


def num(s: str) -> float | None:
    try:
        return float(s)
    except (TypeError, ValueError):
        return None


def pax_record(cells: list[str]) -> dict | None:
    """表 5 一列：[標籤, 架次×4, 旅客×5（總計、國際、兩岸、國內、過境）, 貨運×5]。"""
    v = [num(x) for x in cells[1:11]]
    if len(v) < 9 or any(x is None for x in v[:9]):
        return None
    return {
        "flights": int(v[0]),
        "total": int(v[4]),
        "intl": int(v[5]),
        "cross": int(v[6]),
        "domestic": int(v[7]),
        "transit": int(v[8]),
    }


def parse_caa(ods: Path) -> dict:
    sheets = read_ods(ods)
    annual: dict[str, dict] = {}
    monthly: dict[str, dict] = {}
    year = None
    for cells in sheets["5"]:
        label = cells[0].strip()
        ym = re.fullmatch(r"(\d+)年", label)
        mm = re.fullmatch(r"(\d+)月", label)
        if ym:
            year = int(ym.group(1)) + 1911
            rec = pax_record(cells)
            if rec:
                annual[str(year)] = rec
        elif mm and year:
            rec = pax_record(cells)
            if rec:
                monthly[f"{year}-{int(mm.group(1)):02d}"] = rec

    # 5-1：最新一個月各機場（標題列有「中華民國 115年10月份」）
    airports_rows = sheets["5-1"]
    period = None
    for cells in airports_rows[:8]:
        m = re.search(r"(\d+)年(\d+)月份", "".join(cells))
        if m:
            period = f"{int(m.group(1)) + 1911}-{int(m.group(2)):02d}"
            break
    if not period:
        raise RuntimeError("表 5-1 找不到月份標題")
    # 表 5-1 上面是「當月」、下面還接一張「1 月到當月累計」同樣機場名稱的表：遇到重複的機場就停，只收第一張
    airports: list[dict] = []
    seen: set[str] = set()
    total_row = None
    for cells in airports_rows:
        name = re.sub(r"\s+", "", cells[0])
        if name == "總計":
            if total_row is None:
                total_row = pax_record(cells)
            continue
        if not name or not re.search(r"(機場|航空站)$", name):
            continue
        if name in seen:
            break
        rec = pax_record(cells)
        if rec:
            seen.add(name)
            airports.append({"name": name, **rec})
    # 自我檢查：各機場加總一定等於表上的「總計」列，不符就是解析錯了（上次就是把累計表也吃進來）
    if total_row is None or sum(a["total"] for a in airports) != total_row["total"]:
        raise RuntimeError(f"機場加總 {sum(a['total'] for a in airports)} 對不上總計列 {total_row and total_row['total']}")
    return {"annual": annual, "monthly": monthly, "period": period, "airports": airports}


# ───────────────────────── JNTO ─────────────────────────


def find_jnto_xlsx_url() -> str:
    html = fetch(JNTO_PAGE).decode("utf-8", "replace")
    # 統計頁上「月別・国籍別」的 xlsx（檔名含發布日期，每月不同）
    urls = re.findall(r'href="(/statistics/data/_files/[^"]+\.xlsx)"', html)
    if not urls:
        raise RuntimeError("JNTO 統計頁找不到 xlsx 連結")
    return JNTO_BASE + urls[0]


def parse_jnto(xlsx: Path) -> dict:
    wb = openpyxl.load_workbook(xlsx, read_only=True, data_only=True)
    out: dict[str, dict[str, int]] = {k: {} for k in JNTO_ROWS.values()}
    for ws in wb.worksheets:
        if not re.fullmatch(r"\d{4}", ws.title):
            continue
        year = int(ws.title)
        rows = list(ws.iter_rows(values_only=True))
        hdr = next((r for r in rows[:8] if r and any(isinstance(c, str) and re.fullmatch(r"1月", c.strip()) for c in r)), None)
        if hdr is None:
            raise RuntimeError(f"{ws.title}：找不到月份表頭")
        month_col = {int(c.strip()[:-1]): i for i, c in enumerate(hdr) if isinstance(c, str) and re.fullmatch(r"\d{1,2}月", c.strip())}
        for r in rows:
            label = r[0].strip() if r and isinstance(r[0], str) else None
            key = JNTO_ROWS.get(label or "")
            if not key:
                continue
            for m, col in month_col.items():
                v = r[col] if col < len(r) else None
                if isinstance(v, (int, float)) and v > 0:
                    out[key].setdefault(f"{year}-{m:02d}", int(v))
    return out


# ───────────────────────── 主程式 ─────────────────────────


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--jnto-xlsx")
    ap.add_argument("--caa-ods")
    ap.add_argument("--force", action="store_true", help="資料沒變也照樣寫檔（排程的端到端測試用）")
    args = ap.parse_args()
    if not OUT.exists():  # 先檢查再下載：路徑錯了就不用白跑一趟
        sys.exit(f"找不到既有資料檔 {OUT}（搬過家？）——不從空的開始，免得蓋掉累積的月資料")

    tmp = Path(tempfile.mkdtemp(prefix="aviation-stats-"))
    if args.caa_ods:
        ods = Path(args.caa_ods)
        ods_url = "(本機檔案)"
    else:
        print("下載民航局檔案…")
        ods_url = find_caa_ods_url()
        ods = tmp / "caa.ods"
        ods.write_bytes(fetch(ods_url))
    if args.jnto_xlsx:
        xlsx = Path(args.jnto_xlsx)
        xlsx_url = "(本機檔案)"
    else:
        print("下載 JNTO 檔案…")
        xlsx_url = find_jnto_xlsx_url()
        xlsx = tmp / "jnto.xlsx"
        xlsx.write_bytes(fetch(xlsx_url))

    caa = parse_caa(ods)
    jnto = parse_jnto(xlsx)

    old = json.loads(OUT.read_text(encoding="utf-8"))
    monthly = {**old.get("taiwanMonthly", {}), **caa["monthly"]}  # 新資料蓋掉舊的（民航局事後會修正）
    airports = {**old.get("airports", {}), caa["period"]: caa["airports"]}
    # 年資料只收「整年」：今年的那列是 1 月到最新月的累計，不是全年，放進來會讓年對年的比較看起來像大崩跌
    cur_y, cur_m = int(caa["period"][:4]), int(caa["period"][5:])
    annual = {y: r for y, r in {**old.get("taiwanAnnual", {}), **caa["annual"]}.items() if int(y) >= 2016 and (int(y) < cur_y or cur_m == 12)}

    data = {
        "updated": datetime.date.today().isoformat(),
        "caa": {"period": caa["period"], "url": ods_url},
        "jnto": {"through": max(jnto["taiwan"]), "url": xlsx_url},
        "taiwanAnnual": dict(sorted(annual.items())),
        "taiwanMonthly": dict(sorted(monthly.items())),
        "airports": dict(sorted(airports.items())),
        "japan": {k: dict(sorted(v.items())) for k, v in jnto.items()},
    }
    # 資料沒變就不動檔案：排程每天跑一次，只有 JNTO（每月中旬）或民航局（每月 25 日前後）真的更新了才會有 commit
    strip = lambda d: {k: v for k, v in d.items() if k != "updated"}  # noqa: E731
    if old and not args.force and strip(old) == strip(data):
        print(f"沒有新資料（民航局 {data['caa']['period']}、JNTO 到 {data['jnto']['through']}），檔案不動")
        return
    OUT.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")

    print(f"寫入 {OUT.relative_to(ROOT)}（{OUT.stat().st_size / 1024:.0f} KB）")
    print(f"  民航局：年資料 {len(data['taiwanAnnual'])} 年、月資料 {len(data['taiwanMonthly'])} 個月、機場快照 {list(data['airports'])}")
    print(f"  JNTO：台灣 {len(jnto['taiwan'])} 個月（{min(jnto['taiwan'])} ~ {max(jnto['taiwan'])}）")


if __name__ == "__main__":
    main()
