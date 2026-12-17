"""Checks to run before every push: local links (exact upper/lower case), noindex, draft labels."""
import os, pathlib, re, sys, urllib.parse

ROOT = pathlib.Path(__file__).resolve().parents[1]
problems, refs = [], 0


def exists_exact(path):
    """True if the file exists with exactly this spelling (the web server is case-sensitive)."""
    cur = ROOT
    for part in path.relative_to(ROOT).parts:
        if not cur.is_dir() or part not in os.listdir(cur):
            return False
        cur = cur / part
    return True


for page in sorted(ROOT.rglob("*")):
    if page.suffix not in (".html", ".css") or ".git" in page.parts:
        continue
    rel = page.relative_to(ROOT).as_posix()
    text = page.read_text(encoding="utf-8")
    body = re.sub(r"<script\b.*?</script>", "", text, flags=re.S)
    for ref in re.findall(r'\b(?:src|href)="([^"]*)"', body) + re.findall(r'url\(\s*["\']?([^"\')]+)', body):
        if not ref or "${" in ref or ref.startswith(("#", "data:", "http:", "https:", "tel:", "mailto:", "sms:", "%")):
            continue
        if ref.startswith("/"):
            problems.append(f"{rel}: link must be relative: {ref}")
            continue
        path = urllib.parse.unquote(ref.split("#")[0].split("?")[0])
        if not path:
            continue
        refs += 1
        target = pathlib.Path(os.path.normpath(page.parent / path))
        if ROOT != target and (ROOT not in target.parents or not exists_exact(target)):
            problems.append(f"{rel}: missing or wrong case: {ref}")
    if page.suffix == ".html":
        if not re.search(r'<meta name="robots" content="noindex', text):
            problems.append(f"{rel}: no noindex tag")
        if rel.startswith("sites/"):
            if "DEMO DRAFT · unofficial concept" not in text:
                problems.append(f"{rel}: DEMO DRAFT banner missing")
            if "Not commissioned by or affiliated with" not in text:
                problems.append(f"{rel}: 'not affiliated' line missing")

print(f"{refs} local links checked")
if problems:
    print("\n".join(problems))
    sys.exit(1)
print("OK")
