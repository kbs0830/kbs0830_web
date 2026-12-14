#!/usr/bin/env python3
"""日本 47 都道府縣・台灣人住宿熱度：觀光廳「宿泊旅行統計調査」第 2 次速報 → src/features/japan-stays/data/stays.json（2026-12-14）。

資料：每月第 2 次速報 Excel 的「参考第1表」＝施設所在地（47 都道府縣）× 國籍（出身地）別 外国人延べ宿泊者数（人泊）。
  只取 外国人合計、台湾、韓国、香港 四欄。觀光廳把標準誤差率 30% 以上的估計值加「*」，這裡另外記在 e（誤差大）。
  2026 年 1 月起國籍別的調查範圍從「從業者 10 人以上的設施」改成「客室 20 室以上的設施」（層化基準見直し），每月記在 b。
授權：觀光廳網站適用「公共データ利用規約（第1.0版）」（PDL1.0），頁面要寫出處＋加工註記（features/japan-stays/lib/source.ts）。

下載有節制：
  - 只抓 JSON 裡還沒有的月份（或觀光廳換了檔案的月份）。平常一個月跑一次＝下載 1 個約 350KB 的檔。
  - 下載過的 xlsx 留在暫存資料夾（--cache），重跑不重抓；兩次下載之間至少等 --delay 秒（預設 3）。
  - 第一次回填 2015 年起約 140 個檔（約 50MB），照 --delay 慢慢抓。
版面對不上（找不到参考第1表、47 縣不齊、沒有台湾欄）的月份不硬套：記在 missing（原因），頁面顯示「沒有資料」。

用法（在專案根目錄；需要 openpyxl，桌機 python3 user site 有）：
  python3 scripts/build-japan-stays.py                 # 增量更新
  python3 scripts/build-japan-stays.py --from 2019-01  # 只要這個月以後
  python3 scripts/build-japan-stays.py --max-downloads 10 --dry-run   # 試抓 10 個、不寫檔
單元測試：python3 -m unittest scripts/test_build_japan_stays.py（不連網）
"""

import argparse
import datetime
import html as htmllib
import json
import re
import subprocess
import sys
import tempfile
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "src" / "features" / "japan-stays" / "data" / "stays.json"
UA = "Mozilla/5.0 (kbs0830 japan-stays build script)"
BASE = "https://www.mlit.go.jp"
# 第 2 次速報的列表頁：當年在 shukuhakutokei.html，過去的年份從 kako_2jisokuho.html 連出去（每年一頁，新年份會自動多一頁）
INDEX_PAGES = [
    f"{BASE}/kankocho/tokei_hakusyo/shukuhakutokei.html",
    f"{BASE}/kankocho/tokei_hakusyo/shukuhakutokei/kako_2jisokuho.html",
]
PAGE_URL = INDEX_PAGES[0]

PREFS = [
    "北海道", "青森県", "岩手県", "宮城県", "秋田県", "山形県", "福島県", "茨城県", "栃木県", "群馬県",
    "埼玉県", "千葉県", "東京都", "神奈川県", "新潟県", "富山県", "石川県", "福井県", "山梨県", "長野県",
    "岐阜県", "静岡県", "愛知県", "三重県", "滋賀県", "京都府", "大阪府", "兵庫県", "奈良県", "和歌山県",
    "鳥取県", "島根県", "岡山県", "広島県", "山口県", "徳島県", "香川県", "愛媛県", "高知県", "福岡県",
    "佐賀県", "長崎県", "熊本県", "大分県", "宮崎県", "鹿児島県", "沖縄県",
]
NATS = {"tw": "台湾", "kr": "韓国", "hk": "香港"}
ERA = {"平成": 1988, "令和": 2018}
# 解析方式改了（多抓欄位等）就加 1：舊 JSON 的月份不沿用，改從暫存的 xlsx 重新解析（暫存沒有才重新下載）
PARSER = 2


# ───────────────────────── 列表頁 → 每月的 xlsx 網址 ─────────────────────────

LABEL = re.compile(
    r"(?:(?P<y>\d{4})年（[^）]*）|(?P<era>平成|令和)(?P<en>\d+|元)年)"
    r"(?P<m1>\d{1,2})月(?:～(?P<m2>\d{1,2})月)?分（第(?P<n>[12])次速報値?）"
)
ANCHOR = re.compile(r"<a\b[^>]*?href=\"([^\"]+)\"[^>]*>(.*?)</a>", re.S | re.I)


