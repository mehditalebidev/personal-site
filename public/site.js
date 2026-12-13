(() => {
  // "auto" follows the local time: day from 07:00 to 19:00. A click on the theme button always shows the
  // other theme. When that theme is the one the clock would show anyway, the mode goes back to "auto".
  let mode = 'auto'
  try {
    const saved = localStorage.getItem('theme')
    if (['day', 'night'].includes(saved)) mode = saved
  } catch { /* Storage may be disabled. */ }

  const root = document.documentElement
  const clockTheme = now => now.getHours() >= 7 && now.getHours() < 19 ? 'day' : 'night'

  // The sun (by day) and the moon (by night) rise at the start of their 12 hours, are highest in the
  // middle and set at the end. --orb is 0 at the horizon and 1 at the highest point.
  function orbHeight(now, theme) {
    if (theme !== clockTheme(now)) return .75
    const hours = (now.getHours() + now.getMinutes() / 60 - (theme === 'day' ? 7 : 19) + 24) % 24
    return Math.sin(Math.PI * hours / 12).toFixed(3)
  }

  let timer
  function updateTheme() {
    clearTimeout(timer)
    const now = new Date()
    const theme = mode === 'auto' ? clockTheme(now) : mode
    root.dataset.theme = theme
    root.style.setProperty('--orb', orbHeight(now, theme))
    timer = setTimeout(updateTheme, 60000 - now.getSeconds() * 1000 - now.getMilliseconds())
    document.dispatchEvent(new Event('themechange'))
  }
  updateTheme()
  document.addEventListener('visibilitychange', updateTheme)
  window.addEventListener('pageshow', updateTheme)

  document.addEventListener('DOMContentLoaded', () => {
    const toggle = document.querySelector('.theme-toggle')
    if (!toggle) return
    function showTheme() {
      const next = root.dataset.theme === 'day' ? 'night' : 'day'
      toggle.dataset.theme = root.dataset.theme
      toggle.setAttribute('aria-label', 'Switch to ' + next + ' theme')
      toggle.title = 'Switch to ' + next + ' theme' + (mode === 'auto' ? '. Now automatic, by your local time.' : '')
    }
    document.addEventListener('themechange', showTheme)
    showTheme()
    toggle.hidden = false
    toggle.addEventListener('click', () => {
      const next = root.dataset.theme === 'day' ? 'night' : 'day'
      mode = next === clockTheme(new Date()) ? 'auto' : next
      updateTheme()
      try { localStorage.setItem('theme', mode) } catch { /* Use session state. */ }
    })

    const filters = document.querySelector('.filters')
    if (!filters) return
    const search = document.querySelector('.search input')
    const status = document.querySelector('[role=status]')
    const normalize = text => text.toLowerCase().normalize('NFD')
      .replace(/\p{M}/gu, '').replace(/[-_]/g, ' ')
    const rows = Array.from(document.querySelectorAll('[data-tags]'), row => ({
      row,
      tags: row.dataset.tags.split('|'),
      text: normalize([row.querySelector('.name').textContent, row.querySelector('p,span').textContent,
        row.querySelector('small').textContent, row.dataset.repo, row.dataset.tags].join(' '))
    }))

    function updateList() {
      const tag = filters.querySelector('[aria-pressed=true]').textContent
      const words = normalize(search?.value ?? '').split(/\s+/).filter(Boolean)
      let count = 0
      for (const {row, tags, text} of rows) {
        row.hidden = (tag !== 'All' && !tags.includes(tag)) || !words.every(word => text.includes(word))
        if (!row.hidden) count++
      }
      status.className = count ? 'sr-only' : ''
      status.textContent = count ? count + (count === 1 ? ' project' : ' projects') :
        tag === 'Handwritten' ? 'No projects have been confirmed as handwritten yet.' :
        'No projects found. Try a different search or select All.'
    }

    filters.hidden = false
    if (search) {
      search.parentElement.hidden = false
      search.addEventListener('input', updateList)
      window.addEventListener('pageshow', updateList)
    }
    for (const button of filters.querySelectorAll('button')) {
      button.onclick = () => {
        filters.querySelector('[aria-pressed=true]').setAttribute('aria-pressed', 'false')
        button.setAttribute('aria-pressed', 'true')
        updateList()
      }
    }
  })
})()
