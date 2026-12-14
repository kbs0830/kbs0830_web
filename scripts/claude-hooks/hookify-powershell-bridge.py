#!/usr/bin/env python3
"""Apply hookify `event: bash` rules to Claude Code's PowerShell tool.

hookify (claude-plugins-official) only inspects the `Bash` tool. On Windows,
Claude Code also has a `PowerShell` tool, so commands run there would skip
every rule. This bridge relabels the call as Bash and reuses hookify's own
rule loader and engine, so the same .claude/hookify.*.local.md rules apply.

Registered in ~/.claude/settings.json as a PreToolUse hook (matcher: Bash|PowerShell).
On deny it also sets permissionDecisionReason (2026-12-13) so the model sees why.
Rules are pre-filtered by hookify_scope.py (same dir): commits in worktrees / other repos
and install words inside quotes are not blocked (2026-12-14). Source of truth: the kbs0830_web
repo, scripts/claude-hooks/; install with `python3 scripts/claude-hooks/install.py`.
Never blocks because of its own errors: any failure exits 0 with no decision.
"""
import glob
import json
import os
import sys


def find_hookify_root():
    base = os.path.join(os.path.expanduser("~"), ".claude", "plugins", "cache",
                        "claude-plugins-official", "hookify")
    versions = sorted(glob.glob(os.path.join(base, "*")),
                      key=lambda p: [int(x) if x.isdigit() else x
                                     for x in os.path.basename(p).split(".")])
    return versions[-1] if versions else None


def main():
    try:
        data = json.loads(sys.stdin.buffer.read().decode("utf-8"))
    except Exception:
        return
    tool = data.get("tool_name")
    if tool not in ("PowerShell", "Bash"):
        return
    root = find_hookify_root()
    if not root:
        return
    sys.path.insert(0, root)
    try:
        from core.config_loader import load_rules
        from core.rule_engine import RuleEngine
    except Exception:
        return
    cwd = data.get("cwd")
    if cwd and os.path.isdir(cwd):
        os.chdir(cwd)  # hookify loads rules from ./.claude relative to cwd
    data["tool_name"] = "Bash"
    rules = load_rules(event="bash")
    try:
        sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
        import hookify_scope
        rules = hookify_scope.filter_rules(rules, data)
    except Exception:
        pass  # filter is best-effort; on any error keep every rule (= block)
    result = RuleEngine().evaluate_rules(rules, data)
    hso = (result or {}).get("hookSpecificOutput") or {}
    is_deny = hso.get("permissionDecision") == "deny"
    if tool == "Bash" and not is_deny:
        # hookify's own hook already handles Bash (warnings included); here we
        # only re-emit denies so the model gets the reason. Never allow anything.
        return
    if is_deny and result.get("systemMessage"):
        # hookify 0.1.1 sets only systemMessage (shown to the user); copy it into
        # permissionDecisionReason so Claude sees the rule's suggested alternative.
        hso.setdefault("permissionDecisionReason", result["systemMessage"])
    if result:
        sys.stdout.write(json.dumps(result))


if __name__ == "__main__":
    try:
        main()
    finally:
        sys.exit(0)
