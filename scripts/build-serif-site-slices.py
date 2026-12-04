# 本站實際用到的襯線字（Noto Serif JP）小切片（2026-12-04，全站載入成本優化）。
#
# 背景：Google 把 Noto Serif JP 切成 125 片（scripts/build-serif-webfont.mjs 放進 public/fonts/serif/，每片 17～110KB），是照「日文常用度」切的。
#   本站的繁體中文標題字散在很多片裡：一篇部落格文章 7 個標題、51 個不同的字，就要下載 35 片、1.35MB（Slow 4G 下手機要多等好幾秒的頻寬）；
#   首頁也多下載 5 片（約 124KB），其中 33.6KB 那片只是為了 PINGWEI LI 的 I、W、E 三個字母。
# 做法：掃全站預先產生的 HTML，找出「class 含 font-serif 的元素底下的所有字」（全站 1000 頁只有約 1,100 個不同的字），
#   對每一片 Google 切片，只留下「本站用到、而且在這片裡的字」，輸出成同樣是可變字重的小檔（public/fonts/serif/site-<雜湊>.woff2，每檔幾 KB），
#   把對應的 @font-face（同一個家族名、同一個 font-weight 範圍）接在原本 CSS 的最後面。
#   CSS 規則同家族、範圍重疊時「後面的優先」→ 本站用到的字改走小檔；沒掃到的字（執行時才出現的字、新文章還沒重跑）照舊走前面 Google 的大切片，不會缺字。
#   不另開家族名、不做靜態字重：字型堆疊、字重（300／400）、後備字型的校準全都不用動，glyph 是同一份資料子集化，畫面跟以前一樣。
#
# 重跑時機：新增文章、新增頁面（標題用到新的中文字）之後。沒重跑也不會壞（新字走大切片），只是那一頁會多下載幾片。
#   --check 只列出「掃到、但目前沒被小檔涵蓋」的字，不寫檔案（可以放在上線前的檢查）。
# 用法（桌機；A14 沒裝 fonttools 的話先 pip install fonttools brotli）：
#   python scripts/build-serif-site-slices.py <預先產生的 HTML 資料夾，例 .live/.next-a/server/app> [--check]
# 輸入：public/fonts/serif/（Google 切片＋CSS，由 build-serif-webfont.mjs 產生）。輸出：public/fonts/serif/site-*.woff2、新的 CSS 檔（檔名帶雜湊）、
#   src/generated/serif-webfont.ts 的網址。
import collections
import glob
import hashlib
import os
import re
import sys
from html.parser import HTMLParser

from fontTools.subset import Options, Subsetter
from fontTools.ttLib import TTFont

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
FONT_DIR = os.path.join(ROOT, "public", "fonts", "serif")
GEN_TS = os.path.join(ROOT, "src", "generated", "serif-webfont.ts")
PRISTINE = os.path.join(ROOT, "scripts", "serif-google-faces.css")
MARK = "/* ---- site slices（scripts/build-serif-site-slices.py）---- */"
VOID = {"br", "img", "hr", "input", "meta", "link", "source", "wbr", "area", "base", "col", "embed", "track"}


class SerifText(HTMLParser):
    """收集 class 含 font-serif 的元素（含底下所有子元素）裡的文字"""

    def __init__(self):
        super().__init__()
        self.stack = []
        self.depth = 0
        self.text = []

    def handle_starttag(self, tag, attrs):
        if tag in VOID:
            return
        cls = dict(attrs).get("class") or ""
        serif = bool(re.search(r"(^|\s)font-serif(\s|$)", cls))
        self.stack.append(serif)
        if serif:
            self.depth += 1

    def handle_endtag(self, tag):
        if tag in VOID or not self.stack:
            return
        if self.stack.pop():
            self.depth -= 1

    def handle_data(self, data):
        if self.depth > 0:
            self.text.append(data)


def scan(html_dir):
    pages = {}
    for f in sorted(glob.glob(html_dir + "/**/*.html", recursive=True)):
        g = f.replace("\\", "/")
        if "/admin" in g:  # 站長後台不給訪客看，字不收
            continue
        p = SerifText()
        try:
            p.feed(open(f, encoding="utf8").read())
        except Exception:
            continue
        # 空格（U+20、U+A0、全形空白）也要算：不收的話，Google 的拉丁切片只因為一個空格就整片下載（2026-12-04 /en 實測多 33.6KB）
        chars = {c for c in "".join(p.text) if ord(c) >= 0x20 and (not c.isspace() or c in "  　")}
        if chars:
            pages[g] = chars
    return pages


def parse_ranges(value):
    out = []
    for part in value.split(","):
        part = part.strip().upper().removeprefix("U+")
        if not part:
            continue
        if "-" in part:
            a, b = part.split("-")
            out.append((int(a, 16), int(b, 16)))
        elif "?" in part:
            out.append((int(part.replace("?", "0"), 16), int(part.replace("?", "F"), 16)))
        else:
            out.append((int(part, 16), int(part, 16)))
    return out


def fmt_ranges(cps):
    cps = sorted(cps)
    out = []
    a = b = cps[0]
    for c in cps[1:]:
        if c == b + 1:
            b = c
        else:
            out.append((a, b))
            a = b = c
    out.append((a, b))
    return ",".join(f"U+{x:X}" if x == y else f"U+{x:X}-{y:X}" for x, y in out)


