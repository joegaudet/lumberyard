// The light and dark toggle puts `.dark` on <html>, and keeps the choice. The guide reads the
// same key, so it opens in the same scheme.
const SCHEME_KEY = 'lumberyard-site-scheme'
const root = document.documentElement

function showScheme(dark) {
  root.classList.toggle('dark', dark)
  for (const toggle of document.querySelectorAll('[data-site-scheme-toggle]')) {
    toggle.setAttribute('aria-pressed', String(dark))
  }
}

showScheme(root.classList.contains('dark'))

for (const toggle of document.querySelectorAll('[data-site-scheme-toggle]')) {
  toggle.addEventListener('click', () => {
    const dark = !root.classList.contains('dark')
    try {
      localStorage.setItem(SCHEME_KEY, dark ? 'dark' : 'light')
    } catch {
      // Storage is off: the choice lasts until the page closes.
    }
    showScheme(dark)
  })
}
