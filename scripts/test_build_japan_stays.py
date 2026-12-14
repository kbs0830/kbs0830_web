"""build-japan-stays.py 的單元測試（不連網、不讀真的 xlsx）：python3 -m unittest scripts/test_build_japan_stays.py
列表頁 HTML 與統計表的列都是測試自己造的，照 2026-12-14 實際看過的兩種版面。"""
import importlib.util
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("build_japan_stays", HERE / "build-japan-stays.py")
b = importlib.util.module_from_spec(spec)
spec.loader.exec_module(b)

NEW_PAGE = """
<a href="/kankocho/content/002048261.pdf">2026年（令和8年）9月分（第2次速報値）報道発表資料</a>
<a href="/kankocho/content/002048262.xlsx">2026年（令和8年）10月分（第1次速報値）集計結果 <img src="x.png">［Excel:26KB］</a>
<a href="/kankocho/content/002048264.xlsx">2026年（令和8年）9月分（第2次速報値）集計結果 <img src="x.png">［Excel:360KB］</a>
<a href="/kankocho/content/002048265.xlsx">推移表［Excel:1.3MB］</a>
<a href="/kankocho/content/002026762.xlsx">2025年（令和7年）確定値 集計結果</a>
<a href="/kankocho/content/002048007.xlsx">2026年（令和8年）8月分（第2次速報値）集計結果</a>
"""
OLD_PAGE = """
<p>令和元年5月分（第2次速報値）</p><a href="/kankocho/content/001300946.xlsx">集計結果（5月）</a>
<a href="/a.pdf">報告書</a><a href="/b.pdf">報道発表資料</a>
<p>平成31年4月分（第2次速報値）</p><a href="/kankocho/content/001295994.xlsx">集計結果（4月）</a>
<p>平成27年1月～3月分（第2次速報値）</p><a href="/kankocho/content/001094678.xlsx">集計結果（1月～3月）</a>
<p>平成26年10月～12月分</p><a href="/kankocho/content/001084376.xls">集計結果</a>
"""


def sheet(basis="（客室数20室以上の施設）", fukuoka_tw="139980", with_tw=True, n_prefs=47):
    head = ["韓国", "中国", "香港", "台湾" if with_tw else "米国", "その他"]
    rows = [
        ("参考第１表　施設所在地(47区分及び運輸局等)、国籍（出身地）（24区分）別外国人延べ宿泊者数",),
        ("　　" + basis,),
        (None,),
        ("施設所在地（47区分\n及び運輸局等）", "外国人延べ\n宿泊者数\n1)", "国籍（出身地）（24区分）"),
        (None, None, *head),
        (None,),
        ("令和8年9月", 10194170, 1429530, 1281400, 364200, 1619760, 1139570),
    ]
    for i, name in enumerate(b.PREFS[:n_prefs]):
        tw = fukuoka_tw if name == "福岡県" else 100 + i
        rows.append((f"　{i + 1:02d}{name}", 1000 + i, 10, 20, 30, tw, 5))
    rows.append(("運輸局等（再掲） 2)",))
    rows.append(("　北海道運輸局", 605380, 1, 2, 3, 4, 5))
    rows.append(("※標準誤差率が30％以上の推定値に＊印を付している。",))
    return rows


class IndexTest(unittest.TestCase):
    def test_new_layout(self):
        m = b.parse_index(NEW_PAGE, "https://www.mlit.go.jp/kankocho/tokei_hakusyo/shukuhakutokei.html")
        self.assertEqual(m, {
            "2026-09": "https://www.mlit.go.jp/kankocho/content/002048264.xlsx",
            "2026-08": "https://www.mlit.go.jp/kankocho/content/002048007.xlsx",
        })  # 第 1 次速報、推移表、確定値都不收

    def test_old_layout_and_quarter_file(self):
        m = b.parse_index(OLD_PAGE, "https://www.mlit.go.jp/x/y.html")
        self.assertEqual(m["2019-05"], "https://www.mlit.go.jp/kankocho/content/001300946.xlsx")
        self.assertEqual(m["2019-04"], "https://www.mlit.go.jp/kankocho/content/001295994.xlsx")
        for mm in ("01", "02", "03"):
            self.assertEqual(m[f"2015-{mm}"], "https://www.mlit.go.jp/kankocho/content/001094678.xlsx")
        self.assertNotIn("2014-10", m)  # 沒寫第 2 次速報的季報不收


class CellTest(unittest.TestCase):
    def test_values(self):
        self.assertEqual(b.cell_value(1234), (1234, False))
        self.assertEqual(b.cell_value("*16,410"), (16410, True))
        self.assertEqual(b.cell_value("＊30"), (30, True))
        self.assertEqual(b.cell_value("-"), (None, False))
        self.assertEqual(b.cell_value(None), (None, False))

    def test_month_and_pref(self):
        self.assertEqual(b.month_of("令和元年7月"), "2019-07")
        self.assertEqual(b.month_of("平成27年 1月"), "2015-01")
        self.assertEqual(b.month_of("2026年9月"), "2026-09")
        self.assertIsNone(b.month_of("北海道"))
        self.assertEqual(b.pref_index("　40福岡県"), 39)
        self.assertIsNone(b.pref_index("　北海道運輸局"))


class SheetTest(unittest.TestCase):
    def test_parse(self):
        r = b.parse_sheet(sheet(fukuoka_tw="*139,980"))
        self.assertEqual(r["ym"], "2026-09")
        self.assertEqual(r["b"], "room20")
        self.assertEqual(r["tw"][39], 139980)
        self.assertEqual(r["e"], {"tw": [39]})
        self.assertEqual(r["t"][0], 1000)
        self.assertEqual(r["hk"][0], 30)
        self.assertEqual(r["jp"], {"t": 10194170, "tw": 1619760, "kr": 1429530, "hk": 364200})
        self.assertEqual(len(r["t"]), 47)  # 運輸局（再掲）不算進去

    def test_old_basis(self):
        self.assertEqual(b.parse_sheet(sheet(basis="（従業者数10人以上の施設）"))["b"], "emp10")

    def test_layout_mismatch_raises(self):
        with self.assertRaisesRegex(ValueError, "台湾"):
            b.parse_sheet(sheet(with_tw=False))
        with self.assertRaisesRegex(ValueError, "46"):
            b.parse_sheet(sheet(n_prefs=46))


if __name__ == "__main__":
    unittest.main()
