import projects from './projects.mjs'
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { existsSync, globSync } from 'node:fs'
import { homedir } from 'node:os'

const cached = globSync(homedir() + '/.cache/ms-playwright/chromium_headless_shell-*/*/chrome-headless-shell').sort().at(-1)
const executablePath = process.env.CHROME || (existsSync(chromium.executablePath()) ? undefined : cached)
const browser = await chromium.launch({executablePath})
try {
  const page = await browser.newPage({timezoneId:'Europe/Berlin'})
  page.on('pageerror', error => { throw error })
  await page.route('http://site.test/**', async route => {
    const path = new URL(route.request().url()).pathname
    await route.fulfill({path:'public'+path+(path.endsWith('/')?'index.html':'')})
  })
  await page.clock.install({time:new Date('2026-12-15T06:59:50+01:00')})
  await page.goto('http://site.test/')
  const toggle = page.locator('.theme-toggle')
  const theme = {
    // One click always shows the other theme, so click until the wanted theme shows.
    async selectOption(mode) {
      if (await page.locator('html').getAttribute('data-theme') !== mode) await toggle.click()
    }
  }
  const check = async expected => assert.equal(await page.locator('html').getAttribute('data-theme'),expected)
  const saved = () => page.evaluate(()=>localStorage.getItem('theme'))
  await check('night')
  await page.clock.fastForward(11000)
  await check('day')
  await page.clock.fastForward('12:00:00')
  await check('night')
  await toggle.focus()
  await page.keyboard.press('Enter')
  await check('day')
  assert.equal(await saved(),'day')
  assert.equal(await toggle.getAttribute('aria-label'),'Switch to night theme')
  await page.reload()
  await check('day')
  await toggle.click()
  await check('night')
  assert.equal(await saved(),'auto')
  await page.clock.fastForward('12:00:00')
  await check('day')
  for (const width of [320,390,721,1000,1440,1920]) {
    await page.setViewportSize({width,height:900})
    const positions = {}
    for (const mode of ['day','night']) {
      await page.goto('http://site.test/')
      await theme.selectOption(mode)
      await check(mode)
      assert.equal(await page.locator('.filters').count(),0)
      const navBottom = await page.locator('nav').evaluate(el=>el.getBoundingClientRect().bottom)
      const orbTop = await page.locator('.orb').evaluate(el=>el.getBoundingClientRect().top)
      assert(orbTop >= navBottom, `The ${mode} orb overlaps the nav at ${width}px`)
      for (const count of [projects.filter(p=>p.featured).length,projects.length]) {
        if(count===projects.length) await page.getByText('See all '+projects.length+' projects',{exact:true}).click()
        await check(mode)
        await page.evaluate(()=>document.fonts.ready)
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
        if(count===projects.length){
          const search = page.getByRole('searchbox')
          const matches = page.locator('.cards li:visible h3')
          for (const [q,title] of [['  WIKIpedia  ','Six Degrees of Wikipedia'],['munchen','Abfahrt München'],['Muenchen','Abfahrt München'],['melody javascript','Word Rain'],['pollen','Pollen Garden'],['password','How Long to Crack It?']]) {
            await search.fill(q)
            assert.deepEqual(await matches.allTextContents(),[title])
          }
          await search.fill('TypeScript')
          await page.getByRole('button',{name:'Claude Opus 5.5'}).click()
          assert.deepEqual(await matches.allTextContents(),['Sorting Visualizer'])
          await search.fill('no-such-project')
          assert.equal(await matches.count(),0)
          assert(await page.getByRole('status').isVisible())
          await search.press('Escape')
          assert.equal(await matches.count(),2)
          await page.getByRole('button',{name:'All',exact:true}).click()
          const cards = page.locator('.cards li')
          assert.equal(await cards.count(), projects.length)
          assert(await cards.evaluateAll(async rows=>Promise.all(rows.map(async row=>{
            const img=row.querySelector('img')
            img.loading='eager'
            await img.decode()
            const target=row.querySelector('a.name')
            return img.naturalWidth>0 && target.textContent.trim() && row.scrollWidth<=row.clientWidth
          })).then(checks=>checks.every(Boolean))))
          if(process.env.SHOTS && [390,1000,1440].includes(width))
            await page.screenshot({path:'review/'+mode+width+'.jpg',fullPage:true})
        }
        const top = await page.locator('#projects').evaluate(el=>el.offsetTop)
        if(mode==='day') positions[count] = top
        else assert.equal(top,positions[count])
        if(process.env.HOME_SHOTS && [390,721,1000,1920].includes(width) && count<projects.length)
          await page.screenshot({path:mode+width+'.png',fullPage:true})
        const visible = page.locator('li:visible')
        assert.equal(await visible.count(),count)
        if(count===projects.length) for(const [name,n] of [['Claude Opus 5.5',2],['All',count]]) {
          await page.getByRole('button',{name,exact:true}).press('Enter')
          assert.equal(await visible.count(),n)
        }
      }
      await page.getByRole('link',{name:'About',exact:true}).click()
      assert.equal(page.url(),'http://site.test/about/')
      await check(mode)
      await page.evaluate(()=>document.fonts.ready)
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth), `The About page scrolls sideways at ${width}px`)
      assert.equal(await page.locator('nav [aria-current=page]').textContent(),'About')
      assert.equal(await page.locator('.contacts:not(.compact) a').first().getAttribute('href'),'mailto:mahdi.tlby@gmail.com')
      for (const name of ['GitHub','LinkedIn']) assert(await page.getByRole('navigation').getByRole('link',{name,exact:true}).isVisible())
      if(process.env.ABOUT_SHOTS && [390,1440].includes(width))
        await page.screenshot({path:'review/about-'+mode+width+'.jpg',fullPage:true})
      await page.locator('nav a').first().click()
      assert.equal(page.url(),'http://site.test/projects/')
    }
  }
  console.log('Passed theme boundaries, overrides, navigation and filters at six viewport widths.')
} finally { await browser.close() }