def _text(fragment: str) -> str:
    return re.sub(r"\s+", " ", htmllib.unescape(re.sub(r"<[^>]+>", " ", fragment))).strip()


def _label_months(m: re.Match) -> tuple[int, list[int], int]:
    if m.group("y"):
        year = int(m.group("y"))
    else:
        n = m.group("en")
        year = ERA[m.group("era")] + (1 if n == "元" else int(n))
    m1 = int(m.group("m1"))
    m2 = int(m.group("m2") or m1)
    return year, list(range(m1, m2 + 1)), int(m.group("n"))


def parse_index(html: str, page_url: str) -> dict[str, str]:
    """列表頁 HTML → {"2026-09": xlsx 網址}。只收第 2 次速報的「集計結果」Excel。
    兩種版面都有：新的把「2026年（令和8年）9月分（第2次速報値）集計結果」寫在連結文字裡；
    2022 年以前是標題「令和4年12月分（第2次速報値）」在前、連結文字只有「集計結果（12月）」。
    推移表、年確定值、第 1 次速報的 Excel 一律不收。一個檔涵蓋多個月（平成27年1月～3月分）時每個月都指到同一個檔。"""
    out: dict[str, str] = {}
    prev_end = 0
    for a in ANCHOR.finditer(html):
        href, inner = a.group(1).strip(), a.group(2)
        if not re.search(r"\.xlsx?$", href, re.I):
            continue
        anchor_text = _text(inner)
        window = _text(html[prev_end : a.start()]) + " " + anchor_text
        prev_end = a.end()
        if "推移" in anchor_text or "確定" in anchor_text:
            continue
        own = list(LABEL.finditer(anchor_text))
        if own:
            lab = own[-1]
        elif re.match(r"集計結果", anchor_text):
            found = list(LABEL.finditer(window))
            if not found:
                continue
            lab = found[-1]
            # 連結文字的月份要跟標題對得上（集計結果（12月）↔ 12月分）
            mm = re.search(r"（(\d{1,2})月", anchor_text)
            if mm and int(mm.group(1)) != int(lab.group("m1")):
                continue
        else:
            continue
        year, months, n = _label_months(lab)
        if n != 2:
            continue
        url = href if href.startswith("http") else BASE + href if href.startswith("/") else page_url.rsplit("/", 1)[0] + "/" + href
        for m in months:
            out.setdefault(f"{year}-{m:02d}", url)
    return out


def year_pages(html: str) -> list[str]:
    """kako_2jisokuho.html 連出去的各年頁面。"""
    urls = []
    for a in ANCHOR.finditer(html):
        href = a.group(1).strip()
        if re.search(r"(page02_\d+\.html|kako_2jisokuho_[\w]+\.html)$", href):
            urls.append(href if href.startswith("http") else BASE + href)
    return list(dict.fromkeys(urls))


# ───────────────────────── xlsx → 47 縣的數字 ─────────────────────────


def cell_value(v) -> tuple[int | None, bool]:
    """'*16,410' → (16410, True)；1234 → (1234, False)；'-'、空白 → (None, False)。"""
    if v is None:
        return None, False
    if isinstance(v, (int, float)):
        return int(round(v)), False
    s = str(v).strip().replace(",", "").replace("，", "")
    star = s.startswith(("*", "＊"))
    s = s.lstrip("*＊").strip()
    if re.fullmatch(r"\d+(\.\d+)?", s):
        return int(round(float(s))), star
    return None, star


def pref_index(label) -> int | None:
    if not isinstance(label, str):
        return None
    s = re.sub(r"[\s　]+", "", label)
    s = re.sub(r"^\d+", "", s)
    return PREFS.index(s) if s in PREFS else None


def month_of(label) -> str | None:
    if not isinstance(label, str):
        return None
    s = re.sub(r"\s+", "", label)
    m = re.fullmatch(r"(平成|令和)(\d+|元)年(\d{1,2})月", s)
    if m:
        y = ERA[m.group(1)] + (1 if m.group(2) == "元" else int(m.group(2)))
        return f"{y}-{int(m.group(3)):02d}"
    m = re.fullmatch(r"(\d{4})年(\d{1,2})月", s)
    return f"{m.group(1)}-{int(m.group(2)):02d}" if m else None


def basis_of(text: str) -> str:
    t = re.sub(r"\s+", "", text)
    if "客室数20室以上" in t:
        return "room20"
    if "従業者数10人以上" in t:
        return "emp10"
    return "other"


