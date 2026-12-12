from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit
import sys

ROOT = Path(__file__).resolve().parents[2]
HTML_FILES = sorted(ROOT.glob("*.html"))
ERRORS = []

class PageChecker(HTMLParser):
    def __init__(self, page):
        super().__init__(convert_charrefs=True)
        self.page = page
        self.ids = set()

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        element_id = attrs.get("id")
        if element_id:
            if element_id in self.ids:
                ERRORS.append(f"{self.page.name}: duplicate id '{element_id}'")
            self.ids.add(element_id)

        for attribute in ("href", "src"):
            value = attrs.get(attribute)
            if not value:
                continue
            parsed = urlsplit(value.strip())
            if parsed.scheme or parsed.netloc or value.startswith("#"):
                continue
            target = unquote(parsed.path)
            if not target:
                continue
            candidate = (self.page.parent / target).resolve()
            try:
                candidate.relative_to(ROOT.resolve())
            except ValueError:
                ERRORS.append(f"{self.page.name}: path escapes project root: {value}")
                continue
            if not candidate.exists():
                ERRORS.append(f"{self.page.name}: missing {attribute} target '{value}'")

if not HTML_FILES:
    print("No root HTML pages found.")
    sys.exit(1)

for page in HTML_FILES:
    checker = PageChecker(page)
    try:
        checker.feed(page.read_text(encoding="utf-8"))
        checker.close()
    except Exception as exc:
        ERRORS.append(f"{page.name}: HTML parsing failed: {exc}")

if ERRORS:
    print("Website checks failed:")
    for error in ERRORS:
        print(f"- {error}")
    sys.exit(1)

print(f"Passed: {len(HTML_FILES)} HTML pages have no missing local href/src targets or duplicate IDs.")
