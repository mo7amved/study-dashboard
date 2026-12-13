import React, { useEffect } from 'react'
import { Bell, CalendarDays, ChartNoAxesColumn, BookOpen, GraduationCap, LayoutDashboard, ListTodo, Menu, Settings, Sparkles, Timer, X, ChevronLeft } from 'lucide-react'
import { PAGES } from '../lib/constants.js'
import { formatDate } from '../lib/dates.js'
import { needsAttention } from '../lib/stats.js'
import { useStudy } from '../state/StudyContext.jsx'
import { formatClock, MODE_LABELS, useTimer } from '../state/TimerContext.jsx'
import { useUI, useUIActions } from '../state/UIContext.jsx'

const ICONS = { dashboard: LayoutDashboard, subjects: BookOpen, tasks: ListTodo, planner: CalendarDays, calendar: CalendarDays, focus: Timer, analytics: ChartNoAxesColumn, settings: Settings }

export function Sidebar() {
  const { page, menuOpen } = useUI()
  const { navigate, setMenuOpen } = useUIActions()
  const { data } = useStudy()

  useEffect(() => {
    if (!menuOpen) return undefined
    const onKey = (e) => { if (e.key === 'Escape') setMenuOpen(false) }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [menuOpen, setMenuOpen])

  return (
    <>
      <aside className={`sidebar ${menuOpen ? 'open' : ''}`} id="sidebar" aria-label="القائمة الجانبية">
        <div className="brand">
          <div className="brand-mark" aria-hidden="true"><GraduationCap size={22} /></div>
          <div><strong>Study Reset</strong><small>مساحتك للمذاكرة</small></div>
          <button type="button" className="close-mobile icon-btn" onClick={() => setMenuOpen(false)} aria-label="إغلاق القائمة"><X size={18} /></button>
        </div>
        <div className="side-label" id="nav-label">القائمة الرئيسية</div>
        <nav aria-labelledby="nav-label">
          {PAGES.map(({ id, label }) => {
            const Icon = ICONS[id]
            const active = page === id
            return (
              <button key={id} type="button" className={`nav-item ${active ? 'active' : ''}`} aria-current={active ? 'page' : undefined} onClick={() => navigate(id)}>
                <Icon size={19} aria-hidden="true" />
                <span>{label}</span>
                {active && <ChevronLeft size={16} className="nav-arrow" aria-hidden="true" />}
              </button>
            )
          })}
        </nav>
        <div className="sidebar-bottom">
          <div className="motivation">
            <Sparkles size={18} aria-hidden="true" /><strong>كل يوم خطوة</strong>
            <p>مش لازم تخلص كل حاجة النهارده. المهم تبدأ.</p>
          </div>
          <button type="button" className="profile" onClick={() => navigate('settings')} aria-label="فتح الإعدادات">
            <div className="avatar" aria-hidden="true">{data.settings.profileName.slice(0, 1)}</div>
            <div><strong>مساحة {data.settings.profileName}</strong><small>الحساب الشخصي</small></div>
            <Settings size={17} aria-hidden="true" />
          </button>
        </div>
      </aside>
      {menuOpen && <div className="mobile-overlay" onClick={() => setMenuOpen(false)} aria-hidden="true" />}
    </>
  )
}

function TimerChip() {
  const t = useTimer()
  const { navigate } = useUIActions()
  if (t.status === 'idle') return null
  return (
    <button type="button" className={`timer-chip ${t.status}`} onClick={() => navigate('focus')} aria-label={`المؤقت: ${MODE_LABELS[t.mode]} — ${formatClock(t.remainingMs)}. افتح غرفة التركيز`}>
      <Timer size={15} aria-hidden="true" />
      <span>{formatClock(t.remainingMs)}</span>
    </button>
  )
}

export function Topbar() {
  const { page, menuOpen } = useUI()
  const { navigate, setMenuOpen } = useUIActions()
  const { data, today } = useStudy()
  const attention = data.tasks.filter((t) => needsAttention(t, data.settings, today)).length
  const label = PAGES.find((p) => p.id === page)?.label

  return (
    <header className="topbar">
      <button type="button" className="mobile-menu icon-btn" onClick={() => setMenuOpen(true)} aria-label="فتح القائمة" aria-expanded={menuOpen} aria-controls="sidebar"><Menu size={20} /></button>
      <div className="breadcrumb">مساحة المذاكرة <ChevronLeft size={14} aria-hidden="true" /><strong>{label}</strong></div>
      <div className="top-actions">
        <TimerChip />
        <span className="today-chip"><CalendarDays size={15} aria-hidden="true" /> {formatDate(today)}</span>
        <button
          type="button"
          className="icon-btn bell"
          onClick={() => navigate('tasks', { filter: 'attention' })}
          aria-label={attention ? `${attention} مهام محتاجة انتباه — افتحها` : 'مفيش مهام متأخرة'}
          title={attention ? 'مهام متأخرة أو على أيام غير متاحة' : 'مفيش مهام متأخرة'}
        >
          <Bell size={18} />
          {attention > 0 && <span className="bell-badge">{attention > 9 ? '9+' : attention}</span>}
        </button>
      </div>
    </header>
  )
}
