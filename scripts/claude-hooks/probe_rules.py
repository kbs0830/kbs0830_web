#!/usr/bin/env python3
"""每條 block 規則各送一個「該被擋」的輸入進 hookify 的 PreToolUse hook，確認都回 deny 且帶 permissionDecisionReason。
用法：python3 scripts/claude-hooks/probe_rules.py [輸出的 .md]（沒給就印到畫面）。
輸入只送進 hook 腳本、不會真的執行，所以不會碰到正式站。"""
import json
import os
import subprocess
import sys

HOME = os.path.expanduser("~")
PLUGIN = os.path.join(HOME, ".claude", "plugins", "cache", "claude-plugins-official", "hookify", "0.1.1")
BRIDGE = os.path.join(HOME, ".claude", "hooks", "hookify-powershell-bridge.py")
HERE = os.path.dirname(os.path.abspath(__file__))
TOP = subprocess.run(["git", "rev-parse", "--show-toplevel"], cwd=HERE, capture_output=True, text=True).stdout.strip()
COMMON = subprocess.run(["git", "rev-parse", "--path-format=absolute", "--git-common-dir"], cwd=HERE,
                        capture_output=True, text=True).stdout.strip()
LIVE = os.path.dirname(COMMON)  # 主工作樹＝正式站資料夾
G = "git " + "commit"
INSTALL = "pnpm " + "add --help"
KILL = "taskkill /? " + "node"

PROBES = [
    ("block-commit-without-paths", "Bash", {"command": f'cd "{LIVE}" && {G} --dry-run -q -m probe'}),
    ("block-kill-node", "Bash", {"command": KILL}),
    ("block-package-install", "Bash", {"command": INSTALL}),
    ("block-port-3100", "PowerShell", {"command": "PORT=3100 echo hi"}),
    ("block-maintenance-flag-shell", "Bash", {"command": "touch /nonexistent/data/maintenance.flag"}),
    ("block-maintenance-flag-file", "Write", {"file_path": LIVE + "/data/maintenance.flag", "content": "x"}),
    ("block-edit-in-live-folder", "Write", {"file_path": LIVE + "/zz-hook-probe.txt", "content": "x"}),
    ("block-framer-motion", "Edit", {"file_path": "C:/x/package.json", "old_string": "a", "new_string": '"framer-motion": "1"'}),
]


def run(tool, ti):
    d = {"hook_event_name": "PreToolUse", "tool_name": tool, "cwd": TOP, "tool_input": ti}
    # 外掛本身的 hook 管 Bash／Edit／Write；PowerShell 只有橋接會把它當 Bash 比對（外掛那邊也會跑，結果相同）
    cmd = ["python3", BRIDGE] if tool == "PowerShell" else ["python3", os.path.join(PLUGIN, "hooks", "pretooluse.py")]
    r = subprocess.run(cmd, input=json.dumps(d), capture_output=True, text=True, cwd=TOP,
                       env={**os.environ, "CLAUDE_PLUGIN_ROOT": PLUGIN})
    return json.loads(r.stdout or "{}").get("hookSpecificOutput", {})


def main():
    out, bad = [], 0
    for name, tool, ti in PROBES:
        h = run(tool, ti)
        ok = h.get("permissionDecision") == "deny" and f"[{name}]" in h.get("permissionDecisionReason", "")
        bad += 0 if ok else 1
        print(("OK  " if ok else "BAD ") + name, tool, flush=True)
        out.append(f"### {name}（{tool}）\n\n```text\n{h.get('permissionDecisionReason', '(沒有原因)')}\n```\n")
    if len(sys.argv) > 1:
        with open(sys.argv[1], "w", encoding="utf8", newline="\n") as f:
            f.write("\n".join(out))
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
