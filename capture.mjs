import {chromium} from 'playwright'
import {globSync} from 'node:fs'
import {homedir} from 'node:os'
import projects from './projects.mjs'
const browser=await chromium.launch({executablePath:globSync(homedir()+'/.cache/ms-playwright/chromium_headless_shell-*/*/chrome-headless-shell').sort().at(-1)})
try {
for(const {repo,demo} of projects.slice(0,12)){
 if(process.argv.length>2 && !process.argv.includes(repo))continue
 const page=await browser.newPage({viewport:{width:1152,height:720},timezoneId:'Europe/Berlin'})
 page.on('response', r=>{if(r.status()>=400)console.log(repo,r.status(),r.url().split('?')[0])})
 await page.goto(demo+(repo==='sonnenplatz-claude'?'#augustiner-keller@2026-07-12T1630':''),{waitUntil:'networkidle'})
 if(repo==='six-degrees-of-wikipedia'){
   await page.locator('[data-from=Banana]').click()
   await page.locator('#result').waitFor({timeout:15000}).catch(()=>{})
   console.log(await page.locator('#resultTitle').textContent(),await page.locator('#statusText').textContent())
 }
 if(repo==='how-long-to-crack')await page.locator('[data-try]').nth(1).click()
 if(repo==='crimegame')await page.locator('#welcomeStart').click()
 await page.evaluate(()=>document.fonts.ready)
 await page.waitForTimeout(650)
 const clip=({'crimegame':{x:250,y:0,width:656,height:410},sortingVisualizer:{x:0,y:245,width:1152,height:720}})[repo]
 await page.screenshot({clip,path:'public/thumbs/'+repo+'.jpg',quality:86,type:'jpeg'})
 await page.close()
}
}finally{await browser.close()}
