"""Adds the search engine tags to the pages, makes sitemap.xml and robots.txt, and forwards old addresses.

After a change run: python3 build.py
After a change to cv/ run: python3 build.py --pdf (prints the CV to PDF, needs Google Chrome)
"""
import hashlib
import json
import re
import subprocess
import sys
import tempfile
from html import unescape
from pathlib import Path

SITE = "https://saribiyik.dev/"
ROOT = Path(__file__).parent
PAGES = ["", "projects/", "cv/", "bearing-pulse/", "wildfire/", "watt-bench/", "teraryum/"]
OTHER = ["selfward/", "selfward/privacy/", "selfward/terms/"]  # complete pages of their own, only listed in the sitemap
# The spellings people search for; the pages themselves use the English letters
PERSON = {
    "@type": "Person", "@id": SITE + "#me", "name": "Ali Emre Saribiyik", "givenName": "Ali Emre", "familyName": "Saribiyik",
    "alternateName": ["Ali Emre Sarıbıyık", "Emre Saribiyik", "Emre Sarıbıyık", "Ali Saribiyik", "Ali Sarıbıyık"],
    "url": SITE, "image": SITE + "images/ali-emre-saribiyik.jpg", "jobTitle": "Electrical and Electronics Engineering Student",
    "homeLocation": {"@type": "City", "name": "Izmir"},
    "affiliation": {"@type": "CollegeOrUniversity", "name": "Yasar University", "url": "https://www.yasar.edu.tr"},
    "sameAs": ["https://github.com/aemresrbyk", "https://www.linkedin.com/in/aliemresaribiyik",
               "https://www.youtube.com/@aemresrbyk", "https://www.upwork.com/freelancers/~010b970aef9dc2f29d",
               "https://www.fiverr.com/emresaribiyik", "https://apps.apple.com/us/developer/ali-emre-saribiyik/id6819167278"],
}


def linked_data(page, here, title, about):
    """Tells search engines whose site this is."""
    title, about = unescape(title), unescape(about)
    if page in ("", "cv/"):
        item = {"@type": "ProfilePage", "name": title, "description": about, "url": here, "inLanguage": "en", "mainEntity": {"@id": PERSON["@id"]}}
    else:
        item = {"@type": "CreativeWork", "name": title, "description": about, "url": here, "inLanguage": "en", "author": {"@id": PERSON["@id"]}}
    site = {"@type": "WebSite", "@id": SITE + "#site", "name": "Ali Emre Saribiyik", "url": SITE, "publisher": {"@id": PERSON["@id"]}}
    data = {"@context": "https://schema.org", "@graph": [item, PERSON, site]}
    return f'<script type="application/ld+json">{json.dumps(data, ensure_ascii=False)}</script>'


def version(text, page):
    """Marks every style, script and image with its content, so browsers never mix an old file with a new page."""
    def fix(m):
        file = ROOT / page / m[2]
        return f'{m[1]}"{m[2]}?v={hashlib.md5(file.read_bytes()).hexdigest()[:8]}"' if file.is_file() else m[0]
    return re.sub(r'(<(?:script|link|img)\b[^>]*?\b(?:src|href)=)"([^":?]+\.(?:css|js|png|jpg|svg))(?:\?v=\w+)?"', fix, text)


def finish(text, page):
    """Tags for search engines and link previews."""
    title = re.search(r"<title[^>]*>(.*?)</title>", text)[1]
    about = re.search(r'<meta name="description" content="([^"]*)"', text)[1]
    here = SITE + page
    tags = [
        f'<link rel="canonical" href="{here}">',
        '<meta property="og:type" content="website">',
        '<meta property="og:site_name" content="Ali Emre Saribiyik">',
        '<meta name="author" content="Ali Emre Saribiyik">',
        f'<meta property="og:title" content="{title.replace(chr(34), "&quot;")}">',
        f'<meta property="og:description" content="{about}">',
        f'<meta property="og:url" content="{here}">',
        '<meta property="og:locale" content="en_GB">',
        f'<meta property="og:image" content="{SITE}shared/preview.png">',
        '<meta name="twitter:card" content="summary_large_image">',
        linked_data(page, here, title, about),
    ]
    text = re.sub(r"<!-- made by build.py -->.*?<!-- end -->\n", "", text, flags=re.S)
    block = "<!-- made by build.py -->\n" + "\n".join(tags) + "\n<!-- end -->\n"
    return text.replace("</head>", block + "</head>", 1)


for page in PAGES:
    source = ROOT / page / "index.html"
    source.write_text(finish(version(source.read_text(), page), page))

# Old addresses: the Turkish site, and the page of the facial expression project
forward = {"tr/" + page: SITE + page for page in PAGES if page != "projects/"}
forward |= dict.fromkeys(["emotion", "tr/emotion"], "https://github.com/aemresrbyk/image-process-cnn")
forward["cv/Ali-Emre-Saribiyik-CV.pdf"] = SITE + "cv/Ali_Emre_Saribiyik_CV.pdf"  # the old file name, now a folder that forwards
for old, url in forward.items():
    target = ROOT / old / "index.html"
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(f'<!DOCTYPE html>\n<html lang="en"><meta charset="utf-8"><title>Ali Emre Saribiyik</title><link rel="canonical" href="{url}">'
                      f'<meta http-equiv="refresh" content="0; url={url}"><a href="{url}">{url}</a></html>\n')

urls = "".join(f"<url><loc>{SITE}{page}</loc></url>\n" for page in PAGES + OTHER)
(ROOT / "sitemap.xml").write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' f'\n{urls}</urlset>\n')
(ROOT / "robots.txt").write_text(f"User-agent: *\nAllow: /\n\nSitemap: {SITE}sitemap.xml\n")

if "--pdf" in sys.argv:
    chrome = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
    name = "Ali_Emre_Saribiyik_CV"
    source = ROOT / "cv" / "index.html"
    print_copy = ROOT / "cv" / "print.html"  # same page, titled like the file: PDF viewers show this title
    print_copy.write_text(re.sub(r"<title>.*?</title>", f"<title>{name}</title>", source.read_text(), count=1))
    try:
        with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as profile:
            subprocess.run([chrome, "--headless=new", f"--user-data-dir={profile}", "--no-pdf-header-footer", "--virtual-time-budget=8000",
                            f"--print-to-pdf={ROOT / 'cv' / (name + '.pdf')}", print_copy.as_uri()],
                           check=True, timeout=60, stderr=subprocess.DEVNULL)
    finally:
        print_copy.unlink()
