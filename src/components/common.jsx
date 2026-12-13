import React from 'react'
import { Plus } from 'lucide-react'

export const PageHeader = ({ title, desc, action }) => (
  <div className="page-heading">
    <div><h1>{title}</h1>{desc && <p>{desc}</p>}</div>
    {action}
  </div>
)

export function Stat({ icon: Icon, label, value, hint, color }) {
  return (
    <div className="stat-card">
      <div className={`stat-icon ${color}`} aria-hidden="true"><Icon size={19} /></div>
      <div><span>{label}</span><strong>{value}</strong><small>{hint}</small></div>
    </div>
  )
}

export function Empty({ icon: Icon, title, desc, action, actionLabel = 'إضافة الآن' }) {
  return (
    <div className="empty-state">
      <span aria-hidden="true"><Icon size={25} /></span>
      <strong>{title}</strong>
      {desc && <p>{desc}</p>}
      {action && <button type="button" className="secondary-btn" onClick={action}><Plus size={16} /> {actionLabel}</button>}
    </div>
  )
}

export function ProgressRing({ percent, label }) {
  return (
    <div className="progress-ring" style={{ '--progress': `${percent}%` }} role="img" aria-label={`${label}: ${percent}%`}>
      <div><strong>{percent}%</strong><span>{label}</span></div>
    </div>
  )
}

export const Spinner = () => <span className="spinner" aria-hidden="true" />

export const percentOf = (a, b) => (b ? Math.round((a / b) * 100) : 0)
