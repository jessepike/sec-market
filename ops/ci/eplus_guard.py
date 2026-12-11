#!/usr/bin/env python3
"""Refuse pushes that add the word "ePlus" outside the tracked-company data.

ePlus is a tracked public company, so it belongs in the company data, contracts
and tests. Anywhere else (docs, plans, decisions, code comments) a new mention
is almost always commentary about the owner's employer, which this public
repository must not carry. History was rewritten on 2026-12-11 to remove such
commentary; this guard keeps it from coming back.

Usage:
  eplus_guard.py BASE HEAD   check lines added between two commits
  ALLOW_EPLUS=1 git push ... deliberate override for a legitimate mention

Called from .githooks/pre-push. Exit 1 lists each offending file and line.
"""
import os
import re
import subprocess
import sys

ALLOWED_PREFIXES = (
    "contracts/",
    "web/src/data/",
    "web/tests/",
    "ops/newscheck/",
    ".githooks/pre-push",
    "ops/ci/eplus_guard.py",
    "ops/ci/test_eplus_guard.py",
)
PATTERN = re.compile(r"eplus", re.IGNORECASE)
EMPTY_TREE = "4b825dc642cb6eb9a060e54bf8d69288fbee4904"


def git(*args, cwd=None):
    return subprocess.run(["git", *args], cwd=cwd, check=True,
                          capture_output=True, text=True).stdout


def added_lines(base, head, cwd=None):
    """Yield (path, line) for every line added between base and head."""
    diff = git("diff", "--no-color", "--no-renames", "-U0", base, head, cwd=cwd)
    path = None
    for line in diff.splitlines():
        if line.startswith("+++ "):
            target = line[4:]
            path = None if target == "/dev/null" else target[2:]
        elif line.startswith("+") and path is not None:
            yield path, line[1:]


def violations(base, head, cwd=None):
    return [(p, l) for p, l in added_lines(base, head, cwd)
            if not p.startswith(ALLOWED_PREFIXES) and PATTERN.search(l)]


def resolve_base(base, head, cwd=None):
    if base and set(base) != {"0"}:
        return base
    for ref in ("origin/preview", "origin/main"):
        try:
            return git("merge-base", head, ref, cwd=cwd).strip()
        except subprocess.CalledProcessError:
            continue
    return EMPTY_TREE


def main(argv):
    if os.environ.get("ALLOW_EPLUS") == "1":
        return 0
    if len(argv) != 3:
        print(__doc__, file=sys.stderr)
        return 2
    head = argv[2]
    found = violations(resolve_base(argv[1], head), head)
    if not found:
        return 0
    print("\n  pre-push refused: new mention of ePlus outside the company data.\n", file=sys.stderr)
    for path, line in found[:20]:
        print(f"    {path}: {line.strip()[:120]}", file=sys.stderr)
    print("\n  This public repo tracks ePlus only as a company in contracts/, web/src/data/,\n"
          "  web/tests/ and ops/newscheck/. Remove the mention, or if it is a legitimate\n"
          "  company reference elsewhere, push with ALLOW_EPLUS=1.\n", file=sys.stderr)
    return 1


if __name__ == "__main__":
    sys.exit(main(sys.argv))
