#!/usr/bin/env python3
"""hookify_scope 的單元測試（python3 scripts/claude-hooks/test_scope.py）。
路徑從這個檔案的位置推算，不寫死使用者資料夾；需要在 kbs0830_web-master 的 worktree 或正式站資料夾裡跑。"""
import os
import subprocess
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import hookify_scope as h  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
TOP = subprocess.run(["git", "rev-parse", "--show-toplevel"], cwd=HERE, capture_output=True, text=True).stdout.strip()
COMMON = subprocess.run(["git", "rev-parse", "--path-format=absolute", "--git-common-dir"], cwd=HERE,
                        capture_output=True, text=True).stdout.strip()
LIVE = os.path.dirname(COMMON) if COMMON.endswith(".git") else TOP  # 主工作樹
WT = TOP  # 目前這個資料夾（在 worktree 裡跑時 = worktree）
IN_WORKTREE = os.path.normcase(os.path.realpath(WT)) != os.path.normcase(os.path.realpath(LIVE))

G = "git " + "commit"  # 避免這個檔的內文被 hookify 規則比對到
INSTALL = "pnpm " + "install"
fails = 0


def check(name, got, want):
    global fails
    ok = got == want
    fails += 0 if ok else 1
    print(("OK  " if ok else "BAD ") + name, got)


if IN_WORKTREE:
    check("worktree 裡不帶路徑 commit 放行", h.commit_touches_live_folder(G + " -m x", WT), False)
    check("worktree 裡 cd .. 回正式站 → 要擋", h.commit_touches_live_folder("cd ../../.. && " + G + " -m x", WT), True)
    check("worktree 裡 git -C 正式站 → 要擋", h.commit_touches_live_folder(f'git -C "{LIVE}" commit -m x', WT), True)
    check("正式站 cd 到 worktree 放行", h.commit_touches_live_folder(f'cd "{WT}" && ' + G + " -m x", LIVE), False)
    check("正式站 git -C worktree 放行", h.commit_touches_live_folder(f'git -C "{WT}" commit -m x', LIVE), False)
    check("正式站 先 commit 再到 worktree commit → 要擋", h.commit_touches_live_folder(G + f' -m a; cd "{WT}"; ' + G + " -m b", LIVE), True)
    check("子殼層的 cd 算不準 → 要擋", h.commit_touches_live_folder(f'(cd "{WT}" && ls); ' + G + " -m x", LIVE), True)
check("正式站不帶路徑 commit → 要擋", h.commit_touches_live_folder(G + " -m x", LIVE), True)
check("cd 到 $變數 算不出來 → 要擋", h.commit_touches_live_folder("cd $X && " + G + " -m x", LIVE), True)
check("cd 到不存在的資料夾 → 要擋", h.commit_touches_live_folder("cd /no/such/dir && " + G + " -m x", LIVE), True)
check("commit 訊息裡寫 cd 不算", h.commit_touches_live_folder(G + ' -m "cd /tmp"', LIVE), True)
check("heredoc commit 訊息（含括號）在正式站 → 要擋", h.commit_touches_live_folder(G + " -m \"$(cat <<'EOF'\nfoo (bar)\nEOF\n)\"", LIVE), True)
if IN_WORKTREE:
    check("heredoc commit 訊息（含括號）在 worktree 放行", h.commit_touches_live_folder(G + " -m \"$(cat <<'EOF'\nfoo (bar)\nEOF\n)\"", WT), False)

