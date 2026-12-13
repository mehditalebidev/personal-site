(() => {
  let mode = 'auto'
  try {
    const saved = localStorage.getItem('theme')
    if (['day', 'night'].includes(saved)) mode = saved
  } catch { /* Storage may be disabled. */ }

  let timer
  function updateTheme() {
    clearTimeout(timer)
    const now = new Date()
    const day = now.getHours() >= 7 && now.getHours() < 19
    document.documentElement.dataset.theme = mode === 'auto' ? (day ? 'day' : 'night') : mode
    if (mode === 'auto') {
      timer = setTimeout(updateTheme, 60000 - now.getSeconds() * 1000 - now.getMilliseconds())
    }
  }
  updateTheme()
  document.addEventListener('visibilitychange', updateTheme)
  window.addEventListener('pageshow', updateTheme)

  document.addEventListener('DOMContentLoaded', () => {
    const theme = document.querySelector('.theme')
    if (!theme) return
    const toggle = theme.querySelector('.theme-toggle')
    const menu = theme.querySelector('.theme-menu')
    const choices = [...menu.querySelectorAll('[data-mode]')]
    const labels = {auto: 'Auto, follows your local time', day: 'Day', night: 'Night'}

    function showMode() {
      toggle.dataset.mode = mode
      toggle.setAttribute('aria-label', 'Theme: ' + labels[mode])
      toggle.title = 'Theme: ' + labels[mode]
      for (const choice of choices) choice.setAttribute('aria-pressed', choice.dataset.mode === mode)
    }
    function setOpen(open, focusToggle) {
      menu.hidden = !open
      toggle.setAttribute('aria-expanded', open)
      if (open) (choices.find(c => c.dataset.mode === mode) ?? choices[0]).focus()
      else if (focusToggle) toggle.focus()
    }

    showMode()
    theme.hidden = false
    toggle.addEventListener('click', () => setOpen(menu.hidden))
    for (const choice of choices) {
      choice.addEventListener('click', () => {
        mode = choice.dataset.mode
        updateTheme()
        showMode()
        setOpen(false, true)
        try { localStorage.setItem('theme', mode) } catch { /* Use session state. */ }
      })
    }
    menu.addEventListener('keydown', event => {
      const step = {ArrowDown: 1, ArrowUp: -1}[event.key]
      if (!step) return
      event.preventDefault()
      const next = (choices.indexOf(document.activeElement) + step + choices.length) % choices.length
      choices[next].focus()
    })
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !menu.hidden) setOpen(false, true)
    })
    document.addEventListener('click', event => {
      if (!menu.hidden && !theme.contains(event.target)) setOpen(false)
    })
    theme.addEventListener('focusout', event => {
      if (!menu.hidden && !theme.contains(event.relatedTarget)) setOpen(false)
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
