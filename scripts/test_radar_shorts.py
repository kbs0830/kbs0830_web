"""radar-shorts.py 的單元測試（不配音、不連網）：python3 -m unittest scripts/test_radar_shorts.py
資料全是測試自己造的，不讀正式的 data/。"""
import csv
import importlib.util
import json
import subprocess
import sys
import tempfile
import unittest
from datetime import date, timedelta
from pathlib import Path

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("radar_shorts", HERE / "radar-shorts.py")
rs = importlib.util.module_from_spec(spec)
spec.loader.exec_module(rs)

FORBIDDEN = ["距離", "涵蓋", "最低高度", "最遠", "行政區", "/nkust", "/radar-data", "李秉威", "地圖", "經緯度"]
FLIGHT_COLS = "first_seen,last_seen,duration_s,icao24,callsign,registration,aircraft_type,airline_icao,airline_name,operator,origin_iata,destination_iata,max_gs_kt".split(",")


def make_data(root: Path, with_flights=True, unique=60):
    days = {}
    keys = [(date.today() - timedelta(days=i)).isoformat() for i in (3, 2, 1)]
    for i, k in enumerate(keys):
        days[k] = {"unique": unique, "peak": 5, "polls": 100, "online": 100,
                   "airlines": {"CAL": 9 + i, "EVA": 8, "TTW": 6, "UIA": 5, "HVN": 4},
                   "types": {"A321": 20, "B738": 10, "B77W": 5, "B744": 2, "A169": 1, "GL6T": 1},
                   "hourPeak": [0, 0, 0, 0, 0, 1] + [3 + h % 4 for h in range(6, 24)]}
    (root / "radar.json").write_text(json.dumps({"since": keys[0], "days": days, "dex": {"A321": {"first": keys[0], "n": 60}}}), encoding="utf-8")
    (root / "radar-csv").mkdir()
    if with_flights:
        for k in keys:
            with (root / "radar-csv" / f"{k}-flights.csv").open("w", encoding="utf-8-sig", newline="") as f:
                w = csv.DictWriter(f, FLIGHT_COLS)
                w.writeheader()
                for j in range(30):
                    c = ["HKG", "NRT", "BKK", "MNL", "ICN"][j % 5]
                    w.writerow(dict(first_seen=f"{k}T{6 + j % 16:02d}:{j:02d}:00+08:00", duration_s=300, callsign=f"CAL{j}", aircraft_type="A321",
                                    airline_icao="CAL", origin_iata="KHH" if j % 2 else c, destination_iata=c if j % 2 else "KHH", max_gs_kt=200 + j))
    return keys


def run(*args):
    return subprocess.run([sys.executable, str(HERE / "radar-shorts.py"), *args], capture_output=True, text=True, encoding="utf-8")


class Shorts(unittest.TestCase):
    def test_rotation_skips_and_advances(self):
        with tempfile.TemporaryDirectory() as d:
            root = Path(d)
            make_data(root, with_flights=False)
            w = rs.load_window(root, 3)
            # records／routes 沒有逐架次資料 → 被跳過，輪到 records 時改選 routes 之後第一個可用的（summary）
            name, c, skipped = rs.choose(w, "rare", None)
            self.assertEqual(name, "summary")
            self.assertEqual(len(skipped), 2)
            self.assertEqual(rs.choose(w, None, None)[0], "summary")
            self.assertEqual(rs.choose(w, "summary", None)[0], "airlines")

    def test_all_templates_and_privacy(self):
        with tempfile.TemporaryDirectory() as d:
            root = Path(d)
            make_data(root)
            out_root = root / "out"
            for t in rs.TEMPLATES:
                r = run("--data-dir", str(root), "--out-root", str(out_root), "--template", t, "--no-audio")
                self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
            dirs = sorted(out_root.glob("*-*"))
            self.assertEqual(len(dirs), 6)
            for dd in dirs:
                text = (dd / "meta.txt").read_text(encoding="utf-8") + (dd / "script.txt").read_text(encoding="utf-8")
                self.assertIn("https://kbs0830.com/radar", text)
                self.assertIn("#Shorts", text)
                for bad in FORBIDDEN:
                    self.assertNotIn(bad, text, f"{dd.name} 出現 {bad}")
                self.assertTrue((dd / "cover.png").exists())

    def test_same_day_rerun_does_not_overwrite(self):
        with tempfile.TemporaryDirectory() as d:
            root = Path(d)
            make_data(root)
            for _ in range(2):
                self.assertEqual(run("--data-dir", str(root), "--out-root", str(root / "o"), "--template", "airlines", "--no-audio").returncode, 0)
            self.assertEqual(len(list((root / "o").iterdir())), 2)

    def test_zero_aircraft_skips_with_code_3(self):
        with tempfile.TemporaryDirectory() as d:
            root = Path(d)
            make_data(root, unique=0)
            r = run("--data-dir", str(root), "--out-root", str(root / "o"), "--no-audio")
            self.assertEqual(r.returncode, 3)
            self.assertIn("略過", r.stdout)
            self.assertFalse((root / "o").exists())

    def test_title_not_repeated(self):
        self.assertEqual(rs.pick_title(["a", "b"], ["a"]), "b")
        self.assertIn("a（", rs.pick_title(["a", "b"], ["a", "b"]))

    def test_numbers_match_csv(self):
        with tempfile.TemporaryDirectory() as d:
            root = Path(d)
            make_data(root)
            c, _ = rs.tpl_records(rs.load_window(root, 3))
            self.assertIn("最快地速，229節", c["slides"][0][1])  # j=29 → 200+29
            r, _ = rs.tpl_routes(rs.load_window(root, 3))
            self.assertEqual(r["cover"][2], 5)  # 5 個城市


if __name__ == "__main__":
    unittest.main()
