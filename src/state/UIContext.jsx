import React, { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { PAGES } from '../lib/constants.js'

const UIStateContext = createContext(null)
const UIActionsContext = createContext(null)
const pageIds = PAGES.map((p) => p.id)

function readHash() {
  const id = window.location.hash.replace(/^#\/?/, '').split('?')[0]
  return pageIds.includes(id) ? id : 'dashboard'
}

/** Page (from the URL hash, so reload and the browser back button work), open modal, drawer state. */
export function UIProvider({ children }) {
  const [page, setPage] = useState(readHash)
  const [modal, setModal] = useState(null)
  const [tasksFilter, setTasksFilter] = useState('all')
  const [menuOpen, setMenuOpen] = useState(false)

  useEffect(() => {
    const onHash = () => { setPage(readHash()); setMenuOpen(false) }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const actions = useMemo(() => ({
    navigate(id, opts = {}) {
      if (opts.filter) setTasksFilter(opts.filter)
      setMenuOpen(false)
      if (window.location.hash !== `#/${id}`) window.location.hash = `/${id}`
      else setPage(id)
    },
    openModal: (m) => setModal(m),
    closeModal: () => setModal(null),
    confirm: (opts) => setModal({ type: 'confirm', ...opts }),
    setTasksFilter,
    setMenuOpen,
  }), [])

  const state = useMemo(() => ({ page, modal, tasksFilter, menuOpen }), [page, modal, tasksFilter, menuOpen])
  return (
    <UIActionsContext.Provider value={actions}>
      <UIStateContext.Provider value={state}>{children}</UIStateContext.Provider>
    </UIActionsContext.Provider>
  )
}

export const useUI = () => useContext(UIStateContext)
export const useUIActions = () => useContext(UIActionsContext)
