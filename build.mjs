import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import projects from './projects.mjs'

const site = 'https://mehditalebi.dev'
const github = 'https://github.com/mehditalebidev'
const linkedin = 'https://www.linkedin.com/in/mahdi-talebi/'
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
// Line icons in one style (24-unit grid, 1.8 stroke), based on Lucide (ISC license).
const icons = {
  day: svg('day', '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>'),
  night: svg('night', '<path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10Z"/>'),
  projects: svg('projects', '<rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/>'),
  about: svg('about', '<circle cx="12" cy="8" r="4.5"/><path d="M4 21a8 8 0 0 1 16 0"/>'),
  github: svg('github', '<path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.4 5.4 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4"/><path d="M9 18c-4.51 2-5-2-7-2"/>'),
  linkedin: svg('linkedin', '<path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-4 0v7h-4v-7a6 6 0 0 1 6-6Z"/><rect x="2" y="9" width="4" height="12"/><circle cx="4" cy="4" r="2"/>'),
  mail: svg('mail', '<rect x="2.5" y="4.5" width="19" height="15" rx="2"/><path d="m3 7 9 6 9-6"/>'),
  pin: svg('pin', '<path d="M19 10c0 5-7 11.5-7 11.5S5 15 5 10a7 7 0 0 1 14 0Z"/><circle cx="12" cy="10" r="2.5"/>'),
  arrow: svg('arrow', '<path d="M7 17 17 7M8 7h9v9"/>')
}
const email = 'mahdi.tlby@gmail.com'
// One nav entry: an icon and a label. "ext" links show only the icon on small screens.
const navLink = (href, label, icon, {current, ext} = {}) =>
  `<a href="${href}"${current ? ' aria-current="page"' : ''}${ext ? ' class="ext" rel="me"' : ''}>${icons[icon]}<span>${label}</span></a>`

// Every page opens with the same sky, sun or moon (.orb) and landscape. The home page has the tall version.
const hero = ({title, lead, id, home, extra = ''}) => `    <section class="hero${home ? '' : ' page'}"${id ? ` id="${id}"` : ''} aria-labelledby="title">
      <div class="orb" aria-hidden="true"></div>
      <div class="wrap">
        <h1 id="title">${title}</h1>
        <p>${lead}</p>${extra}
      </div>
    </section>
`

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
  <header>
    <div class="wrap bar">
      <a class="brand" href="/"${home ? ' aria-current="page"' : ''}><svg aria-hidden="true" viewBox="0 0 32 32"><circle class="sun" cx="21" cy="12" r="6"/><path d="M1 28 11 14l5 6 4-4 11 12Z"/></svg>Mehdi Talebi</a>
      <nav aria-label="Main">
        ${navLink('/projects/', 'Projects', 'projects', {current: current === 'projects'})}
        ${navLink('/about/', 'About', 'about', {current: current === 'about'})}
        <span class="divider" aria-hidden="true"></span>
        ${navLink(github, 'GitHub', 'github', {ext: true})}
        ${navLink(linkedin, 'LinkedIn', 'linkedin', {ext: true})}
      </nav>
      <button class="theme-toggle" type="button" hidden>${icons.day}${icons.night}</button>
    </div>
  </header>
  <main id="main">
