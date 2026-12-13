import { existsSync, writeFileSync } from 'node:fs'
import projects from './projects.mjs'

const site = 'https://mehditalebi.dev'
const github = 'https://github.com/mehditalebidev'
const escape = s => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
// Show a filter only when at least one project has that tag, so no filter leads to an empty list.
const filters = ['All', ...new Set(projects.flatMap(p => p.builtWith ?? []))]

function card({name, repo, tech, description, demo, builtWith = []}, position) {
  const source = github + '/' + repo
  const base = '/thumbs/' + repo
  const thumb = base + (existsSync('public' + base + '.jpg') ? '.jpg' : '.svg')
  if (!existsSync('public' + thumb)) throw Error('Missing thumbnail for ' + repo)
  return `<li data-tags="${escape(builtWith.join('|'))}" data-repo="${repo}">
        <a class="name" href="${demo || source}">
          <img src="${thumb}" alt="" width="640" height="400" ${position >= 3 ? 'loading="lazy"' : ''}>
          <h3>${escape(name)}</h3>
        </a>
        <p>${escape(description)}</p>
        <div class="meta"><small>${escape(tech)}</small>
          ${demo ? `<a class="source" href="${source}" aria-label="${escape(name)} source on GitHub">Source</a>` : '<small>Code only, no live demo</small>'}
        </div>
      </li>`
}

const svg = (mode, body) => `<svg class="icon" data-icon="${mode}" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">${body}</svg>`
const icons = {
  auto: svg('auto', '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5a8.5 8.5 0 0 1 0 17Z" fill="currentColor"/>'),
  day: svg('day', '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>'),
  night: svg('night', '<path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10Z"/>')
}

function shell({path, title, description = 'Web apps, games and .NET experiments by Mehdi Talebi.', current, home, body}) {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title}</title>
  <meta name="description" content="${description}">
  <meta name="theme-color" content="#302340">
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
  ${path ? `<link rel="canonical" href="${site + path}">
  <meta property="og:type" content="website">
  <meta property="og:url" content="${site + path}">
  <meta property="og:title" content="${title}">
  <meta property="og:description" content="${description}">
  <meta property="og:image" content="${site}/og.jpg">
  <meta name="twitter:card" content="summary_large_image">` : '<meta name="robots" content="noindex">'}
  <script src="/site.js"></script>
  <link rel="stylesheet" href="/style.css">
</head>
<body>
  <a class="skip" href="#main">Skip to content</a>
  <header class="${home ? 'home' : 'slim'}">
    <div class="wrap bar">
      <a class="brand" href="/"${home ? ' aria-current="page"' : ''}><svg aria-hidden="true" viewBox="0 0 32 32"><circle class="sun" cx="21" cy="12" r="6"/><path d="M1 28 11 14l5 6 4-4 11 12Z"/></svg>Mehdi Talebi</a>
      <nav aria-label="Main">
        <a href="/projects/"${current === 'projects' ? ' aria-current="page"' : ''}>Projects</a>
        <a href="/#about">About</a>
        <a href="${github}" rel="me">GitHub</a>
      </nav>
      <div class="theme" hidden>
        <button class="theme-toggle" type="button" aria-expanded="false" aria-controls="theme-menu" aria-label="Theme">${icons.auto}${icons.day}${icons.night}</button>
        <div class="theme-menu" id="theme-menu" hidden>
          <button type="button" data-mode="auto" aria-pressed="false">${icons.auto}<span>Auto <small>Follows your local time</small></span></button>
          <button type="button" data-mode="day" aria-pressed="false">${icons.day}<span>Day</span></button>
          <button type="button" data-mode="night" aria-pressed="false">${icons.night}<span>Night</span></button>
        </div>
      </div>
    </div>
  </header>
  <main id="main">
${body}
  </main>
  <footer class="wrap"><p>The code for each project is on <a href="${github}" rel="me">GitHub</a>.</p></footer>
</body>
</html>
`
}

function page(index) {
  const list = index ? projects : projects.filter(project => project.featured)
  return shell({
    path: index ? '/projects/' : '/',
    title: index ? 'Projects · Mehdi Talebi' : 'Mehdi Talebi · .NET engineer',
    current: index && 'projects',
    home: !index,
    body: `${index ? '' : `    <section class="hero" id="about" aria-labelledby="title">
      <div class="wrap">
        <h1 id="title">Hi, I’m Mehdi.</h1>
        <p>I’m a .NET engineer building small web apps and games.</p>
      </div>
    </section>
`}    <section class="wrap" id="projects" aria-labelledby="heading" tabindex="-1">
      <div class="line">
        ${index ? `<div class="intro"><h1 id="heading">Projects</h1>
        <p>${projects.length} web apps, games, bots and .NET experiments.</p></div>` : `<h2 id="heading">Selected projects</h2>
        <a href="/projects/">See all ${projects.length} projects</a>`}
      </div>
      ${index ? `<div class="tools">
      <label class="search" hidden>
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>
        <input type="search" aria-label="Search projects" placeholder="Search by name or technology" autocomplete="off" aria-controls="project-list">
      </label>
      <div class="filters" role="group" aria-label="Built with" hidden>
        <strong>Built with</strong>
        ${filters.map(f => `<button aria-pressed="${f === 'All'}">${escape(f)}</button>`).join('\n        ')}
      </div>
      </div>
      <p role="status"></p>` : ''}
      <ul id="project-list" class="cards">
      ${list.map(card).join('\n      ')}
      </ul>
    </section>
    <div class="wrap toolkit"><strong>Tools I use most</strong>${['C#','.NET','TypeScript','JavaScript','xUnit','Cloudflare Workers'].map(t => `<span>${t}</span>`).join('')}</div>`
  })
}

const notFound = shell({
  title: 'Page not found · Mehdi Talebi',
  body: `    <section class="lost" aria-labelledby="title">
      <div class="wrap">
        <h1 id="title">Page not found</h1>
        <p>There is no page at this address. It may have moved, or the link may have a typo.</p>
        <p class="links"><a href="/projects/">See all projects</a> <a href="/">Go to the home page</a></p>
      </div>
    </section>`
})

writeFileSync('public/index.html', page(false))
writeFileSync('public/projects/index.html', page(true))
writeFileSync('public/404.html', notFound)
