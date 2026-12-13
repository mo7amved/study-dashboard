import React, { useMemo, useState } from 'react'
import { ListTodo, Plus, Search, Sparkles, Trash2 } from 'lucide-react'
import { Empty, PageHeader } from '../components/common.jsx'
import OverduePanel from '../components/OverduePanel.jsx'
import TaskRow from '../components/TaskRow.jsx'
import { needsAttention } from '../lib/stats.js'
import { normalizeText } from '../lib/text.js'
import { useActions, useStudy } from '../state/StudyContext.jsx'
import { useUI, useUIActions } from '../state/UIContext.jsx'

const FILTERS = [
  ['all', 'كل المهام'],
  ['attention', 'متأخرة / محتاجة انتباه'],
  ['unscheduled', 'غير موزعة'],
  ['backlog', 'المتراكم'],
  ['new', 'الجديد'],
  ['review', 'مراجعة'],
  ['done', 'المكتملة'],
]

export default function Tasks() {
  const { data, today } = useStudy()
  const { tasksFilter: filter } = useUI()
  const { openModal, setTasksFilter, confirm } = useUIActions()
  const actions = useActions()
  const { tasks, subjects, lessons, settings } = data
  const [search, setSearch] = useState('')
  const [subjectFilter, setSubjectFilter] = useState('all')

  const visible = useMemo(() => {
    const q = normalizeText(search)
    const nameOf = new Map(subjects.map((s) => [s.id, s.name]))
    return tasks
      .filter((t) => {
        if (subjectFilter !== 'all' && t.subjectId !== subjectFilter) return false
        if (filter === 'done') { if (!t.done) return false }
        else if (filter === 'attention') { if (!needsAttention(t, settings, today)) return false }
        else if (filter === 'unscheduled') { if (t.done || t.scheduled) return false }
        else if (filter !== 'all' && t.kind !== filter) return false
        return !q || normalizeText(`${t.title} ${nameOf.get(t.subjectId) || ''}`).includes(q)
      })
      .sort((a, b) => Number(a.done) - Number(b.done) || (a.scheduled || '9999').localeCompare(b.scheduled || '9999') || b.createdAt.localeCompare(a.createdAt))
  }, [tasks, subjects, settings, today, filter, search, subjectFilter])

  const doneCount = tasks.filter((t) => t.done).length
  const subjectOf = (id) => subjects.find((s) => s.id === id)
  const lessonOf = (id) => lessons.find((l) => l.id === id)
  const openTask = () => openModal({ type: 'task' })
  const hasFilters = search || filter !== 'all' || subjectFilter !== 'all'

  return (
    <>
      <PageHeader title="المتراكم والمهام" desc="طلّع كل اللي في دماغك وحطه هنا، خطوة بخطوة." action={<button type="button" className="primary-btn" onClick={openTask}><Plus size={17} /> إضافة مهمة</button>} />
      <div className="backlog-callout">
        <Sparkles size={20} aria-hidden="true" />
        <div><strong>مش لازم تحسب المتراكم كله.</strong><p>ضيف اللي تفتكره، والمخطط الذكي هيساعدك ترتبه على الأيام المتاحة.</p></div>
      </div>

      {filter !== 'attention' && <OverduePanel />}

      <div className="toolbar">
        <div className="search-box">
          <Search size={17} aria-hidden="true" />
          <input type="search" aria-label="بحث في المهام" placeholder="ابحث عن مهمة أو مادة..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <select aria-label="تصفية حسب النوع" value={filter} onChange={(e) => setTasksFilter(e.target.value)}>
          {FILTERS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <select aria-label="تصفية حسب المادة" value={subjectFilter} onChange={(e) => setSubjectFilter(e.target.value)}>
          <option value="all">كل المواد</option>
          {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      </div>

      <section className="panel task-list" aria-label="قائمة المهام">
        {tasks.length > 0 && (
          <div className="list-meta">
            <span>{visible.length} من {tasks.length} مهمة</span>
            {doneCount > 0 && (
              <button type="button" className="text-btn small danger" onClick={() => confirm({ title: 'مسح المهام المكتملة؟', message: `هيتم حذف ${doneCount} مهمة مكتملة نهائيًا. إحصائيات التركيز مش هتتأثر.`, confirmLabel: 'امسحها', danger: true, onConfirm: actions.clearCompleted })}>
                <Trash2 size={14} /> مسح المكتملة ({doneCount})
              </button>
            )}
          </div>
        )}
        {visible.map((t) => (
          <TaskRow key={t.id} task={t} subject={subjectOf(t.subjectId)} lesson={lessonOf(t.lessonId)} today={today} settings={settings} showDate />
        ))}
        {tasks.length === 0 && <Empty icon={ListTodo} title="القائمة لسه فاضية" desc="ابدأ بإضافة المتراكم والجديد من غير ضغط." action={openTask} />}
        {tasks.length > 0 && visible.length === 0 && (
          <div className="empty-state">
            <span aria-hidden="true"><Search size={25} /></span>
            <strong>{hasFilters ? 'مفيش نتايج مطابقة' : 'مفيش مهام هنا'}</strong>
            {hasFilters && <button type="button" className="secondary-btn" onClick={() => { setSearch(''); setTasksFilter('all'); setSubjectFilter('all') }}>مسح الفلاتر</button>}
          </div>
        )}
      </section>
    </>
  )
}
