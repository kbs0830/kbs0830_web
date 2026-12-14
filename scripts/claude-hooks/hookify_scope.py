#!/usr/bin/env python3
"""hookify 規則的「範圍」判斷：只排除明顯誤擋，不放寬真正要擋的情況。

hookify 的規則只能比對指令文字，看不到「現在在哪個資料夾」，也分不出引號裡的字。
這個模組在規則比對前先過濾（filter_rules）：

1. block-commit-without-paths：只保護正式站資料夾（git 的主工作樹、資料夾名 kbs0830_web-master）。
   指令實際作用的資料夾（hook 的 cwd，加上指令裡的 cd <路徑>、git -C <路徑>）算出來是
   worktree 或別的 repo 就放行。算不出來（含 $變數、子殼層的 cd、資料夾不存在）一律照擋。
2. block-package-install：引號裡、heredoc 內文的字不算（grep 的搜尋字串、todo 的 --detail 說明、
   commit 訊息）。但指令有 bash -c／powershell -Command／node -e 這類「把引號內容當指令跑」的包裝時，
   整串照舊比對，不放行。

安裝：python3 scripts/claude-hooks/install.py（複製到 ~/.claude/hooks，並補丁 hookify 外掛的 rule_engine.py）。
這個檔不依賴 hookify 內部，只用標準函式庫；任何錯誤都回「照擋」。
"""
import os
import re
import subprocess

LIVE_DIR_NAME = "kbs0830_web-master"
COMMIT_RULES = {"block-commit-without-paths"}
QUOTE_AWARE_RULES = {"block-package-install"}

# 把引號內容當指令執行的包裝：出現就不能把引號內的字當成「只是文字」
_WRAPPER = re.compile(
    r"\b(bash|sh|zsh|cmd|cmd\.exe|powershell|powershell\.exe|pwsh|node|python3?|ruby|perl|eval|"
    r"iex|Invoke-Expression|Start-Process|xargs)\b[^;&|\n]*?(\s-c\b|\s/c\b|\s-e\b|\s-Command\b|"
    r"\s-EncodedCommand\b|\s-ArgumentList\b|\s-r\b)|\b(eval|iex|Invoke-Expression)\b",
    re.IGNORECASE,
)
_HEREDOC = re.compile(r"<<-?\s*(['\"]?)([A-Za-z_][A-Za-z0-9_]*)\1")
_GIT_COMMIT = re.compile(
    r"\bgit\s+((?:-C\s+(?:\"[^\"]*\"|'[^']*'|\S+)|-c\s+\S+|--[\w-]+(?:=\S+)?)\s+)*commit\b",
    re.IGNORECASE,
)
_CD = re.compile(r"(?:^|[;&|\n(]\s*|&&\s*)(?:cd|Set-Location|sl|chdir)\s+(?:-Path\s+|-LiteralPath\s+)?", re.IGNORECASE)


def mask_quoted(text):
    """把引號內容與 heredoc 內文換成同長度的 'Q'，引號本身與位置不變。"""
    out = list(text)
    n = len(text)
    i = 0
    heredocs = []  # 本行結束後要略過的 heredoc 結尾字
    while i < n:
        c = text[i]
        if c in "\"'":
            j = i + 1
            while j < n:
                if c == '"' and text[j] == "\\" and j + 1 < n:
                    j += 2
                    continue
                if text[j] == c:
                    break
                j += 1
            for k in range(i + 1, min(j, n)):
                if out[k] != "\n":
                    out[k] = "Q"
            i = j + 1
            continue
        m = _HEREDOC.match(text, i) if c == "<" else None
        if m:
            heredocs.append(m.group(2))
            i = m.end()
            continue
        if c == "\n" and heredocs:
            end = heredocs.pop(0)
            j = i + 1
            while j <= n:
                nl = text.find("\n", j)
                line_end = n if nl == -1 else nl
                if text[j:line_end].strip() == end:
                    break
                for k in range(j, line_end):
                    out[k] = "Q"
                if nl == -1:
                    j = n + 1
                    break
                j = nl + 1
            i = j
            continue
        i += 1
    return "".join(out)


def _unquote(tok):
    if len(tok) >= 2 and tok[0] == tok[-1] and tok[0] in "\"'":
        return tok[1:-1]
    return tok


def _read_arg(original, masked, pos):
    """從 pos 讀一個參數（尊重引號），回傳 (值, 結尾位置)。"""
    if pos >= len(original):
        return "", pos
    if masked[pos] in "\"'":
        q = masked[pos]
        end = masked.find(q, pos + 1)
        if end == -1:
            return "", len(original)
        return original[pos + 1:end], end + 1
    m = re.compile(r"[^\s;&|()]+").match(original, pos)
    return (m.group(0), m.end()) if m else ("", pos)


