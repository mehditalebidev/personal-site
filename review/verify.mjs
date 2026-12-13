import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {globSync} from 'node:fs'
import {homedir} from 'node:os'
import projects from '../projects.mjs'
const b=await chromium.launch({executablePath:globSync(homedir()+'/.cache/ms-playwright/chromium_headless_shell-*/*/chrome-headless-shell').sort().at(-1)})
try{
for(const [host,width] of [['mehditalebi.dev',1440],['www.mehditalebi.dev',390]]){
 const p=await b.newPage({viewport:{width,height:900}})
 await p.goto('https://'+host+'/projects/')
 const cards=p.locator('.cards li')
 assert.equal(await cards.count(),projects.length)
 const search=p.getByRole('searchbox')
 await search.fill('wikipedia')
 assert.equal(await p.locator('.cards li:visible h3').innerText(),'Six Degrees of Wikipedia')
 await search.fill('')
 for(const [i,proj] of projects.entries()){
 const card=cards.nth(i),repo='https://github.com/mehditalebidev/'+proj.repo
 await card.scrollIntoViewIfNeeded()
 await card.locator('img').evaluate(async img=>{ img.loading='eager'; await img.decode().catch(()=>{throw Error(img.src)}) })
 assert.equal(await card.locator('.name').getAttribute('href'),proj.demo||repo)
 if(proj.demo)assert.equal(await card.locator('.source').getAttribute('href'),repo)
 for(const target of ['img','h3','.meta small:last-child','.source']){
 const el=card.locator(target)
 if(await el.count())assert.equal(await el.evaluate(e=>{const r=e.getBoundingClientRect();return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('a')?.href}),target==='.source'?repo:proj.demo||repo)
 }
 }
 console.log(host,'all cards verified')
}
}finally{await b.close()}
