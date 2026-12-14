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


# 只有「已知無害的前導指令」才可能把引號內的字當純文字；任何別的指令（含 bash／node／python／iex…）一律不放行
_SAFE_LEADERS = {
    "grep", "egrep", "fgrep", "rg", "echo", "printf", "cat", "head", "tail", "wc", "ls", "cd", "set-location", "sl",
    "select-string", "sls", "write-output", "write-host", "get-content", "type",
}
# 這些旗標會讓「無害指令」去執行別的程式（rg --pre、git grep -O、git -c alias.x=!cmd、--ext-diff、--pager…）：出現就不放行
_RUNS_COMMANDS = re.compile(
    r"^(--pre(-glob)?(=.*)?|-O.*|--open-files-in-pager(=.*)?|--ext-diff|--textconv|--pager(=.*)?|--exec(=.*)?|"
    r"-exec|--config-env(=.*)?|--output(=.*)?|--upload-pack(=.*)?|--receive-pack(=.*)?|--exec-path(=.*)?)$",
    re.IGNORECASE,
)
_SAFE_GIT_SUBCMDS = {"commit", "log", "grep", "show", "diff", "status", "add", "tag", "notes"}


def _segments_are_harmless(masked):
    terminators = {m.group(2) for m in _HEREDOC.finditer(masked)}
    for seg in re.split(r"[;&|\n]+", masked):
        seg = seg.strip().lstrip("(").strip()
        if not seg or re.fullmatch(r"[Q\"'\s]*", seg) or seg in terminators:
            continue
        toks = seg.split()
        while toks and re.fullmatch(r"[A-Za-z_]\w*=\S*", toks[0]):  # FOO=bar 前綴
            toks.pop(0)
        if not toks:
            return False
        lead = os.path.basename(toks[0].replace("\\", "/")).lower()
        if any(_RUNS_COMMANDS.match(t) for t in toks[1:]):
            return False
        if lead in _SAFE_LEADERS:
            continue
        if lead == "git" and len(toks) > 1:
            if "-c" in toks[1:]:  # git -c alias.x=!cmd 會執行別的程式
                return False
            sub = next((t for t in toks[1:] if not t.startswith("-") and not re.fullmatch(r"[\"']?Q*[\"']?", t)), "")
            if sub.lower() in _SAFE_GIT_SUBCMDS:
                continue
            return False
        if lead == "node" and len(toks) > 1 and toks[1].replace("\\", "/").endswith("scripts/admin-db.js"):
            continue
        return False
    return True


def package_install_only_in_quotes(command, rule_regex):
    """規則 regex 只在引號內／heredoc 內文裡才比對得到，而且整段指令只由已知無害的指令組成（白名單，其餘照擋）。"""
    masked = mask_quoted(command)
    if _WRAPPER.search(masked) or "$(" in command or "`" in command:
        return False
    if not _segments_are_harmless(masked):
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
