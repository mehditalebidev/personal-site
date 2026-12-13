import projects from './projects.mjs'
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {globSync,readFileSync} from 'node:fs'
import {homedir} from 'node:os'
const browser = await chromium.launch({executablePath:globSync(homedir()+'/.cache/ms-playwright/chromium_headless_shell-*/*/chrome-headless-shell').sort().at(-1)})
const live=!!process.env.LIVE
const selected=process.argv.slice(2)
const demos=projects.filter(p=>p.demo).map(p=>new URL(p.demo).hostname.split('.')[0])
const names=selected.length?selected:demos
await Promise.all(names.map(async name=>{
 const page=await browser.newPage(process.env.MOBILE ? {viewport:{width:390,height:844},isMobile:true,hasTouch:true} : {})
 page.setDefaultTimeout(7500)
 const errors=[]
 page.on('pageerror', e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,160))})
 page.on('response', r=>{if(!r.ok()&&r.status()>=400)errors.push(r.url())})
 const dir='apps/'+name+'/public/'
 if(!live) await page.route('**/*',async r=>{
  if(new URL(r.request().url()).hostname==='api.open-meteo.com')return r.continue()
  const path=new URL(r.request().url()).pathname
  const headers={'Content-Security-Policy':readFileSync(dir+'_headers','utf8').split('Content-Security-Policy: ')[1].trim()}
  await r.fulfill({path:dir+(path==='/'?'index.html':path.slice(1)),headers})
 })
 try {
 const target='https://'+name+'.mehditalebi.dev/'
 if(live){
   await page.goto('https://mehditalebi.dev/projects/')
   assert.equal(await page.locator('a.name[href$=".mehditalebi.dev/"]').count(),demos.length)
   await page.locator('a.name[href="'+target+'"]').click()
   await page.waitForURL(target+'*',{waitUntil:'networkidle',timeout:20000})
 }else await page.goto(target,{waitUntil:'networkidle',timeout:20000})
 if(name==='six-degrees'){
   await page.locator('#swap').click()
   assert.equal(await page.locator('#from').inputValue(),'Pythagoras')
 }
 if(name==='word-rain'){
   await page.locator('#startBtn').click()
   await page.locator('#intro').waitFor({state:'hidden'})
 }
 if(name==='abfahrt')await page.locator('.lane-list li').first().waitFor({state:'attached'})
 if(name==='pollen-garden')await page.waitForFunction(()=>/\d/.test(document.querySelector('#riskNum').textContent))
 if(name==='how-long-to-crack'){
   await page.locator('[data-try]').first().click()
   await page.waitForFunction(()=>document.querySelector('#readout-time').textContent!=='—')
 }
 if(name==='dustline'){
   await page.locator('.ride-button').click()
   await page.locator('[data-action=restart]').first().waitFor({state:'attached'})
 }
 if(name==='character-compass'){
   await page.getByRole('button',{name:'Create character'}).first().click()
   await page.waitForURL('**/#/create/0')
 }
 if(name==='findthecrime'){
   await page.locator('#welcomeGuide').click()
   await page.locator('#practice').waitFor({state:'attached'})
 }
 if(name==='hue-knew'){await page.locator('#submitBtn').click({timeout:3000});await page.locator('#nextBtn').click({timeout:3000})}
 if(name==='last-train-home'){
   await page.locator('#sound-toggle').click()
   await page.locator('#next-stop').click()
   await page.waitForFunction(()=>document.querySelector('#stop-counter').innerText.startsWith('02'))
 }
 if(name==='sonnenplatz'){
   await page.locator('#loader.gone').waitFor({state:'attached',timeout:6000})
   if(await page.locator('button[data-tab=list]').isVisible()) await page.locator('button[data-tab=list]').click()
   await page.locator('[data-filter=all]').click({timeout:3000})
   assert(await page.locator('#stage canvas').count())
 }
 if(name==='sorting') {
   await page.getByText('Compare',{exact:true}).first().click({timeout:3000})
   await page.locator('canvas').nth(1).waitFor({state:'attached',timeout:4000})
 }
 if(name==='crypto'){
   await page.locator('input').fill('ETH')
   await page.locator('button').click()
   await page.locator('h2').waitFor({timeout:5000})
   assert.match(await page.locator('h2').innerText(),/1 ETH = /)
 }
 if(['rial','mappers','generators','calculator-tests'].includes(name)){
   assert.equal(await page.locator('tr:has(td)').count(),{rial:2,mappers:16,generators:6,'calculator-tests':11}[name])
 }
 if(['travel','deals'].includes(name))assert(await page.locator('article').count()>0)
 if(errors.length)process.exitCode=1
 console.log(name,errors.length?errors:'OK')
 }catch(e){process.exitCode=1;console.log(name,e.message.slice(0,700),errors)}
 await page.close()
}))
await browser.close()
