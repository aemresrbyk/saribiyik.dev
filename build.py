"""Makes the Turkish pages (tr/), the search engine tags, sitemap.xml and robots.txt from the English pages.

Edit the pages outside tr/, then run: python3 build.py
After a change to cv/ run: python3 build.py --pdf (prints both CVs to PDF, needs Google Chrome)
"""
import hashlib
import json
import re
import subprocess
import sys
import tempfile
from html import unescape
from html.parser import HTMLParser
from pathlib import Path

SITE = "https://saribiyik.dev/"
ROOT = Path(__file__).parent
PAGES = ["", "cv/", "bearing-pulse/", "wildfire/", "watt-bench/", "emotion/", "teraryum/"]
# The spellings people search for; the pages themselves use the English letters
PERSON = {
    "@type": "Person", "@id": SITE + "#me", "name": "Ali Emre Saribiyik", "givenName": "Ali Emre", "familyName": "Saribiyik",
    "alternateName": ["Ali Emre Sarıbıyık", "Emre Saribiyik", "Emre Sarıbıyık", "Ali Saribiyik", "Ali Sarıbıyık"],
    "url": SITE, "jobTitle": "Electrical and Electronics Engineering Student",
    "homeLocation": {"@type": "City", "name": "İzmir"},
    "affiliation": {"@type": "CollegeOrUniversity", "name": "Yaşar University", "url": "https://www.yasar.edu.tr"},
    "sameAs": ["https://github.com/aemresrbyk", "https://www.linkedin.com/in/aliemresaribiyik",
               "https://www.youtube.com/@aemresrbyk", "https://apps.apple.com/us/developer/ali-emre-saribiyik/id6819167278"],
}


def linked_data(page, lang, here, title, about):
    """Tells search engines whose site this is, and who made each project."""
    title, about = unescape(title), unescape(about)
    if page not in ("", "cv/"):
        item = {"@type": "CreativeWork", "name": title, "description": about, "url": here, "inLanguage": lang, "author": {"@id": PERSON["@id"]}}
    else:
        item = {"@type": "ProfilePage", "name": title, "description": about, "url": here, "inLanguage": lang, "mainEntity": {"@id": PERSON["@id"]}}
    site = {"@type": "WebSite", "@id": SITE + "#site", "name": "Ali Emre Saribiyik", "url": SITE, "publisher": {"@id": PERSON["@id"]}}
    data = {"@context": "https://schema.org", "@graph": [item, PERSON, site]}
    return f'<script type="application/ld+json">{json.dumps(data, ensure_ascii=False)}</script>'


# Turkish visitors get the Turkish page, unless they chose English before
REDIRECT = ('<script>try { const l = localStorage.getItem("lang"); if (l === "tr" || !l && navigator.language.startsWith("tr")) '
            'location.replace("/tr" + location.pathname + location.hash); } catch {}</script>')


class Finder(HTMLParser):
    """Finds the inner range of every element with data-tr."""

    def __init__(self, text):
        super().__init__()
        self.lines = [0] + [m.end() for m in re.finditer("\n", text)]
        self.open, self.found = [], []
        self.feed(text)

    def at(self):
        line, col = self.getpos()
        return self.lines[line - 1] + col

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        self.open.append((tag, attrs.get("data-tr"), self.at() + len(self.get_starttag_text())))

    def handle_endtag(self, tag):
        while self.open:  # elements without an end tag (meta, br) are dropped on the way
            name, turkish, start = self.open.pop()
            if name == tag:
                if turkish is not None:
                    self.found.append((start, self.at(), turkish))
                return


def translate(text):
    for start, end, turkish in sorted(Finder(text).found, reverse=True):
        text = text[:start] + turkish + text[end:]
    text = re.sub(r'content="[^"]*" data-content-tr="([^"]*)"', r'content="\1"', text)
    text = re.sub(r'aria-label="[^"]*"([^>]*?) data-aria-tr="([^"]*)"', r'aria-label="\2"\1', text)
    text = re.sub(r'alt="[^"]*" data-alt-tr="([^"]*)"', r'alt="\1"', text)
    text = re.sub(r' data-tr="[^"]*"', "", text)
    return text.replace('<html lang="en">', '<html lang="tr">', 1)


def version(text, page):
    """Marks every style, script and image with its content, so browsers never mix an old file with a new page."""
    def fix(m):
        file = ROOT / page / m[2]
        return f'{m[1]}"{m[2]}?v={hashlib.md5(file.read_bytes()).hexdigest()[:8]}"' if file.is_file() else m[0]
    return re.sub(r'(<(?:script|link|img)\b[^>]*?\b(?:src|href)=)"([^":?]+\.(?:css|js|png|jpg|svg))(?:\?v=\w+)?"', fix, text)


