# 首頁用到的 Noto Serif JP 字（TODO Q18，2026-11-29）。
# 背景：next/font 把 Noto Serif JP 切成 124 片 unicode-range（變動字重，每片約 25～110KB），首頁用到的 43 個中文字散在 12 片裡，
# 手機一開首頁就下載約 330KB。這支從那些切片裡只挑出首頁那 43 個字、各做 300／400 兩個字重的靜態檔（各約 20KB），
# 給 src/app/fonts.ts 的 next/font/local 用；其他頁面的字不在裡面，照舊走 Google 的切片（unicode-range 會自己挑）。
#
# 重跑時機：首頁出現新的、用襯線體顯示的中文字（頁面上看到某個字是不同字型）。用法：
#   1. node scripts/.fontscan-tmp.mjs 之類的方式（掃首頁，列出 computed font-family 是 Noto Serif JP 的文字）產生字元清單檔
#   2. python scripts/build-serif-subset.py <字元清單.txt> <next 產生的字型資料夾，例 .live/.next-a/static/media>
# 需要 python 的 fonttools＋brotli（桌機有；A14 沒裝）。輸出到 src/app/fonts/，同時印出 unicode-range 給 fonts.ts。
import glob, os, sys, tempfile
from fontTools.ttLib import TTFont
from fontTools.subset import Subsetter, Options
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.merge import Merger

chars_file, media_dir = sys.argv[1], sys.argv[2]
chars = sorted({c for c in open(chars_file, encoding="utf8").read() if not c.isspace()})
want = {ord(c) for c in chars}
print("字數", len(want))

slices = []
for f in glob.glob(media_dir + "/*.woff2"):
    t = TTFont(f)
    if "Noto Serif JP" not in (t["name"].getDebugName(1) or ""):
        continue
    hit = want & set(t.getBestCmap())
    if hit:
        slices.append((f, hit))
covered = set().union(*[h for _, h in slices]) if slices else set()
missing = want - covered
print("用到的切片", len(slices), "沒找到字形的字", "".join(map(chr, sorted(missing))) or "無")

tmp = tempfile.mkdtemp()
for wght in (300, 400):
    parts = []
    for f, hit in slices:
        t = TTFont(f)
        t = instantiateVariableFont(t, {"wght": wght}, inplace=False)
        opts = Options()
        opts.layout_features = []
        opts.notdef_outline = True
        opts.name_IDs = [1, 2]
        opts.drop_tables += ["HVAR", "VVAR", "MVAR", "STAT", "avar", "fvar", "gvar", "GDEF", "GSUB", "GPOS", "BASE", "JSTF", "DSIG"]
        s = Subsetter(opts)
        s.populate(unicodes=sorted(hit))
        s.subset(t)
        path = os.path.join(tmp, f"p{len(parts)}-{wght}.ttf")
        t.save(path)
        parts.append(path)
    merged = Merger().merge(parts)
    merged.flavor = "woff2"
    out = f"src/app/fonts/noto-serif-jp-home-{wght}.woff2"
    merged.save(out)
    print(out, len(open(out, "rb").read()), "bytes")

def rng(cps):
    cps = sorted(cps); out = []; a = b = cps[0]
    for c in cps[1:]:
        if c == b + 1: b = c
        else: out.append((a, b)); a = b = c
    out.append((a, b))
    return ",".join(f"U+{a:X}" if a == b else f"U+{a:X}-{b:X}" for a, b in out)
print("unicode-range:", rng(covered))
