from urllib.request import urlopen
from xml.etree import ElementTree
from pathlib import Path
import json
import re

route = '/tools/nmc-practice-hours-calculator/'
canonical = 'https://www.revalidationaicopilot.co.uk' + route
html = urlopen('http://127.0.0.1:8397' + route).read().decode()
assert html.count('<h1>') == 1 and 'noindex' not in html
assert f'rel="canonical" href="{canonical}"' in html
assert 'Sitemap: https://www.revalidationaicopilot.co.uk/sitemap.xml' in Path('robots.txt').read_text()
locations = ElementTree.parse('sitemap.xml').findall('.//{*}loc')
assert [loc.text for loc in locations].count(canonical) == 1
for path in [Path('index.html'), Path('consultation/index.html'), Path('blog/index.html'),
             *[Path('blog/nmc-revalidation-' + slug + '.html') for slug in (
                 'practice-hours', 'requirements-2026', 'checklist-2026', 'midwives-complete-guide',
                 'nursing-associates-complete-guide', 'parental-leave-extension', 'return-to-practice')]]:
    assert f'href="{route}"' in path.read_text(), path
for block in re.findall('<script type="application/ld[+]json">(.*?)</script>',html,re.S):
    assert json.loads(block)['url'] == canonical
config = json.loads(Path('vercel.json').read_text())
assert {'source':'/site.xml', 'destination':'/sitemap.xml', 'permanent':True} in config['redirects']
rewrites = {r['source']:r['destination'] for r in config['rewrites']}
assert rewrites['/get'] == '/get.html'
for dest in re.findall('(?:src|href)="(/[^"]*)"',html):
    path, separator, query = dest.partition('?')
    dest = rewrites.get(path,path) + separator + query
    assert urlopen('http://127.0.0.1:8397'+dest).status == 200, dest
print('Static HTML, sitemap, inbound links and calculator destinations passed')

# Cross-check the public calculator and its referral pages as a single search journey.
site = 'https://www.revalidationaicopilot.co.uk'
urls = [loc.text for loc in locations]
assert len(set(urls)) == len(urls)
assert 'Disallow: /tools' not in Path('robots.txt').read_text()
titles, descriptions = set(), set()
for file in [Path(route[1:] + 'index.html'), Path('index.html'), Path('consultation/index.html'), *Path('blog').glob('*.html')]:
    source = file.read_text()
    if file != Path(route[1:] + 'index.html') and route not in source:
        continue
    expected = site + '/' + str(file).removesuffix('index.html')
    assert re.findall(r'<link rel="canonical" href="([^"]+)"', source) == [expected], file
    assert expected in urls, file
    assert len(re.findall(r'<h1\b', source)) == 1, file
    for pattern, seen in [(r'<title>(.*?)</title>', titles),
                          (r'<meta name="description" content="([^"]+)"', descriptions)]:
        values = re.findall(pattern, source)
        assert len(values) == 1 and values[0].strip() and values[0] not in seen, file
        seen.add(values[0])
    for data in re.findall(r'<script type="application/ld\+json">(.*?)</script>', source, re.S):
        json.loads(data)
assert f'property="og:url" content="{canonical}"' in html
assert all(f'id="{fragment}"' in html for fragment in re.findall('href="#([^"]+)"', html))
assert all(phrase in html for phrase in ['450', '900', '1,350', 'paragraph 52', 'support-worker roles'])
print('Unique metadata, structured data, internal anchors and static guidance passed')