def current_css():
    """目前生效的 CSS 檔（src/generated/serif-webfont.ts 指到的那個）→ (路徑, 內容)"""
    ts = open(GEN_TS, encoding="utf8").read()
    name = re.search(r'/fonts/serif/(noto-serif-jp-[0-9a-f]+\.css)', ts).group(1)
    path = os.path.join(FONT_DIR, name)
    return path, open(path, encoding="utf8").read()


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    check = "--check" in sys.argv
    if not args:
        sys.exit(__doc__)
    pages = scan(args[0])
    df = collections.Counter(c for cs in pages.values() for c in cs)
    print(f"掃 {len(pages)} 頁，襯線字 {len(df)} 種（中日文 {sum(1 for c in df if ord(c) >= 0x2E80)}）")

    css_path, css = current_css()
    # Google 原本的規則（沒扣過字）：存在 scripts/serif-google-faces.css（build-serif-webfont.mjs 重新產生 CSS 時一起更新）。
    # 目前生效的 CSS 裡 Google 規則的範圍已經扣掉小檔涵蓋的字，不能當來源
    if os.path.exists(PRISTINE):
        base_css = open(PRISTINE, encoding="utf8").read()
    else:
        base_css = css.split(MARK)[0].rstrip() + "\n"
        open(PRISTINE, "w", encoding="utf8").write(base_css)
    # 每條 Google 規則：檔名＋範圍。site- 開頭的是本腳本自己產生的，不當來源
    faces = []
    for m in re.finditer(r"@font-face\{[^}]*?src:url\(/fonts/serif/([0-9a-f]+\.woff2)\)[^}]*?unicode-range:([^;}]+)\}", base_css):
        faces.append((m.group(1), parse_ranges(m.group(2))))
    print(f"Google 切片 {len(faces)} 片")

    by_src = collections.defaultdict(set)
    uncovered = set()
    for c in df:
        cp = ord(c)
        for name, rngs in faces:
            if any(a <= cp <= b for a, b in rngs):
                by_src[name].add(cp)
                break
        else:
            uncovered.add(c)
    if uncovered:
        print("Google 切片也沒有的字（走系統後備字型，跟以前一樣）：", "".join(sorted(uncovered)))

    # 現有小檔涵蓋的字（--check 用）
    covered = set()
    for m in re.finditer(r"/fonts/serif/site-[0-9a-f]+\.woff2\)[^}]*?unicode-range:([^;}]+)\}", css):
        for a, b in parse_ranges(m.group(1)):
            covered.update(range(a, b + 1))
    missing = [c for c in df if ord(c) not in covered and c not in uncovered]
    if check:
        print(f"目前沒被小檔涵蓋的字 {len(missing)} 種：", "".join(sorted(missing)[:200]))
        sys.exit(1 if missing else 0)

    # 清掉舊的小檔
    for old in glob.glob(os.path.join(FONT_DIR, "site-*.woff2")):
        os.remove(old)

    rules = []
    total = 0
    for name, cps in sorted(by_src.items()):
        t = TTFont(os.path.join(FONT_DIR, name))
        opts = Options()
        opts.notdef_outline = True
        opts.name_IDs = [1, 2]
        # 本站只有橫排：直排專用的 feature（vert／vrt2／vchw／vhal／vkrn／vpal）跟直排度量表不留；橫排的 kern（字距）、chws／halt（Chrome 的 text-spacing-trim 會用）、ccmp／liga／locl 保留
        opts.layout_features = ["kern", "ccmp", "liga", "locl", "chws", "halt"]
        opts.drop_tables = list(opts.drop_tables) + ["BASE", "STAT", "vhea", "vmtx", "VORG"]
        opts.flavor = "woff2"
        s = Subsetter(opts)
        s.populate(unicodes=sorted(cps))
        s.subset(t)
        t.flavor = "woff2"
        tmp = os.path.join(FONT_DIR, "_tmp.woff2")
        t.save(tmp)
        data = open(tmp, "rb").read()
        os.remove(tmp)
        out = f"site-{hashlib.sha256(data).hexdigest()[:16]}.woff2"
        open(os.path.join(FONT_DIR, out), "wb").write(data)
        total += len(data)
        rules.append(
            f'@font-face{{font-family:"Noto Serif JP";font-style:normal;font-weight:300 400;font-display:swap;src:url(/fonts/serif/{out}) format("woff2");unicode-range:{fmt_ranges(cps)}}}'
        )
    # 小檔涵蓋的字從 Google 規則的範圍扣掉：同家族範圍重疊時，Chrome 在字型還沒載好的空檔會把「所有涵蓋這個字的切片」都載下來
    # （實測 /en：Google 的拉丁切片 33.6KB＋小檔 17.1KB 兩個都下載），所以不能靠「後面優先」，要讓範圍不重疊
    site_cps = set().union(*by_src.values()) if by_src else set()

    def subtract(m):
        head, rng = m.group(1), m.group(2)
        keep = set()
        for a, b in parse_ranges(rng):
            keep.update(c for c in range(a, b + 1) if c not in site_cps)
        return f"{head}unicode-range:{fmt_ranges(keep)}}}" if keep else ""

    base_css = re.sub(r"(@font-face\{[^}]*?src:url\(/fonts/serif/[0-9a-f]+\.woff2\)[^}]*?)unicode-range:([^;}]+)\}", subtract, base_css)
    new_css = base_css + MARK + "\n" + "\n".join(rules) + "\n"
    new_name = f"noto-serif-jp-{hashlib.sha256(new_css.encode()).hexdigest()[:10]}.css"
    open(os.path.join(FONT_DIR, new_name), "w", encoding="utf8").write(new_css)
    if os.path.join(FONT_DIR, new_name) != css_path:
        os.remove(css_path)
    ts = open(GEN_TS, encoding="utf8").read()
    ts = re.sub(r"noto-serif-jp-[0-9a-f]+\.css", new_name, ts)
    open(GEN_TS, "w", encoding="utf8").write(ts)
    print(f"小檔 {len(rules)} 個、合計 {total // 1024}KB；CSS {new_name}（{len(new_css) // 1024}KB）")


if __name__ == "__main__":
    main()
