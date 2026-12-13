from pathlib import Path
import json,shutil
for name,source in {
 'dustline':'bike-game/dist','findthecrime':'crimegame/public',
 'last-train-home':'last-train-home/public','character-compass':'character-compass',
 'hue-knew':'hue-knew/public'
}.items():
    src=Path('sources',source)
    app=Path('apps',name)
    dest=app/'public'
    dest.mkdir(parents=True,exist_ok=True)
    if name=='character-compass':
        for f in ['index.html','app.js','icon.svg','styles.css','storage.js','rules.js']:
            shutil.copyfile(src/f,dest/f)
        shutil.copytree(src/'data',dest/'data',dirs_exist_ok=True)
    else:
        shutil.copytree(src,dest,dirs_exist_ok=True)
    if name=='last-train-home':
        css=(src/'style.css').read_text().split('\n',1)[1]
        for font,family,style in [('dm-sans','DM Sans','normal'),('playfair-display','Playfair Display','normal'),('playfair-display','Playfair Display','italic')]:
            lib=Path('node_modules/@fontsource-variable',font)
            file=f'{font}-latin-wght-{style}.woff2'
            shutil.copyfile(lib/'files'/file,dest/file)
            shutil.copyfile(lib/'LICENSE',dest/(font+'-LICENSE.txt'))
            css=f"@font-face{{font-family:'{family}';font-weight:400 700;font-style:{style};font-display:swap;src:url({file})}}\n"+css
        (dest/'style.css').write_text(css)
    if name=='hue-knew':
        # Ranked sessions and Google callbacks belong to the existing game origin.
        js=(src/'app.js').read_text().replace("import { Ranked } from './ranked.js';","")
        js=js[:js.index('function showRanked')] + js[js.index('function showSolo'):]
        js=js.replace("  if (state.view === 'ranked') Ranked.hide();","")
        js=js[:js.index('const savedMode')] + """const savedMode = storage.get('hueknew:mode');
showSolo(MODES[savedMode] ? savedMode : 'match');
"""
        js=js.replace("if (tab.dataset.mode === 'ranked') showRanked();","if (tab.dataset.mode === 'ranked') location.assign('https://hue-knew.cryptopulse-bot.workers.dev/');")
        (dest/'app.js').write_text(js)
        html=(src/'index.html').read_text()
        html=html[:html.index('    <!-- Ranked: sign-in')] + html[html.index('    <footer>'):]
        html=html.replace('>Ranked</button>',' title="Open the original game and select Ranked">Ranked ↗</button>').replace('<br><a href="/privacy">Privacy</a>','<br>Solo scores stay in your browser. For duels, open the original game and select Ranked.')
        (dest/'index.html').write_text(html)
        for f in ['ranked.js','privacy.html']: (dest/f).unlink()
    (dest/'_headers').write_text("""/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: no-referrer
  Content-Security-Policy: default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'
""")
    config={'name':'portfolio-'+name,'compatibility_date':'2026-12-15','workers_dev':False,'preview_urls':False,'assets':{'directory':'./public'},'routes':[{'pattern':name+'.mehditalebi.dev','custom_domain':True}]}
    (app/'wrangler.json').write_text(json.dumps(config,indent=2))
