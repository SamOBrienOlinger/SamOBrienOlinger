"""Guard the portfolio's configured GitHub Pages hostname."""
from pathlib import Path
from html.parser import HTMLParser

ROOT = Path(__file__).resolve().parents[1]
HOST = "https://www.socialfabricsoftware.com/"
assert (ROOT / "CNAME").read_text().strip() == "www.socialfabricsoftware.com"

class Metadata(HTMLParser):
    def __init__(self):
        super().__init__()
        self.canonicals = []
        self.social_urls = []
    def handle_starttag(self, tag, attrs):
        values = dict(attrs)
        if tag == "link" and values.get("rel") == "canonical":
            self.canonicals.append(values.get("href", ""))
        if tag == "meta" and values.get("property") in ("og:url", "og:image"):
            self.social_urls.append(values.get("content", ""))

for filename in ("index.html", "creative-preview.html", "case-studies/journeys-to-ireland.html", "case-studies/saggart-citywest.html", "case-studies/spoodlespace.html", "case-studies/stopped-both-sides.html"):
    parser = Metadata()
    parser.feed((ROOT / filename).read_text(encoding="utf-8"))
    expected = HOST if filename in ("index.html", "creative-preview.html") else HOST + filename
    assert parser.canonicals == [expected], (filename, parser.canonicals)
    assert parser.social_urls and all(url.startswith(HOST) for url in parser.social_urls), (filename, parser.social_urls)
print("PASS: CNAME, canonical URLs and Open Graph URLs agree")