def _to_native(p):
    p = os.path.expandvars(os.path.expanduser(p))
    m = re.match(r"^/([a-zA-Z])(/|$)", p)  # Git Bash 的 /c/Users/...
    if m and os.name == "nt":
        p = m.group(1).upper() + ":" + p[2:]
    return p


def _resolve(base, arg):
    """回傳新資料夾，或 None（含 $變數、-、不存在）＝算不出來。"""
    if not arg or "$" in arg or "%" in arg or arg == "-" or "`" in arg:
        return None
    p = _to_native(arg)
    if not os.path.isabs(p):
        p = os.path.join(base, p)
    p = os.path.normpath(p)
    return p if os.path.isdir(p) else None


def _is_live_tree(directory):
    """directory 是否在「正式站資料夾」（git 主工作樹、資料夾名 kbs0830_web-master）。
    不是 git 資料夾、算不出來都回 True（照擋）。"""
    try:
        r = subprocess.run(
            ["git", "rev-parse", "--show-toplevel", "--git-dir", "--git-common-dir"],
            cwd=directory, capture_output=True, text=True, timeout=5,
        )
    except Exception:
        return True
    lines = r.stdout.split("\n")
    if r.returncode != 0 or len(lines) < 3:
        # 不在任何 git repo：沒有共用暫存區可保護，但「算不出來」一律照擋比較安全，
        # 只有明確的 git 失敗訊息（not a git repository）才放行
        return "not a git repository" not in r.stderr.lower()
    top, gdir, common = (os.path.normcase(os.path.realpath(os.path.join(directory, x))) for x in lines[:3])
    top_name = os.path.basename(top.rstrip("\\/"))
    is_main_tree = os.path.normcase(os.path.realpath(gdir)) == os.path.normcase(os.path.realpath(common))
    return is_main_tree and top_name.lower() == LIVE_DIR_NAME.lower()


def commit_touches_live_folder(command, cwd):
    """指令裡有任何一個 git commit 作用在正式站資料夾（或算不出來）就回 True。"""
    if not cwd or not os.path.isdir(cwd):
        return True
    masked = mask_quoted(command)
    commits = list(_GIT_COMMIT.finditer(masked))
    if not commits:
        return True
    # 會改變 git 作用資料夾、又不好追蹤的寫法一律照擋
    if re.search(r"--git-dir|--work-tree|\bGIT_(DIR|WORK_TREE|INDEX_FILE|COMMON_DIR)\b|core\.worktree|"
                 r"\b(pushd|popd|Push-Location|Pop-Location)\b", command, re.IGNORECASE):
        return True
    # 子殼層／大括號裡的 cd 只影響一段，這裡不追蹤：照擋
    cds = list(_CD.finditer(masked))
    if cds and re.search(r"[({]", masked):
        return True
    cur = os.path.normpath(cwd)
    ci = 0
    live = False
    for cm in commits:
        while ci < len(cds) and cds[ci].end() <= cm.start():
            arg, _ = _read_arg(command, masked, cds[ci].end())
            nxt = _resolve(cur, arg)
            if nxt is None:
                return True
            cur = nxt
            ci += 1
        target = cur
        c_args = re.findall(r"-C\s+(\"[^\"]*\"|'[^']*'|\S+)", command[cm.start():cm.end()])
        if len(c_args) > 1:
            return True
        if c_args:
            nxt = _resolve(cur, _unquote(c_args[0]))
            if nxt is None:
                return True
            target = nxt
        if _is_live_tree(target):
            live = True
    return live


# 白名單：只有「已知無害的前導指令」＋「已知安全的旗標」才可能把引號內的字當純文字。
# 不認得的指令、旗標（含縮寫、引號包起來的旗標、環境變數前綴）一律不放行，照擋。
_SAFE_LEADERS = {"grep", "egrep", "fgrep", "rg", "echo", "printf", "cat", "head", "tail", "wc", "ls", "cd"}
# PowerShell 唯讀指令：旗標名稱很多（-Pattern、-Path…），不執行外部程式，旗標不限
_PS_LEADERS = {"select-string", "sls", "write-output", "write-host", "get-content", "type", "set-location", "sl"}
_PS_PARAM = re.compile(
    r"^-(Path|LiteralPath|Pattern|SimpleMatch|CaseSensitive|List|Quiet|Context|Raw|TotalCount|Tail|Head|NoNewline|"
    r"Encoding|Include|Exclude|InputObject|Object|ForegroundColor)(:\S*)?$", re.IGNORECASE)
_SAFE_GIT_SUBCMDS = {"commit", "log", "grep", "show", "diff", "status", "add", "tag"}
_SAFE_SHORT_FLAGS = re.compile(r"^-([rnilcvwEFHhsqoaegt]+|[ABC]\d+|\d+)$")
_SAFE_LONG_FLAGS = {
    "--", "--recursive", "--ignore-case", "--line-number", "--count", "--files-with-matches", "--no-color",
    "--oneline", "--stat", "--no-verify", "--dry-run", "--amend", "--cached", "--short", "--porcelain",
}
_SAFE_LONG_PREFIXES = ("--include=", "--exclude=", "--exclude-dir=", "--color=never")
_SAFE_GIT_SHORT = re.compile(r"^-([mqasnp]+|[SG])$")


