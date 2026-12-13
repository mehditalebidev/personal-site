// Screenshot the home hero at several local times, to check the sun and moon positions.
// Usage: node review/orb.mjs <output folder> [width]
import {chromium} from 'playwright'
import {globSync, readFileSync} from 'node:fs'
import {homedir} from 'node:os'
const out = process.argv[2] || 'review'
const width = +(process.argv[3] || 1440)
const times = ['07:20','10:00','13:00','17:40','19:20','22:00','01:00','05:30']
const browser = await chromium.launch({executablePath:globSync(homedir()+'/.cache/ms-playwright/chromium_headless_shell-*/*/chrome-headless-shell').sort().at(-1)})
try {
  const shots = []
  for (const time of times) {
    const page = await browser.newPage({viewport:{width,height:900},timezoneId:'Europe/Berlin'})
    await page.route('http://site.test/**',r=>{const p=new URL(r.request().url()).pathname;return r.fulfill({path:'public'+p+(p.endsWith('/')?'index.html':'')})})
    await page.clock.install({time:new Date(`2026-12-15T${time}:00+01:00`)})
    await page.goto('http://site.test/')
    await page.evaluate(()=>document.fonts.ready)
    const height = await page.locator('.hero').evaluate(el=>el.offsetHeight)
    const file = `${out}/orb-${width}-${time.replace(':','')}.png`
    await page.screenshot({path:file,clip:{x:0,y:0,width,height}})
    shots.push([time,file])
    await page.close()
  }
  const page = await browser.newPage({viewport:{width:1600,height:900}})
  await page.setContent(`<style>body{margin:0;padding:16px;background:#ddd;font:600 18px system-ui}main{display:grid;grid-template-columns:repeat(4,1fr);gap:16px}img{width:100%;display:block}</style><main>${
    shots.map(([t,f])=>`<figure style="margin:0"><img src="data:image/png;base64,${readFileSync(f).toString('base64')}"><figcaption>${t}</figcaption></figure>`).join('')}</main>`)
  await page.screenshot({path:`${out}/orb-${width}-all.jpg`,type:'jpeg',quality:85,fullPage:true})
} finally { await browser.close() }
