#!/usr/bin/env python3
"""安裝 hookify 擋下指令時的「原因」與「範圍」補丁（桌機，冪等，可重複執行）。

做三件事：
1. 複製 hookify_scope.py、hookify-powershell-bridge.py 到 ~/.claude/hooks/
2. 補丁 hookify 外掛的 core/rule_engine.py（cache 與 marketplaces 兩份）：
   - 擋下時輸出 hookSpecificOutput.permissionDecisionReason（給 Claude 看的原因與替代做法），
     外掛原本只有 systemMessage（給人看），Claude 只會看到「Blocked by hook」
   - 比對前先過 hookify_scope.filter_rules（worktree／別的 repo 的 commit、引號內的安裝字樣不擋）
3. 原檔備份成 rule_engine.py.orig-kbs（只備份一次）

外掛更新後補丁會被蓋掉，重跑這支即可；`--check` 只檢查不改。
"""
import glob
import os
import shutil
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
HOME = os.path.expanduser("~")
HOOKS_DIR = os.path.join(HOME, ".claude", "hooks")
MARK = "# kbs-hookify-patch"

OLD_FILTER = "        hook_event = input_data.get('hook_event_name', '')\n        blocking_rules = []\n"
NEW_FILTER = (
    "        hook_event = input_data.get('hook_event_name', '')\n"
    f"        {MARK}: scope filter (worktree commits, quoted words)\n"
    "        try:\n"
    "            import os as _os, sys as _sys\n"
    "            _d = _os.path.join(_os.path.expanduser('~'), '.claude', 'hooks')\n"
    "            if _d not in _sys.path:\n"
    "                _sys.path.insert(0, _d)\n"
    "            import hookify_scope\n"
    "            rules = hookify_scope.filter_rules(rules, input_data)\n"
    "        except Exception:\n"
    "            pass\n"
    "        blocking_rules = []\n"
)
OLD_REASON = (
    '                        "permissionDecision": "deny"\n'
    "                    },\n"
    '                    "systemMessage": combined_message\n'
)
NEW_REASON = (
    '                        "permissionDecision": "deny",\n'
    f'                        "permissionDecisionReason": combined_message + "\\n\\n(hookify rule block: follow the alternative above, do not reword the command to bypass it. Rule files: .claude/hookify.<name>.local.md)"  {MARK}\n'
    "                    },\n"
    '                    "systemMessage": combined_message\n'
)


def targets():
    base = os.path.join(HOME, ".claude", "plugins")
    return (glob.glob(os.path.join(base, "cache", "*", "hookify", "*", "core", "rule_engine.py"))
            + glob.glob(os.path.join(base, "marketplaces", "*", "plugins", "hookify", "core", "rule_engine.py")))


def patched(text):
    return MARK in text and "permissionDecisionReason" in text and "hookify_scope" in text


def main():
    check = "--check" in sys.argv
    bad = 0
    if not check:
        os.makedirs(HOOKS_DIR, exist_ok=True)
        for f in ("hookify_scope.py", "hookify-powershell-bridge.py"):
            shutil.copyfile(os.path.join(HERE, f), os.path.join(HOOKS_DIR, f))
    for t in targets():
        text = open(t, encoding="utf8").read()
        if patched(text):
            print("ok     ", t)
            continue
        if check:
            print("MISSING", t)
            bad += 1
            continue
        if OLD_FILTER not in text or OLD_REASON not in text:
            print("SKIP   (外掛版本改了，補丁對不上，請手動檢查)", t)
            bad += 1
            continue
        bak = t + ".orig-kbs"
        if not os.path.exists(bak):
            shutil.copyfile(t, bak)
        text = text.replace(OLD_FILTER, NEW_FILTER, 1).replace(OLD_REASON, NEW_REASON, 1)
        open(t, "w", encoding="utf8", newline="\n").write(text)
        print("patched", t)
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
