from pathlib import Path
import shutil,json,subprocess,re
for repo,slug in [('word-rain','word-rain'),('pollen-garden','pollen-garden'),('abfahrt-muenchen','abfahrt'),('how-long-to-crack','how-long-to-crack'),('six-degrees-of-wikipedia','six-degrees')]:
    src=Path('sources',repo)
    app=Path('apps',slug)
    shutil.copytree(src/'public',app/'public',dirs_exist_ok=True)
    config=json.loads(re.sub('^\\s*//.*$', '',(src/'wrangler.jsonc').read_text(),flags=re.M))
    config.pop('$schema')
    config.pop('observability',None)
    config.update(name='portfolio-'+slug,workers_dev=False,preview_urls=False,routes=[dict(pattern=slug+'.mehditalebi.dev',custom_domain=True)])
    if 'main' in config:
        shutil.copytree(src/'src',app/'src',dirs_exist_ok=True)
    if 'd1_databases' in config:
        name='portfolio-wikipedia-results'
        databases=json.loads(subprocess.check_output(['npx','--yes','wrangler','d1','list','--json']))
        if not any(db['name']==name for db in databases):
            subprocess.run(['npx','--yes','wrangler','d1','create',name,'--location','weur'],check=True,stdout=subprocess.DEVNULL)
            databases=json.loads(subprocess.check_output(['npx','--yes','wrangler','d1','list','--json']))
        config['d1_databases']=[dict(binding='DB',database_name=name,database_id=next(db['uuid'] for db in databases if db['name']==name))]
        file=app/'src/worker.js'
        file.write_text(file.read_text().replace('six-degrees-of-wikipedia.cryptopulse-bot.workers.dev','six-degrees.mehditalebi.dev'))
    (app/'wrangler.json').write_text(json.dumps(config,indent=2))