def parse_sheet(rows: list[tuple]) -> dict:
    """参考第1表一張工作表的列 → {"ym", "b", "jp"（全國合計）, "t", "tw", "kr", "hk", "e"}；版面不對就丟 ValueError（訊息＝原因）。"""
    head = " ".join(str(c) for r in rows[:3] for c in r if c is not None)
    if "国籍" not in head or "外国人延べ宿泊者数" not in head:
        raise ValueError("不是國籍別外國人延べ宿泊者數的表")
    hdr = next((i for i, r in enumerate(rows[:12]) if any(c == "台湾" for c in r)), None)
    if hdr is None:
        raise ValueError("找不到「台湾」欄")
    cols = {k: rows[hdr].index(v) if v in rows[hdr] else None for k, v in NATS.items()}
    if cols["tw"] is None:
        raise ValueError("找不到「台湾」欄")
    total_hdr = " ".join(str(r[1]) for r in rows[: hdr + 1] if len(r) > 1 and r[1] is not None)
    if "外国人" not in total_hdr:
        raise ValueError("第 2 欄不是外国人延べ宿泊者数")
    ym = None
    data = {k: [None] * 47 for k in ["t", *NATS]}
    err: dict[str, list[int]] = {k: [] for k in ["t", *NATS]}
    seen = set()
    jp: dict[str, int | None] = {}
    for r in rows[hdr + 1 :]:
        if not r:
            continue
        if ym is None:
            ym = month_of(r[0])
            if ym:  # 月份那一列＝全國合計
                for k, c in [("t", 1), *cols.items()]:
                    if c is not None and c < len(r):
                        jp[k] = cell_value(r[c])[0]
        i = pref_index(r[0])
        if i is None or i in seen:
            continue  # 運輸局（再掲）在 47 縣後面，名稱不一樣，自然略過
        seen.add(i)
        for k, c in [("t", 1), *cols.items()]:
            if c is None or c >= len(r):
                continue
            v, star = cell_value(r[c])
            data[k][i] = v
            if star:
                err[k].append(i)
    if len(seen) != 47:
        raise ValueError(f"都道府縣只對到 {len(seen)} 個")
    if ym is None:
        raise ValueError("找不到月份列")
    if sum(v is None for v in data["tw"]) > 0:
        raise ValueError("台湾欄有空白")
    out = {"ym": ym, "b": basis_of(head), "jp": jp, **{k: data[k] for k in ["t", *NATS] if cols.get(k, 1) is not None}}
    e = {k: v for k, v in err.items() if v}
    if e:
        out["e"] = e
    return out


def parse_workbook(path: Path) -> dict[str, dict]:
    """一個 xlsx → {"2026-09": {...}}。一個檔可能有好幾個月（2015 年 1～3 月合併檔）。"""
    import openpyxl  # 延後 import：單元測試只測純函式也能跑

    wb = openpyxl.load_workbook(path, read_only=True, data_only=True)
    out: dict[str, dict] = {}
    errors = []
    for ws in wb.worksheets:
        first = next(ws.iter_rows(min_row=1, max_row=1, values_only=True), ())
        title = str(first[0]) if first and first[0] else ""
        if "国籍" not in title or "施設所在地" not in title:
            continue
        rows = [tuple(r) for r in ws.iter_rows(values_only=True)]
        try:
            rec = parse_sheet(rows)
        except ValueError as e:
            errors.append(f"{ws.title}：{e}")
            continue
        out.setdefault(rec.pop("ym"), rec)
    wb.close()
    if not out and errors:
        raise ValueError("；".join(errors))
    if not out:
        raise ValueError("找不到國籍別的工作表")
    return out


# ───────────────────────── 主流程 ─────────────────────────


def fetch(url: str, dest: Path | None = None, timeout: int = 90) -> bytes:
    """用系統 curl（跟 build-aviation-stats.py 一樣，不關憑證驗證）。"""
    cmd = ["curl", "-s", "-L", "--fail", "--max-time", str(timeout), "-A", UA, url]
    if dest:
        cmd += ["-o", str(dest)]
    r = subprocess.run(cmd, capture_output=True, check=False)
    if r.returncode != 0:
        raise RuntimeError(f"curl 失敗（{r.returncode}）：{url}")
    return r.stdout


def file_id(url: str) -> str:
    return url.rsplit("/", 1)[-1]