def _flag_ok(value, lead, sub):
    if not value.startswith("-") or value == "-":
        return True
    if lead == "node":  # scripts/admin-db.js 自己的旗標（--detail、--status…），不會執行外部程式
        return True
    if lead in _PS_LEADERS:
        return _PS_PARAM.match(value) is not None
    if lead == "git":
        return (_SAFE_GIT_SHORT.match(value) is not None or value in _SAFE_LONG_FLAGS
                or value.startswith(_SAFE_LONG_PREFIXES))
    return (_SAFE_SHORT_FLAGS.match(value) is not None or value in _SAFE_LONG_FLAGS
            or value.startswith(_SAFE_LONG_PREFIXES))


def _segments_are_harmless(command, masked):
    terminators = {m.group(2) for m in _HEREDOC.finditer(masked)}
    for sm in re.finditer(r"[^;&|\n]+", masked):
        seg = sm.group(0).strip()
        if not seg or re.fullmatch(r"[Q\"'\s]*", seg) or seg in terminators:
            continue
        toks = [(m.group(0), command[sm.start() + m.start():sm.start() + m.end()]) for m in re.finditer(r"\S+", sm.group(0))]
        if not toks or toks[0][0].startswith("("):
            return False
        lead_masked, lead_orig = toks[0]
        if re.fullmatch(r"[A-Za-z_]\w*=\S*", lead_masked):  # 環境變數前綴（GIT_*、PAGER、RIPGREP_CONFIG_PATH…）一律不放行
            return False
        lead = os.path.basename(lead_orig.replace("\\", "/")).lower()
        rest = [o.replace('"', "").replace("'", "") for _, o in toks[1:]]  # 去掉引號後的值（"--pre=x" 也看得到）
        sub = ""
        if lead == "git":
            sub = next((v for v in rest if not v.startswith("-") and v), "")
            if sub.lower() not in _SAFE_GIT_SUBCMDS:
                return False
        elif lead == "node":
            first_masked, first_orig = toks[1] if len(toks) > 1 else ("", "")
            if first_masked != first_orig or first_orig.replace("\\", "/") not in ("scripts/admin-db.js", "./scripts/admin-db.js"):
                return False
        elif lead in _PS_LEADERS:
            orig_seg = command[sm.start():sm.end()]
            if re.search(r"[{}(@$`]", orig_seg):
                return False
        elif lead not in _SAFE_LEADERS:
            return False
        if not all(_flag_ok(v, lead, sub) for v in rest):
            return False
    return True


def package_install_only_in_quotes(command, rule_regex):
    """規則 regex 只在引號內／heredoc 內文裡才比對得到，而且整段指令只由已知無害的指令組成（白名單，其餘照擋）。"""
    masked = mask_quoted(command)
    if _WRAPPER.search(masked):
        return False
    # bash 與 PowerShell 對引號、跳脫、展開的解讀不同：任何一邊可能分歧的寫法都不放行
    if "$" in command or "`" in command or re.search(r"\\[\"']|\"\"|''", command):
        return False
    if re.search(r"[(){}]|<\(|>\(", masked):  # 引號外的括號、大括號、行程替換
        return False
    # 引號外的註解符號會讓兩邊對引號配對的解讀分歧；PowerShell 還把全形／彎引號當引號
    if "#" in masked or masked.count('"') % 2 or masked.count("'") % 2:  # 引號外任何 #、引號沒成對
        return False
    if re.search("[\u2018\u2019\u201a\u201b\u201c\u201d\u201e\u201f]", command):
        return False
    if not _segments_are_harmless(command, masked):
        return False
    try:
        return re.search(rule_regex, masked, re.IGNORECASE) is None
    except re.error:
        return False


def filter_rules(rules, input_data):
    """依指令實際作用的資料夾與引號位置，濾掉明顯誤擋的規則。出任何錯都保留規則（照擋）。"""
    tool_input = (input_data or {}).get("tool_input") or {}
    command = tool_input.get("command")
    if not isinstance(command, str):
        return rules
    cwd = (input_data or {}).get("cwd") or os.getcwd()
    kept = []
    for rule in rules:
        try:
            name = getattr(rule, "name", "")
            if name in COMMIT_RULES and not commit_touches_live_folder(command, cwd):
                continue
            if name in QUOTE_AWARE_RULES and rule.conditions:
                cond = rule.conditions[0]
                if cond.field == "command" and package_install_only_in_quotes(command, cond.pattern):
                    continue
        except Exception:
            pass
        kept.append(rule)
    return kept
