// Render the real home and projects pages with each headline font candidate.
// Run from the site root: node design/font-options/render.mjs
import {chromium} from 'playwright'
import {globSync, mkdirSync} from 'node:fs'
import {homedir} from 'node:os'

const out = 'design/font-options/shots'
mkdirSync(out, {recursive: true})
const heads = 'h1,h2,.cards h3,.brand'
const fonts = {
  '1-fraunces': {label: 'Fraunces 800 (current)', css: ''},
  '2-young-serif': {label: 'Young Serif', face: ['Young Serif', 'young-serif.woff2'],
    css: `${heads}{font-family:"Young Serif"!important;font-weight:400!important;letter-spacing:-.02em!important}`},
  '3-gloock': {label: 'Gloock', face: ['Gloock', 'gloock.woff2'],
    css: `${heads}{font-family:Gloock!important;font-weight:400!important;letter-spacing:-.01em!important}`},
  '4-alfa-slab-one': {label: 'Alfa Slab One', face: ['Alfa Slab One', 'alfa-slab-one.woff2'],
    css: `${heads}{font-family:"Alfa Slab One"!important;font-weight:400!important;letter-spacing:-.005em!important}h1{font-size:clamp(2.5rem,5.6vw,4.8rem)!important}`},
  '5-big-shoulders': {label: 'Big Shoulders Display, uppercase', face: ['Big Shoulders Display', 'big-shoulders.woff2'],
    css: `${heads}{font-family:"Big Shoulders Display"!important;font-weight:800!important;text-transform:uppercase;letter-spacing:.01em!important;line-height:.98!important}h1{font-size:clamp(3.2rem,7.4vw,6.4rem)!important}h2{font-size:clamp(2.2rem,4.2vw,3.3rem)!important}.cards h3{font-size:1.75rem!important}`},
  '6-bricolage': {label: 'Bricolage Grotesque', face: ['Bricolage Grotesque', 'bricolage.woff2'],
    css: `${heads}{font-family:"Bricolage Grotesque"!important;font-weight:800!important;font-stretch:85%;letter-spacing:-.035em!important}`},
}

const browser = await chromium.launch({executablePath: globSync(homedir() + '/.cache/ms-playwright/chromium_headless_shell-*/*/chrome-headless-shell').sort().at(-1)})
try {
  for (const [slug, {face, css}] of Object.entries(fonts)) {
    for (const [name, path, theme] of [['home', '/', 'day'], ['projects', '/projects/', 'night']]) {
      const page = await browser.newPage({viewport: {width: 1440, height: 900}})
      await page.route('http://site.test/**', route => {
        const p = new URL(route.request().url()).pathname
        const file = p.startsWith('/design/') ? p.slice(1) : 'public' + p + (p.endsWith('/') ? 'index.html' : '')
        return route.fulfill({path: file})
      })
      await page.addInitScript(mode => localStorage.setItem('theme', mode), theme)
      await page.goto('http://site.test' + path)
      const fontFace = face ? `@font-face{font-family:"${face[0]}";src:url(/design/font-options/${face[1]});font-weight:100 900;font-stretch:75% 100%}` : ''
      if (fontFace + css) await page.addStyleTag({content: fontFace + css})
      await page.evaluate(() => document.fonts.ready)
      await page.waitForTimeout(150)
      await page.screenshot({path: `${out}/${slug}-${name}.jpg`, type: 'jpeg', quality: 85})
      await page.close()
    }
  }

  // Contact sheets: one for the home page and one for the projects page.
  for (const name of ['home', 'projects']) {
    const page = await browser.newPage({viewport: {width: 1800, height: 1000}})
    await page.route('http://site.test/**', route => route.fulfill({path: new URL(route.request().url()).pathname.slice(1)}))
    const items = Object.entries(fonts).map(([slug, {label}]) =>
      `<figure><img src="/${out}/${slug}-${name}.jpg"><figcaption>${slug[0]}. ${label}</figcaption></figure>`).join('')
    await page.goto('http://site.test/design/font-options/index.html')
    await page.setContent(`<style>body{margin:0;padding:28px;background:#e9e2d6;font:600 22px system-ui}
      main{display:grid;grid-template-columns:repeat(3,1fr);gap:28px}figure{margin:0}
      img{width:100%;display:block;border-radius:6px;box-shadow:0 2px 10px #0003}figcaption{margin-top:10px}</style>
      <main>${items}</main>`)
    await page.evaluate(() => Promise.all([...document.images].map(i => i.decode())))
    await page.screenshot({path: `${out}/all-${name}.jpg`, type: 'jpeg', quality: 85, fullPage: true})
    await page.close()
  }
} finally { await browser.close() }
