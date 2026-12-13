from pathlib import Path
import csv, json, re, shutil, xml.etree.ElementTree as ET
from datetime import date
from html import escape
def publish(host, repo, title, intro, contents):
    app=Path('apps',host)
    dest=app/'public'
    dest.mkdir(parents=True,exist_ok=True)
    for name in ['fraunces.woff2','fraunces-LICENSE.txt','inter.woff2','inter-LICENSE.txt']:
        shutil.copyfile(Path('public/fonts',name),dest/name)
    html=f'''<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title} — Mehdi Talebi</title>
<style>
@font-face{{font-family:Fraunces;src:url(/fraunces.woff2);font-weight:800;font-display:swap}}
@font-face{{font-family:Inter;src:url(/inter.woff2);font-weight:100 900;font-display:swap}}
*{{box-sizing:border-box}}body{{background:#fff8ee;color:#302340;font:1rem/1.6 Inter,sans-serif;margin:0}}
nav,main,header>div{{margin:auto;max-width:56rem;padding:1.25rem 5%}}nav{{display:flex;justify-content:space-between}}
a{{color:inherit;text-underline-offset:.25em;font-weight:650}}header{{background:#ffe3bd}}header>div{{padding-block:2.4rem}}
h1,h2{{font:800 clamp(2.2rem,6vw,4rem)/1.08 Fraunces,serif;margin:.3em 0;letter-spacing:-.04em}}
h2{{font-size:clamp(1.5rem,4vw,2rem);margin-top:1em}}p{{max-width:65ch;margin:.8rem 0}}
small{{font-weight:650}}table{{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums;margin:1.25rem 0 2.5rem}}
th,td{{padding:.72rem .15rem;text-align:right;border-bottom:1px solid #d3c8c8}}
th:first-child,td:first-child{{text-align:left}}thead th{{border-bottom:2px solid}}td b{{color:#146345}}
i{{display:block;width:var(--bar);height:5px;border-radius:4px;background:#a33f29;margin-top:.35rem}}
@media(max-width:580px){{table{{font-size:.8rem}}td:first-child{{width:38%;overflow-wrap:anywhere}}}}
</style>
<nav><a href="https://mehditalebi.dev/projects/">← Projects</a><a href="https://github.com/mehditalebidev/{repo}">Source ↗</a></nav>
<header><div><small>C# &nbsp; / &nbsp; .NET 10 &nbsp; / &nbsp; {date.today():%d %b %Y}</small>
<h1>{title}</h1><p>{intro}</p></div></header>
<main>{contents}</main></html>'''
    (dest/'index.html').write_text(html)
    config={'name':'portfolio-'+host,'compatibility_date':'2026-12-15','workers_dev':False,'preview_urls':False,'assets':{'directory':'./public'},'routes':[{'pattern':host+'.mehditalebi.dev','custom_domain':True}]}
    (app/'wrangler.json').write_text(json.dumps(config,indent=2))
def benchmark(folder,label):
    path,=Path('measurements',folder).glob('BenchmarkDotNet.Artifacts/results/*.csv')
    rows=list(csv.DictReader(path.open()))
    assert len(rows)==(6 if folder=='RunTimeMapping' else 4)
    for r in rows:
        assert re.fullmatch(r'[A-Za-z_]+',r['Method'])
        assert re.fullmatch(r'[0-9.]+ ns',r['Mean']) and re.fullmatch(r'[0-9.]+ B',r['Allocated'])
    rows.sort(key=lambda r:float(r['Mean'].split()[0]))
    maximum=float(rows[-1]['Mean'].split()[0])
    table=f'<h2>{label}</h2><table><thead><tr><th>Method</th><th>Mean time</th><th>Allocated</th></tr></thead><tbody>'
    for r in rows:
        name=r['Method'].replace('_bm','').replace('_Generated',' generated').replace('InLineMapping','Inline').replace('InLine','Inline')
        width=float(r['Mean'].split()[0])*100/maximum
        table+=f'<tr><td>{name}<i aria-hidden="true" style="--bar:{width:.1f}%"></i></td><td>{r["Mean"]}</td><td>{r["Allocated"]}</td></tr>'
    return table+'</tbody></table>'
notes='<h2>How to read the results</h2><p>Shorter bars mean less time per mapping. Each chart has its own scale. Allocated memory is measured in bytes per operation.</p><p>BenchmarkDotNet 0.13.7 ran in process in Release mode with three warmups and six measured iterations targeting 150 ms each. These short runs used .NET 10 in place of the original .NET 6 target. Results vary by runtime and hardware.</p>'
publish('mappers','DotnetMappersBenchmark','Mapper benchmarks','Four ways to copy data between C# objects, measured across four tasks.', ''.join(benchmark(d,l) for d,l in [('SimpleObjectMapping','Simple objects'),('NestedTypeMapping','Nested objects'),('CustomerPropertyMapping','Custom properties'),('TypeMapping','Type conversion')])+notes)
publish('generators','DotnetMappersSourceGeneratorsBenchmark','Source generator benchmarks','Compare generated mapping code with runtime mappers and a hand-coded baseline.',benchmark('RunTimeMapping','Mapping a user and address')+notes)
trx=ET.parse('sources/CalculatorTestExamples/CalculatorTestPractice/TestResults/results.trx')
tests=trx.findall('.//{*}UnitTestResult')
assert len(tests)==11 and all(t.attrib['outcome']=='Passed' for t in tests)
body=''
for group,heading in [('Facts','Facts'),('InLine','Inline data'),('MemberData','Member data'),('ClassData','Class data')]:
    body+=f'<h2>{heading}</h2><table><thead><tr><th>Input</th><th>Expected sum</th><th>Result</th></tr></thead><tbody>'
    for t in tests:
        name=t.attrib['testName']
        if 'CalculatorTests'+group+'.' not in name: continue
        if group=='Facts':
            numbers,expected=('5, 7','12') if 'TwoPositive' in name else ('5, -3','2')
        else: numbers,expected=re.search(r'input: \[([0-9, -]+)\], expected: (\d+)',name).groups()
        body+=f'<tr><td>{numbers}</td><td>{expected}</td><td><b>Passed</b></td></tr>'
    body+='</tbody></table>'
assert body.count('<b>Passed')==11
publish('calculator-tests','CalculatorTestExamples','Calculator tests','11 of 11 xUnit tests passed. Four ways to test the same addition method, from individual examples to reusable sets of inputs.',body+'<p>Results from a local test run targeting .NET 6 with runtime roll-forward to .NET 10.</p>')