${body}
  </main>
  <footer class="wrap"><p>The code for each project, and for <a href="${github}/personal-site">this site</a>, is on <a href="${github}" rel="me">GitHub</a>. You can also find me on <a href="${linkedin}" rel="me">LinkedIn</a> or write to <a href="mailto:${email}">${email}</a>.</p></footer>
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
    body: `${index ? hero({title: 'Projects', lead: `${projects.length} web apps, games, bots and .NET experiments.`})
      : hero({title: 'Hi, I’m Mehdi.', lead: 'I’m a .NET engineer building small web apps and games.', id: 'about', home: true})
}    <section class="wrap" id="projects" aria-labelledby="${index ? 'title' : 'heading'}" tabindex="-1">
      ${index ? '' : `<div class="line">
        <h2 id="heading">Selected projects</h2>
        <a href="/projects/">See all ${projects.length} projects</a>
      </div>`}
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

// The About page. All facts come from Mehdi's CV. Keep them verified: do not add unknown details.
const byName = name => {
  const project = projects.find(p => p.name === name)
  if (!project) throw Error('Unknown project on the About page: ' + name)
  return `<a href="${project.demo || github + '/' + project.repo}">${escape(project.name)}</a>`
}
const sideProjects = [
  ['Games and stories', ['Dustline', 'The Last Train Home', 'Word Rain', 'FindTheCrime']],
  ['Life in Munich', ['Sonnenplatz', 'Abfahrt München', 'Munich Deals', 'Pollen Garden']],
  ['Small web toys', ['Six Degrees of Wikipedia', 'Hue Knew', 'Sorting Visualizer', 'How Long to Crack It?']],
  ['.NET experiments', ['Mapper Benchmarks', 'Source Generator Benchmarks', 'Calculator Tests']]
]
const contacts = [
  ['mail', 'Email', `mailto:${email}`, email],
  ['linkedin', 'LinkedIn', linkedin, 'in/mahdi-talebi'],
  ['github', 'GitHub', github, 'mehditalebidev']
]
const contactList = cls => `<ul class="${cls}">
          ${contacts.map(([icon, label, href, text]) => `<li><a href="${href}"${icon === 'mail' ? '' : ' rel="me"'}>${icons[icon]}<span><small>${label}</small>${text}</span></a></li>`).join('\n          ')}
        </ul>`

const about = shell({
  path: '/about/',
  title: 'About · Mehdi Talebi',
  description: 'Mehdi Talebi is a software engineer in Munich. He builds C#/.NET backend services and small web apps and games.',
  current: 'about',
  body: `${hero({title: 'About', lead: 'I’m Mehdi Talebi, a software engineer in Munich. I build backend services in C# and .NET at work, and small web apps and games in my free time.'})}    <article class="wrap about" aria-labelledby="title">
      <div class="about-grid">
        <aside class="facts" aria-label="At a glance">
          <img class="portrait" src="/mehdi.jpg" alt="Portrait of Mehdi Talebi" width="480" height="480">
          <dl>
            <div><dt>Based in</dt><dd>${icons.pin}Munich, Germany</dd></div>
            <div><dt>Work</dt><dd>Software engineer at RWE Supply &amp; Trading</dd></div>
            <div><dt>Focus</dt><dd>C#/.NET, distributed systems, AWS and applied AI</dd></div>
            <div><dt>Experience</dt><dd>Over 5 years, since 2020</dd></div>
            <div><dt>Languages</dt><dd>English (C1), German (A2, learning)</dd></div>
          </dl>
          ${contactList('contacts compact')}
        </aside>
        <div class="prose">
          <section aria-labelledby="who">
            <h2 id="who">Who I am</h2>
            <p>I have worked as a backend engineer for more than five years. Most of my work is C# and .NET: microservices, messaging, APIs and the cloud infrastructure around them.</p>
            <p>I like services that are easy to change, easy to watch in production and cheap to run. These days I also spend a lot of time on how AI can help engineers do that work faster and better.</p>
          </section>

          <section aria-labelledby="now">
            <h2 id="now">Where I work now</h2>
            <div class="role current">
              <h3>RWE Supply &amp; Trading</h3>
              <p class="when">Software engineer · Since January 2024 · Essen, hybrid</p>
              <p>I build event-driven .NET microservices for a central data bus. It takes high-volume feeds from the energy trading desks, checks and enriches them, and passes them on to the trading system.</p>
              <ul>
                <li>C#/.NET services with REST APIs and ActiveMQ, in Docker on AWS ECS, with Terraform for the infrastructure.</li>
                <li>As the team’s FinOps champion, I beat our 23% AWS cost-reduction target with right-sizing and autoscaling.</li>
                <li>I help move services from .NET Framework 4.8 to .NET 10, and moved a React app to Blazor with AI-assisted engineering.</li>
                <li>I run knowledge-sharing sessions and share prompts and agents, so that the team can use AI in daily work.</li>
              </ul>
            </div>
          </section>

          <section aria-labelledby="outside">
            <h2 id="outside">Outside work</h2>
            <p>In my free time I build small things for the web, mostly to try an idea or a new tool. Most of them run on Cloudflare Workers, each on its own subdomain of this site.</p>
            <dl class="groups">
              ${sideProjects.map(([group, names]) => `<div><dt>${escape(group)}</dt><dd>${names.map(byName).join('<span aria-hidden="true">, </span>')}</dd></div>`).join('\n              ')}
            </dl>
            <p><a class="more" href="/projects/">See all ${projects.length} projects ${icons.arrow}</a></p>
          </section>

          <section aria-labelledby="before">
            <h2 id="before">Before</h2>
            <ol class="timeline">
              <li>
                <p class="when">2021 – 2023</p>
                <h3>Daya-Tadbir-Yasr</h3>
                <p>Software engineer. I built an authentication and authorization microservice for several products, and a RabbitMQ messaging service for more than 5,000 messages a second.</p>
              </li>
              <li>
                <p class="when">2020 – 2021</p>
                <h3>National Elite Foundation</h3>
                <p>Software engineer. I built location-based data services on PostgreSQL and made the spatial queries 40% faster.</p>
              </li>
              <li>
                <p class="when">2016 – 2020</p>
                <h3>Noshirvani University of Technology</h3>
                <p>Bachelor’s degree in Software Engineering.</p>
              </li>
            </ol>
          </section>

          <section aria-labelledby="contact">
            <h2 id="contact">Get in touch</h2>
            <p>Email is the best way to reach me. You can also find me on LinkedIn, and all my side projects are on GitHub.</p>
            ${contactList('contacts')}
          </section>
        </div>
      </div>
    </article>`
})

const notFound = shell({
  title: 'Page not found · Mehdi Talebi',
  body: hero({title: 'Page not found', lead: 'There is no page at this address. It may have moved, or the link may have a typo.',
    extra: '\n        <p class="links"><a href="/projects/">See all projects</a> <a href="/">Go to the home page</a></p>'})
})

writeFileSync('public/index.html', page(false))
writeFileSync('public/projects/index.html', page(true))
writeFileSync('public/404.html', notFound)
mkdirSync('public/about', {recursive: true})
writeFileSync('public/about/index.html', about)
