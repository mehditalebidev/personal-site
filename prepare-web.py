from pathlib import Path
import json,shutil,re,subprocess
for name,source in [('sorting','sortingVisualizer/dist'),('sonnenplatz','sonnenplatz-claude/public')]:
    src=Path('sources',source)
    app=Path('apps',name)
    dest=app/'public'
    shutil.copytree(src,dest,dirs_exist_ok=True)
    html=(src/'index.html').read_text()
    if name=='sorting':
        html=re.sub(r'    <link [^>]+https://fonts[^>]+>\n','',html)
        css=''
        for font in ['fredoka','nunito']:
            lib=Path('node_modules/@fontsource-variable',font)
            shutil.copyfile(lib/'files'/f'{font}-latin-wght-normal.woff2',dest/(font+'.woff2'))
            shutil.copyfile(lib/'LICENSE',dest/(font+'-LICENSE.txt'))
            css+=f"@font-face{{font-family:'{font.title()}';font-weight:500 800;font-display:swap;src:url({font}.woff2)}}\n"
        (dest/'fonts.css').write_text(css)
        html=html.replace('</head>','<link rel="stylesheet" href="/fonts.css"></head>')
    else:
        html=re.sub('<script type="importmap">.*?</script>','',html,flags=re.S)
        subprocess.run(['sources/sortingVisualizer/node_modules/.bin/esbuild',str(src/'app.js'),'--bundle','--format=esm','--minify','--outfile='+str(dest/'app.js')],check=True)
        shutil.copyfile('node_modules/three/LICENSE',dest/'THREE-LICENSE.txt')
    (dest/'index.html').write_text(html)
    (dest/'_headers').write_text("""/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: no-referrer
  Content-Security-Policy: default-src 'self'; connect-src 'self' https://api.open-meteo.com; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'
""")
    config={'name':'portfolio-'+name,'compatibility_date':'2026-12-15','workers_dev':False,'preview_urls':False,'assets':{'directory':'./public'},'routes':[{'pattern':name+'.mehditalebi.dev','custom_domain':True}]}
    if name=='sorting': config['assets']['not_found_handling']='single-page-application'
    (app/'wrangler.json').write_text(json.dumps(config,indent=2))
