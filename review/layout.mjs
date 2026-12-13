import {chromium} from 'playwright'
import {globSync} from 'node:fs'
import {homedir} from 'node:os'
const b=await chromium.launch({executablePath:globSync(homedir()+'/.cache/ms-playwright/chromium_headless_shell-*/*/chrome-headless-shell').sort().at(-1)})
for (const [site,sel] of [['character-compass/','.hero'],['last-train-home/','#window'],['sorting/compare','canvas'],['findthecrime/','svg']]){
const p=await b.newPage({viewport:{width:1152,height:720}})
await p.goto('https://'+site.replace('/','.mehditalebi.dev/'),{waitUntil:'networkidle'})
console.log(site,await p.locator(sel).evaluateAll(els=>els.map(e=>{let {x,y,width,height}=e.getBoundingClientRect();return [x,y,width,height]}).filter(r=>r[2]>100).slice(0,6)))
await p.close()
}
await b.close()
