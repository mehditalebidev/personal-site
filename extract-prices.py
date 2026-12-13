from pathlib import Path
for repo,start,end,method in [('cryptopulse-bot','async function usdPrice','async function replyPrice','usdPrice'),('rial-price-bot','const UA','async function replyRates','fetchRates')]:
    source=Path('sources',repo,'src/index.ts').read_text()
    code=source[source.index(start):source.index(end)]
    assert not any(key in code for key in ['BOT_TOKEN','WEBHOOK','env.','grammy'])
    Path('apps/prices',repo+'.ts').write_text(code+'export { '+method+' };\n')