def collect_index() -> dict[str, str]:
    months: dict[str, str] = {}
    pages = list(INDEX_PAGES)
    seen = set()
    while pages:
        url = pages.pop(0)
        if url in seen:
            continue
        seen.add(url)
        html = fetch(url).decode("utf-8", "replace")
        for ym, x in parse_index(html, url).items():
            months.setdefault(ym, x)
        if url.endswith("kako_2jisokuho.html"):
            pages += year_pages(html)
        time.sleep(1)
    return months


def month_range(a: str, b: str) -> list[str]:
    y, m = map(int, a.split("-"))
    out = []
    while f"{y}-{m:02d}" <= b:
        out.append(f"{y}-{m:02d}")
        m += 1
        if m > 12:
            y, m = y + 1, 1
    return out


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--from", dest="start", default="2015-01")
    ap.add_argument("--cache", type=Path, default=Path(tempfile.gettempdir()) / "kbs0830-japan-stays")
    ap.add_argument("--delay", type=float, default=3.0)
    ap.add_argument("--max-downloads", type=int, default=0, help="這次最多下載幾個檔（0＝不限）")
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()
    sys.stdout.reconfigure(encoding="utf-8")
    args.cache.mkdir(parents=True, exist_ok=True)

    old = json.loads(OUT.read_text(encoding="utf-8")) if OUT.exists() else {"data": {}, "missing": {}}
    index = {ym: u for ym, u in collect_index().items() if ym >= args.start}
    if not index:
        print("列表頁一個月份都沒找到（版面改了？），不動檔案", file=sys.stderr)
        return 1
    print(f"列表頁找到 {len(index)} 個月（{min(index)}～{max(index)}）")

    data: dict[str, dict] = {}
    missing: dict[str, str] = {}
    by_file: dict[str, list[str]] = {}
    for ym, url in index.items():
        by_file.setdefault(url, []).append(ym)
    downloads = 0
    for url, yms in sorted(by_file.items(), key=lambda kv: kv[1][0]):
        fid = file_id(url)
        reuse = [ym for ym in yms if old.get("parser") == PARSER and old["data"].get(ym, {}).get("src") == fid]
        if len(reuse) == len(yms):
            for ym in yms:
                data[ym] = old["data"][ym]
            continue
        local = args.cache / fid
        if not local.exists():
            if args.max_downloads and downloads >= args.max_downloads:
                for ym in yms:
                    if ym in old["data"]:
                        data[ym] = old["data"][ym]
                continue
            if downloads:
                time.sleep(args.delay)
            print(f"  下載 {','.join(yms)}：{url}")
            fetch(url, local)
            downloads += 1
        try:
            parsed = parse_workbook(local)
        except Exception as e:  # noqa: BLE001 — 版面對不上就記原因，不硬套
            for ym in yms:
                missing[ym] = str(e)
            print(f"  ✗ {','.join(yms)}：{e}")
            continue
        for ym in yms:
            if ym in parsed:
                data[ym] = {"src": fid, **parsed[ym]}
            else:
                missing[ym] = "檔案裡沒有這個月的國籍別表"

    latest = max(data) if data else None
    if latest is None:
        print("一個月份都沒解析成功，不動檔案", file=sys.stderr)
        return 1
    for ym in month_range(args.start, latest):
        if ym not in data and ym not in missing:
            missing[ym] = "列表頁沒有這個月的第 2 次速報 Excel"
    out = {
        "generated": datetime.date.today().isoformat(),
        "parser": PARSER,
        "page": PAGE_URL,
        "start": args.start,
        "latest": latest,
        "prefs": PREFS,
        "data": dict(sorted(data.items())),
        "missing": dict(sorted(missing.items())),
    }
    basis = sorted({(v["b"]) for v in data.values()})
    print(f"解析成功 {len(data)} 個月，沒有資料 {len(missing)} 個月，最新 {latest}，調查範圍：{basis}，這次下載 {downloads} 個檔")
    for ym, why in sorted(missing.items()):
        print(f"  沒有資料 {ym}：{why}")
    same = {k: v for k, v in old.items() if k != "generated"} == {k: v for k, v in out.items() if k != "generated"}
    if same:
        print("沒有新資料，不動檔案")
        return 0
    if args.dry_run:
        print("--dry-run：不寫檔")
        return 0
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"寫入 {OUT.relative_to(ROOT)}（{OUT.stat().st_size // 1024} KB）")
    return 0


if __name__ == "__main__":
    sys.exit(main())
