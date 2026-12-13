// Screenshot the top of the home page at several widths, to check the nav over the sun and the moon.
import {chromium} from 'playwright'
import {globSync} from 'node:fs'
import {homedir} from 'node:os'
const out = process.argv[2] || 'review'
const browser=await chromium.launch({executablePath:globSync(homedir()+'/.cache/ms-playwright/chromium_headless_shell-*/*/chrome-headless-shell').sort().at(-1)})
try {
  for (const theme of ['night','day']) for (const width of [375,721,1000,1280,1440,1920,2560]) {
    const page=await browser.newPage({viewport:{width,height:500}})
    await page.route('http://site.test/**',r=>{const p=new URL(r.request().url()).pathname;return r.fulfill({path:'public'+p+(p.endsWith('/')?'index.html':'')})})
    await page.addInitScript(m=>localStorage.setItem('theme',m),theme)
    await page.goto('http://site.test/')
    await page.evaluate(()=>document.fonts.ready)
    await page.screenshot({path:`${out}/top-${theme}-${width}.png`,clip:{x:0,y:0,width,height:width<721?140:110}})
    await page.close()
  }
} finally {await browser.close()}
