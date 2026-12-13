// Make the 1200×630 link preview image (public/og.jpg) from the day home page hero.
import {chromium} from 'playwright'
import {globSync} from 'node:fs'
import {homedir} from 'node:os'
const browser=await chromium.launch({executablePath:globSync(homedir()+'/.cache/ms-playwright/chromium_headless_shell-*/*/chrome-headless-shell').sort().at(-1)})
try {
  const page=await browser.newPage({viewport:{width:1200,height:630},deviceScaleFactor:1})
  await page.route('http://site.test/**',route=>{
    const path=new URL(route.request().url()).pathname
    return route.fulfill({path:'public'+path+(path.endsWith('/')?'index.html':'')})
  })
  await page.clock.install({time:new Date('2026-06-15T12:00:00')})
  await page.addInitScript(()=>localStorage.setItem('theme','day'))
  await page.goto('http://site.test/')
  await page.evaluate(()=>document.fonts.ready)
  await page.addStyleTag({content:'header{display:none}.hero .wrap{min-height:630px;padding-top:90px}'})
  await page.screenshot({path:'public/og.jpg',type:'jpeg',quality:86,clip:{x:0,y:0,width:1200,height:630}})
} finally {await browser.close()}
