import React from 'react'
import { STORAGE_KEY } from '../lib/constants.js'

/** Last line of defence: a crash shows a recovery screen instead of a blank page, and never deletes data. */
export default class ErrorBoundary extends React.Component {
  state = { error: null }
  static getDerivedStateFromError(error) { return { error } }
  componentDidCatch(error, info) { console.error('Study Reset crashed:', error, info?.componentStack) }

  downloadRaw = () => {
    let text = ''
    try { text = localStorage.getItem(STORAGE_KEY) || '' } catch { /* ignore */ }
    const url = URL.createObjectURL(new Blob([text || '{}'], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url
    a.download = 'study-reset-raw-data.json'
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="crash" role="alert" dir="rtl">
        <h1>حصلت مشكلة غير متوقعة</h1>
        <p>بياناتك لسه محفوظة في المتصفح ولم يتم مسح أي حاجة. جرّب إعادة التحميل، ولو المشكلة استمرت نزّل نسخة من بياناتك.</p>
        <pre>{String(this.state.error?.message || this.state.error)}</pre>
        <div className="crash-actions">
          <button type="button" className="primary-btn" onClick={() => window.location.reload()}>إعادة تحميل الصفحة</button>
          <button type="button" className="secondary-btn" onClick={this.downloadRaw}>تنزيل نسخة من بياناتي</button>
        </div>
      </div>
    )
  }
}
