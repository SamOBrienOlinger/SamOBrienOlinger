#!/usr/bin/env python3
"""Check profile links, local assets, disclosure structure and SVG components.

Run from any directory. This is a source-level check, not a substitute for
checking GitHub's rendered README or the native GitHub Mobile app.
"""
import argparse
from html.parser import HTMLParser
from pathlib import Path
import re
from urllib.parse import urlsplit
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
PROJECTS = [
    'saggart-citywest-together.socialfabricsoftware.com', 'spoodlespace.socialfabricsoftware.com', 'beaver-v-otter',
    'journeystoireland.socialfabricsoftware.com', 'stopped-both-sides.socialfabricsoftware.com',
    'Beetlejuice-Beetlejuice-Beetlejuice', 'know-yellowknife.socialfabricsoftware.com',
    'allyindex.socialfabricsoftware.com', 'the-white-whale-vs-old-thunder',
]


class Profile(HTMLParser):
    def __init__(self):
        super().__init__()
        self.depth = 0
        self.links = []
        self.assets = []
        self.anchors = []
        self.errors = []
        self.disclosures = 0

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag in ('script', 'style', 'iframe', 'button', 'table'):
            self.errors.append(f'Unsupported or non-responsive layout element: {tag}')
        if any(key == 'style' or key.startswith('on') for key in a):
            self.errors.append(f'Unsafe or unsupported attributes: {tag}')
        if tag == 'details':
            self.depth += 1
            self.disclosures += 1
        if tag == 'a':
            if 'name' in a:
                self.anchors.append(a['name'])
            if 'href' in a:
                self.links.append((a['href'], self.depth))
        if tag == 'img':
            if 'alt' not in a:
                self.errors.append('Image missing alt attribute')
            if a.get('height') in ('44', '48') and not a.get('alt'):
                self.errors.append('Button missing accessible label')
            self.assets.append(a.get('src', ''))
        if tag == 'source':
            self.assets.append(a.get('srcset', ''))

    def handle_endtag(self, tag):
        if tag == 'details':
            self.depth -= 1


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--asset-manifest', type=Path,
                        help='Verified repository paths for a partial local checkout')
    args = parser.parse_args()
    manifest = set(args.asset_manifest.read_text().splitlines()) if args.asset_manifest else set()
    text = (ROOT / 'README.md').read_text(encoding='utf-8')
    profile = Profile()
    profile.feed(text)
    assert not profile.errors, profile.errors
    assert profile.depth == 0 and profile.disclosures == 13, 'Expected three sections, seven projects, two background panels and archive'
    assert len(profile.anchors) == len(set(profile.anchors)), 'Duplicate custom anchors'
    anchors = set(profile.anchors)
    links = profile.links + [(url, 0) for url in re.findall(r'(?<!!)\[[^\]\n]+\]\(([^)]+)\)', text)]
    for url, depth in links:
        if url.startswith('#'):
            assert url[1:] in anchors, f'Broken section link: {url}'
        else:
            assert urlsplit(url).scheme in ('', 'https', 'mailto'), f'Unexpected URL scheme: {url}'
    for src in profile.assets:
        assert src and not urlsplit(src).scheme, f'Asset is not repository-local: {src}'
        assert (ROOT / src).is_file() or src in manifest, f'Missing asset: {src}'
    panels = text.split('name="projects-panel"', 1)[1].split('name="background-panel"', 1)[0]
    assert re.findall(r'<summary><strong>(.*?)</strong></summary>', panels) == [
        'Stopped: Both Sides', 'Saggart & Citywest Together', 'SpoodleSpace',
        'Journeys to Ireland', 'AllyIndex', 'Beaver v Otter', 'Know Yellowknife',
    ], 'Match the seven homepage project panels in order'
    for index in range(3):
        for size in ('small', 'wide'):
            assert f'assets/profile/home/{size}-{index}.jpg' in profile.assets
    for slug in PROJECTS:
        def matches_project(url, depth):
            if depth != (0 if slug in ('stopped-both-sides.socialfabricsoftware.com',
                                       'journeystoireland.socialfabricsoftware.com',
                                       'saggart-citywest-together.socialfabricsoftware.com') else
                         1 if slug in ('Beetlejuice-Beetlejuice-Beetlejuice', 'the-white-whale-vs-old-thunder') else 2):
                return False
            if slug.endswith('.socialfabricsoftware.com'):
                target = urlsplit(url)
                return (target.scheme == 'https' and target.hostname == slug
                        and target.path in ('', '/'))
            return slug in url and 'github.io/' in url
        assert any(matches_project(url, depth) for url, depth in profile.links), \
            f'Website link missing or in wrong section: {slug}'
    for name in ('work', 'approach', 'working-together', 'contact', 'selected-projects', 'collaborate'):
        assert f'assets/profile/home/{name}.svg' in profile.assets, name
        assert (f'#{name}', 0) in profile.links, name
    for width in (390, 1150):
        assert f'assets/profile/home/intro-{width}.jpg' in profile.assets
    assert 'I create accessible digital resources' in text and 'Creativity with Purpose' in text
    assert '[Live portfolio](https://www.socialfabricsoftware.com/' in text
    components = sorted((ROOT / 'assets/profile/home').glob('*.svg'))
    assert len(components) == 12
    for path in components:
        root = ET.parse(path).getroot()
        assert root.get('viewBox') and root.find('{http://www.w3.org/2000/svg}title') is not None, path
        assert not any('href' in key for node in root.iter() for key in node.attrib), path
    preview = text.split('<strong>SpoodleSpace</strong>', 1)[1].split('</details>', 1)[0].lower()
    assert all(term in preview for term in ('preview', 'sample', 'account', 'backend')), \
        'SpoodleSpace preview must explain its sample content and account/backend limits'
    assert re.search(r'accounts?[^.]+(?:unavailable|require)', preview), \
        'Account availability in the public preview must be explicit'
    print('PASS: three visible projects, seven project panels, archive, navigation and assets.')


if __name__ == '__main__':
    main()