R = r"\b(pnpm|npm|yarn)\s+(install|i|ci|add|remove|rm|uninstall|update|up)\b(?![^;&|]*\s(-g|--global)\b)"
check("grep 搜尋字串裡的安裝指令放行", h.package_install_only_in_quotes(f'grep -rn "{INSTALL}" src', R), True)
check("單獨一句安裝指令 → 要擋", h.package_install_only_in_quotes(INSTALL, R), False)
check("bash -c 包起來 → 要擋", h.package_install_only_in_quotes(f'bash -c "{INSTALL}"', R), False)
check("powershell -Command 包起來 → 要擋", h.package_install_only_in_quotes('powershell -Command "npm i"', R), False)
check("heredoc 內文放行", h.package_install_only_in_quotes(f"cat <<'EOF'\n{INSTALL}\nEOF", R), True)
check("todo --detail 說明文字放行", h.package_install_only_in_quotes(f'node scripts/admin-db.js todo add --detail "不要 {INSTALL}"', R), True)
check("引號後面真的接安裝指令 → 要擋", h.package_install_only_in_quotes('echo "x"; pnpm add y', R), False)
check("$() 裡的安裝指令 → 要擋", h.package_install_only_in_quotes('echo "$(pnpm add y)"', R), False)
check("cat 讀 heredoc 內文放行", h.package_install_only_in_quotes(f"cat <<'EOF'\n{INSTALL}\nEOF", R), True)
check("heredoc 餵給 sh → 要擋", h.package_install_only_in_quotes(f"sh <<'EOF'\n{INSTALL}\nEOF", R), False)
check("echo 管到 bash → 要擋", h.package_install_only_in_quotes(f'echo "{INSTALL}" | bash', R), False)
check("python3 讀引號 → 要擋", h.package_install_only_in_quotes(f'python3 script.py "{INSTALL}"', R), False)
check("git commit -m 說明放行", h.package_install_only_in_quotes(f'git {G[4:]} -m "{INSTALL}"', R), True)
check("cd 後 grep 放行", h.package_install_only_in_quotes(f'cd src && grep "{INSTALL}" -r .', R), True)
check("--git-dir → 要擋", h.commit_touches_live_folder(f'git --git-dir=x {G[4:]} -m a', LIVE), True)
check("GIT_DIR 前綴 → 要擋", h.commit_touches_live_folder("GIT_DIR=x " + G + " -m a", LIVE), True)
check("pushd → 要擋", h.commit_touches_live_folder(f'pushd "{LIVE}" && ' + G + " -m a", LIVE), True)
check("兩個 -C → 要擋", h.commit_touches_live_folder(f'git -C a -C b {G[4:]} -m x', LIVE), True)
check("bash -c 包 commit → 要擋", h.commit_touches_live_folder('bash -c "' + G + ' -m x"', LIVE), True)
check("rg --pre → 要擋", h.package_install_only_in_quotes(f'rg --pre "{INSTALL}" x', R), False)
check("git grep -O → 要擋", h.package_install_only_in_quotes(f'git grep -O"{INSTALL}" x', R), False)
check("git -c alias → 要擋", h.package_install_only_in_quotes(f'git -c alias.x="!{INSTALL}" x', R), False)
check("git log --ext-diff → 要擋", h.package_install_only_in_quotes(f'git log --ext-diff -S "{INSTALL}"', R), False)
check("rg 一般搜尋放行", h.package_install_only_in_quotes(f'rg -n "{INSTALL}" src', R), True)
check("環境變數前綴 → 要擋", h.package_install_only_in_quotes(f'PAGER="{INSTALL}" git log', R), False)
check("引號包起來的 --pre → 要擋", h.package_install_only_in_quotes(f'rg "--pre={INSTALL}" x', R), False)
check("旗標縮寫 --pr → 要擋", h.package_install_only_in_quotes(f'rg --pr "{INSTALL}" x', R), False)
check("git --open-f 縮寫 → 要擋", h.package_install_only_in_quotes(f'git grep --open-f "{INSTALL}" x', R), False)
check("未知旗標 → 要擋", h.package_install_only_in_quotes(f'grep --foo "{INSTALL}" x', R), False)
check("git log --oneline 放行", h.package_install_only_in_quotes(f'git log --oneline -S "{INSTALL}"', R), True)
check("Select-String 放行", h.package_install_only_in_quotes(f'Select-String -Path a.md -Pattern "{INSTALL}"', R), True)
check("node 腳本路徑加引號 → 要擋", h.package_install_only_in_quotes(f'node "scripts/admin-db.js" todo add --detail "{INSTALL}"', R), False)
check("node 別的路徑 → 要擋", h.package_install_only_in_quotes(f'node /tmp/scripts/admin-db.js x "{INSTALL}"', R), False)
check("node 旗標在前 → 要擋", h.package_install_only_in_quotes(f'node -r evil scripts/admin-db.js "{INSTALL}"', R), False)
check("Select-String 搭配管線到 Select-Object → 要擋", h.package_install_only_in_quotes(f'Select-String -Path a -Pattern "{INSTALL}" | Select-Object -First 1', R), False)
check("Select-String 含 $() → 要擋", h.package_install_only_in_quotes(f'Select-String -Path a -Pattern "$({INSTALL})"', R), False)
check("Select-String 未知參數 → 要擋", h.package_install_only_in_quotes(f'Select-String -Path a -Foo "{INSTALL}"', R), False)
check("行程替換 <(…) → 要擋", h.package_install_only_in_quotes(f'cat <(echo {INSTALL})', R), False)
check("大括號 → 要擋", h.package_install_only_in_quotes(f'echo {{a,b}}; echo "{INSTALL}"', R), False)
check("跳脫引號 \\\" → 要擋", h.package_install_only_in_quotes('echo "a\\" ' + INSTALL + ' \\"b"', R), False)
check("雙引號連寫 \"\" → 要擋", h.package_install_only_in_quotes('echo "a""' + INSTALL + '"', R), False)
check("引號內有括號、一般 commit 訊息放行", h.package_install_only_in_quotes(f'git commit -m "fix (x): {INSTALL}"', R), True)
check("引號外註解符號 → 要擋", h.package_install_only_in_quotes(f'echo a # "\n{INSTALL}', R), False)
check("彎引號 → 要擋", h.package_install_only_in_quotes('echo \u201c' + INSTALL + '\u201d', R), False)
check("引號內的 # 不影響", h.package_install_only_in_quotes(f'grep "#{INSTALL}" x', R), True)
check("字中間的 # → 要擋", h.package_install_only_in_quotes(f'echo a#b "x"; {INSTALL}', R), False)
check("<# 區塊註解 → 要擋", h.package_install_only_in_quotes(f'echo <# "{INSTALL}" #> x', R), False)
check("引號沒成對 → 要擋", h.package_install_only_in_quotes(f'grep "{INSTALL} x', R), False)
sys.exit(1 if fails else 0)
