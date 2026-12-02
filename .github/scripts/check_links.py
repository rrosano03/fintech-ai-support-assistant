#!/usr/bin/env python3
"""Offline Markdown link and anchor check for this repository (standard library only).

Usage, from the repository root:
    python3 .github/scripts/check_links.py --self <repository-name>

What it checks:
- Relative links and images in every *.md file: the target must exist, and a #anchor
  must match a heading in the target Markdown file (GitHub-style slugs).
- Links to this repository on GitHub (https://github.com/<owner>/<self>/blob|tree/main/...)
  are resolved to the local checkout and checked the same way.

What it does not check (no network access):
- External URLs, and links to other repositories. These are counted and listed only.

Known, intentional placeholders (for example in templates) must be listed one per line in
.github/link-check-allowlist.txt as "<file path><TAB><link target>". An allowlist entry
that no longer matches a broken link is reported as stale and fails the check, so the
list cannot silently hide unrelated breakage.
"""
import argparse
import pathlib
import re
import sys
import urllib.parse

OWNER = "rrosano03"


def slug(heading):
    h = re.sub(r"[`*_]|<[^>]+>", "", heading.strip().lower())
    h = re.sub(r"\[([^\]]*)\]\([^)]*\)", r"\1", h)
    return re.sub(r"[^\w\- ]", "", h, flags=re.U).replace(" ", "-")


def strip_code(text):
    text = re.sub(r"```.*?```", "", text, flags=re.S)
    return re.sub(r"`[^`\n]*`", "", text)


_anchor_cache = {}


def anchors(path):
    if path not in _anchor_cache:
        text = re.sub(r"```.*?```", "", path.read_text(encoding="utf-8", errors="replace"), flags=re.S)
        seen, out = {}, set()
        for h in re.findall(r"^#{1,6}\s+(.+?)\s*#*\s*$", text, re.M):
            s = slug(h)
            k = seen.get(s, 0)
            out.add(s if k == 0 else f"{s}-{k}")
            seen[s] = k + 1
        _anchor_cache[path] = out
    return _anchor_cache[path]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--self", required=True, dest="self_name", help="this repository's name")
    ap.add_argument("--root", default=".")
    args = ap.parse_args()
    root = pathlib.Path(args.root).resolve()

    allow_file = root / ".github" / "link-check-allowlist.txt"
    allow = set()
    if allow_file.exists():
        for line in allow_file.read_text(encoding="utf-8").splitlines():
            if line.strip() and not line.startswith("#"):
                f, _, t = line.partition("\t")
                allow.add((f.strip(), t.strip()))

    own = re.compile(
        rf"https://github\.com/{OWNER}/{re.escape(args.self_name)}"
        r"(?:/(?:blob|tree)/main/([^#]*))?(?:#(.*))?$"
    )
    checked, skipped_cross, external = 0, set(), set()
    problems, allowed_hits = [], set()

    for md in sorted(root.rglob("*.md")):
        if {".git", "node_modules"} & set(md.relative_to(root).parts):
            continue
        rel_md = md.relative_to(root).as_posix()
        text = strip_code(md.read_text(encoding="utf-8", errors="replace"))
        for target in re.findall(r"\]\(([^)\s]+)(?:\s+\"[^\"]*\")?\)", text):
            if target.startswith("mailto:"):
                continue
            m = own.match(target)
            if m:
                path, anchor = m.groups()
                dest = root / urllib.parse.unquote(path or "")
            elif target.startswith(f"https://github.com/{OWNER}/"):
                skipped_cross.add(target)
                continue
            elif re.match(r"^[a-z][a-z0-9+.-]*:", target, re.I):
                external.add(target)
                continue
            else:
                path, _, anchor = target.partition("#")
                dest = (md.parent / urllib.parse.unquote(path)) if path else md
            checked += 1
            dest = pathlib.Path(str(dest).rstrip("/"))
            issue = None
            if not dest.exists():
                issue = "missing target"
            elif anchor:
                doc = dest / "README.md" if dest.is_dir() else dest
                if doc.suffix == ".md" and anchor not in anchors(doc):
                    issue = "unknown anchor"
            if issue:
                key = (rel_md, target)
                if key in allow:
                    allowed_hits.add(key)
                else:
                    problems.append(f"{rel_md}: {target} ({issue})")

    stale = sorted(allow - allowed_hits)
    print(f"{checked} local links checked; {len(allowed_hits)} allowlisted placeholders; "
          f"{len(skipped_cross)} cross-repository and {len(external)} external links not checked (offline).")
    for p in problems:
        print(f"BROKEN  {p}")
    for f, t in stale:
        print(f"STALE ALLOWLIST ENTRY  {f}\t{t}")
    if problems or stale:
        sys.exit(1)
    print("OK")


if __name__ == "__main__":
    main()