def finish(text, page, lang):
    """Language switch and tags for search engines and link previews."""
    up = "../" * page.count("/")
    english, turkish = (("./", f"{up}tr/{page}") if lang == "en" else (f"{up}../{page}", "./"))
    current = lambda code: ' aria-current="true"' if code == lang else ""
    switch = (f'<div class="lang"><a href="{turkish}" lang="tr" hreflang="tr" aria-label="Türkçe"{current("tr")}>TR</a>'
              f'<a href="{english}" lang="en" hreflang="en" aria-label="English"{current("en")}>EN</a></div>')
    text = re.sub(r'<div class="lang">.*?</div>', lambda _: switch, text, count=1)
    title = re.search(r"<title[^>]*>(.*?)</title>", text)[1]
    about = re.search(r'<meta name="description" content="([^"]*)"', text)[1]
    here = SITE + ("tr/" if lang == "tr" else "") + page
    tags = [
        f'<link rel="canonical" href="{here}">',
        f'<link rel="alternate" hreflang="en" href="{SITE}{page}">',
        f'<link rel="alternate" hreflang="tr" href="{SITE}tr/{page}">',
        f'<link rel="alternate" hreflang="x-default" href="{SITE}{page}">',
        '<meta property="og:type" content="website">',
        '<meta property="og:site_name" content="Ali Emre Saribiyik">',
        '<meta name="author" content="Ali Emre Saribiyik">',
        f'<meta property="og:title" content="{title.replace(chr(34), "&quot;")}">',
        f'<meta property="og:description" content="{about}">',
        f'<meta property="og:url" content="{here}">',
        f'<meta property="og:locale" content="{"tr_TR" if lang == "tr" else "en_GB"}">',
        f'<meta property="og:image" content="{SITE}shared/preview.png">',
        '<meta name="twitter:card" content="summary_large_image">',
    ]
    tags.append(linked_data(page, lang, here, title, about))
    if lang == "en":
        tags.append(REDIRECT)
    text = re.sub(r"<!-- made by build.py -->.*?<!-- end -->\n", "", text, flags=re.S)
    block = "<!-- made by build.py -->\n" + "\n".join(tags) + "\n<!-- end -->\n"
    return text.replace("</head>", block + "</head>", 1)


def move(text, page):
    """The Turkish page is one folder deeper, but uses the same scripts and styles."""
    def fix(m):
        path = m[2]
        if re.match(r"(https?:|data:|/|#)", path):
            return m[0]
        if path.startswith("../"):
            return f'{m[1]}"../{path}"'
        return f'{m[1]}"../{"../" + page if page else ""}{path}"'
    return re.sub(r'(<(?:script|link|img)\b[^>]*?\b(?:src|href)=)"([^"]*)"', fix, text)


for page in PAGES:
    source = ROOT / page / "index.html"
    text = version(source.read_text(), page)
    source.write_text(finish(text, page, "en"))
    target = ROOT / "tr" / page / "index.html"
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(finish(move(translate(text), page), page, "tr"))

urls = "".join(
    f"<url><loc>{SITE}{pre}{page}</loc>"
    + "".join(f'<xhtml:link rel="alternate" hreflang="{code}" href="{SITE}{p}{page}"/>' for code, p in (("en", ""), ("tr", "tr/")))
    + "</url>\n" for page in PAGES for pre in ("", "tr/"))
(ROOT / "sitemap.xml").write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" '
                                  f'xmlns:xhtml="http://www.w3.org/1999/xhtml">\n{urls}</urlset>\n')
(ROOT / "robots.txt").write_text(f"User-agent: *\nAllow: /\n\nSitemap: {SITE}sitemap.xml\n")

if "--pdf" in sys.argv:
    chrome = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
    for folder in (ROOT / "cv", ROOT / "tr" / "cv"):
        with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as profile:
            # English as browser language, so the English page does not go to the Turkish one
            subprocess.run([chrome, "--headless=new", f"--user-data-dir={profile}", "--lang=en-US", "--accept-lang=en-US",
                            "--no-pdf-header-footer", "--virtual-time-budget=8000",
                            f"--print-to-pdf={folder / 'Ali-Emre-Saribiyik-CV.pdf'}", (folder / "index.html").as_uri()],
                           check=True, timeout=60, stderr=subprocess.DEVNULL)
