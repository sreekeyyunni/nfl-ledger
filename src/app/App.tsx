import { Component, Suspense, useEffect, useState, type ReactNode } from 'react'
import { Link, NavLink, Route, Routes, useLocation } from 'react-router'
import { Page } from '@/components'
import { routes } from './routes'

class PageBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <Page title="This page didn't load" intro="Reload to try again. The rest of the site still works.">
        <button className="button button--primary" onClick={() => location.reload()}>Reload</button>
      </Page>
    )
  }
}

export function App() {
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)
  useEffect(() => { setOpen(false); window.scrollTo(0, 0) }, [pathname])

  return (
    <>
      <header className="site-header">
        <div className="site-header__wrap">
          <div className="site-header__bar">
            <Link className="site-header__brand" to="/">NFL <span>Ledger</span></Link>
            <button className="menu-button" aria-expanded={open} aria-controls="site-nav" onClick={() => setOpen(!open)}>
              {open ? 'Close' : 'Menu'}
            </button>
          </div>
          <nav id="site-nav" className="site-nav" data-open={open} aria-label="Main">
            {routes.map((r) => <NavLink key={r.path} to={r.path} end>{r.label}</NavLink>)}
          </nav>
        </div>
        <div className="hash-marks" aria-hidden />
      </header>
      <main>
        <PageBoundary key={pathname}>
          <Suspense fallback={<div className="page" role="status"><span className="visually-hidden">Loading</span></div>}>
            <Routes>
              {routes.map(({ path, Page: RoutePage }) => <Route key={path} path={path} element={<RoutePage />} />)}
              <Route path="*" element={
                <Page title="Page not found" intro="That link doesn't go anywhere on this site.">
                  <Link className="button button--primary" to="/">Go to the home page</Link>
                </Page>
              } />
            </Routes>
          </Suspense>
        </PageBoundary>
      </main>
      <footer className="site-footer">
        <div>
          <p>A fan project, not affiliated with the NFL. Data from nflverse. Nothing here is betting advice.</p>
        </div>
      </footer>
    </>
  )
}
