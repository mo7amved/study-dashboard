import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { AlertCircle, Check, Info, X } from 'lucide-react'

const ToastContext = createContext(null)
const MAX_TOASTS = 3

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])
  const timers = useRef(new Map())
  const idRef = useRef(0)

  const dismiss = useCallback((id) => {
    clearTimeout(timers.current.get(id))
    timers.current.delete(id)
    setToasts((list) => list.filter((t) => t.id !== id))
  }, [])

  const push = useCallback((type, message, opts = {}) => {
    const id = ++idRef.current
    setToasts((list) => [...list, { id, type, message, action: opts.action }].slice(-MAX_TOASTS))
    timers.current.set(id, setTimeout(() => dismiss(id), opts.duration ?? (opts.action ? 7000 : type === 'error' ? 6000 : 3200)))
    return id
  }, [dismiss])

  useEffect(() => {
    const map = timers.current
    return () => map.forEach((t) => clearTimeout(t))
  }, [])

  const api = useMemo(() => ({
    success: (m, o) => push('success', m, o),
    error: (m, o) => push('error', m, o),
    info: (m, o) => push('info', m, o),
    dismiss,
  }), [push, dismiss])

  const icons = { success: Check, error: AlertCircle, info: Info }
  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="toast-viewport" role="region" aria-label="الإشعارات" aria-live="polite">
        {toasts.map((t) => {
          const Icon = icons[t.type]
          return (
            <div key={t.id} className={`toast toast-${t.type}`} role={t.type === 'error' ? 'alert' : 'status'}>
              <Icon size={17} aria-hidden="true" />
              <span>{t.message}</span>
              {t.action && (
                <button type="button" className="toast-action" onClick={() => { t.action.onClick(); dismiss(t.id) }}>
                  {t.action.label}
                </button>
              )}
              <button type="button" className="toast-close" onClick={() => dismiss(t.id)} aria-label="إغلاق الإشعار"><X size={15} /></button>
            </div>
          )
        })}
      </div>
    </ToastContext.Provider>
  )
}

export const useToast = () => useContext(ToastContext)
