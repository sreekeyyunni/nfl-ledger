import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import '@fontsource-variable/archivo/wdth.css'
import './styles/tokens.css'
import './styles/base.css'
import { App } from './app/App'
import { applyTheme, favoriteTeam } from './lib/theme'

applyTheme(favoriteTeam())

// A new version removes the old page files, so a tab left open through an update can't load its next
// page. Reload once to pick up the new version; the time check stops a reload loop.
window.addEventListener('vite:preloadError', (event) => {
  try {
    const last = Number(sessionStorage.getItem('cover-zero:reloaded') ?? 0)
    if (Date.now() - last < 30_000) return
    sessionStorage.setItem('cover-zero:reloaded', String(Date.now()))
  } catch { return }
  event.preventDefault()
  location.reload()
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter><App /></BrowserRouter>
  </StrictMode>,
)
