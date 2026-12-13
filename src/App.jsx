import React, { useEffect, useRef } from 'react'
import ErrorBoundary from './components/ErrorBoundary.jsx'
import { Sidebar, Topbar } from './components/Layout.jsx'
import ModalHost from './components/ModalHost.jsx'
import { PAGES } from './lib/constants.js'
import Analytics from './pages/Analytics.jsx'
import Calendar from './pages/Calendar.jsx'
import Dashboard from './pages/Dashboard.jsx'
import Focus from './pages/Focus.jsx'
import Planner from './pages/Planner.jsx'
import Settings from './pages/Settings.jsx'
import Subjects from './pages/Subjects.jsx'
import Tasks from './pages/Tasks.jsx'
import { StudyProvider } from './state/StudyContext.jsx'
import { formatClock, MODE_LABELS, TimerProvider, useTimer } from './state/TimerContext.jsx'
import { ToastProvider } from './state/ToastContext.jsx'
import { UIProvider, useUI } from './state/UIContext.jsx'

const VIEWS = { dashboard: Dashboard, subjects: Subjects, tasks: Tasks, planner: Planner, calendar: Calendar, focus: Focus, analytics: Analytics, settings: Settings }

/** Keeps the browser tab title in sync: page name, or the live countdown while a session is running. */
function TitleSync() {
  const { page } = useUI()
  const t = useTimer()
  const label = PAGES.find((p) => p.id === page)?.label
  useEffect(() => {
    document.title = t.status === 'running' ? `${formatClock(t.remainingMs)} · ${MODE_LABELS[t.mode]}` : `${label} · Study Reset`
  }, [label, t.status, t.remainingMs, t.mode])
  return null
}

function Shell() {
  const { page } = useUI()
  const View = VIEWS[page]
  const mainRef = useRef(null)
  const lastPage = useRef(page)

  // move keyboard focus to the content when the page really changes (not on first load, not in StrictMode re-runs)
  useEffect(() => {
    if (lastPage.current === page) return
    lastPage.current = page
    mainRef.current?.focus({ preventScroll: true })
    window.scrollTo({ top: 0 })
  }, [page])

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main" onClick={(e) => { e.preventDefault(); mainRef.current?.focus() }}>تخطي إلى المحتوى</a>
      <Sidebar />
      <div className="main-area">
        <Topbar />
        <main id="main" tabIndex={-1} ref={mainRef} className="page" key={page}>
          <ErrorBoundary key={page}><View /></ErrorBoundary>
        </main>
      </div>
      <ModalHost />
      <TitleSync />
    </div>
  )
}

export default function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <StudyProvider>
          <UIProvider>
            <TimerProvider>
              <Shell />
            </TimerProvider>
          </UIProvider>
        </StudyProvider>
      </ToastProvider>
    </ErrorBoundary>
  )
}
