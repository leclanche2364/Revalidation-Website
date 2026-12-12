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
