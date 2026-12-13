import React, { useState } from 'react'
import { ArrowRight, BookOpen, CalendarPlus, ListPlus, Pencil, Plus, Trash2, Check } from 'lucide-react'
import { Empty, PageHeader } from '../components/common.jsx'
import TaskRow from '../components/TaskRow.jsx'
import { subjectProgress } from '../lib/stats.js'
import { useActions, useStudy } from '../state/StudyContext.jsx'
import { useUIActions } from '../state/UIContext.jsx'

export default function Subjects() {
  const { data } = useStudy()
  const { openModal } = useUIActions()
  const [selectedId, setSelectedId] = useState(null)
  const selected = data.subjects.find((s) => s.id === selectedId)
  if (selected) return <SubjectDetail subject={selected} onBack={() => setSelectedId(null)} />
  return <SubjectList onOpen={setSelectedId} openModal={openModal} />
}

function SubjectList({ onOpen, openModal }) {
  const { data } = useStudy()
  const { confirm } = useUIActions()
  const actions = useActions()
  const { subjects, tasks, lessons } = data

  const askDelete = (s) => {
    const p = subjectProgress(s, tasks, lessons)
    confirm({
      title: `حذف مادة "${s.name}"؟`,
      message: p.total || p.lessons
        ? `هيتم حذف المادة مع ${p.total} مهمة و${p.lessons} درس تابعين لها. العملية دي مش بترجع.`
        : 'المادة فاضية ومفيهاش مهام أو دروس.',
      confirmLabel: 'احذف المادة',
      danger: true,
      onConfirm: () => actions.deleteSubject(s.id),
    })
  }

  return (
    <>
      <PageHeader title="المواد الدراسية" desc="نظم موادك ودروسك وتابع كل مادة لوحدها." action={<button type="button" className="primary-btn" onClick={() => openModal({ type: 'subject' })}><Plus size={17} /> إضافة مادة</button>} />
      {subjects.length === 0 ? (
        <Empty icon={BookOpen} title="أضف أول مادة" desc="ابدأ بإضافة المواد اللي بتذاكرها." action={() => openModal({ type: 'subject' })} actionLabel="إضافة مادة" />
      ) : (
        <div className="subject-grid">
          {subjects.map((s) => {
            const p = subjectProgress(s, tasks, lessons)
            return (
              <article className="subject-card" key={s.id}>
                <div className="subject-top">
                  <span className="subject-symbol" style={{ background: `${s.color}22`, color: s.color }} aria-hidden="true"><BookOpen size={21} /></span>
                  <span className="subject-count">{p.total} مهمة · {p.lessons} درس</span>
                </div>
                <h3>{s.name}</h3>
                <p>{p.done} مكتملة من {p.total}</p>
                <div className="bar" role="progressbar" aria-valuenow={p.percent} aria-valuemin="0" aria-valuemax="100" aria-label={`إنجاز ${s.name}`}><span style={{ width: `${p.percent}%`, background: s.color }} /></div>
                <div className="subject-foot"><span>نسبة الإنجاز</span><strong>{p.percent}%</strong></div>
                <div className="card-actions">
                  <button type="button" className="secondary-btn" onClick={() => onOpen(s.id)}>الدروس والمهام</button>
                  <button type="button" className="icon-btn" onClick={() => openModal({ type: 'subject', subject: s })} aria-label={`تعديل مادة ${s.name}`} title="تعديل"><Pencil size={16} /></button>
                  <button type="button" className="icon-btn danger" onClick={() => askDelete(s)} aria-label={`حذف مادة ${s.name}`} title="حذف"><Trash2 size={16} /></button>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </>
  )
}

function SubjectDetail({ subject, onBack }) {
  const { data, today } = useStudy()
  const { openModal, confirm } = useUIActions()
  const actions = useActions()
  const { tasks, lessons, settings } = data
  const myLessons = lessons.filter((l) => l.subjectId === subject.id)
  const myTasks = tasks.filter((t) => t.subjectId === subject.id)
  const p = subjectProgress(subject, tasks, lessons)

  const askDeleteLesson = (l) => confirm({
    title: `حذف درس "${l.title}"؟`,
    message: 'المهام المرتبطة بالدرس هتفضل موجودة لكن من غير ربط بالدرس.',
    confirmLabel: 'احذف الدرس',
    danger: true,
    onConfirm: () => actions.deleteLesson(l.id),
  })

  return (
    <>
      <PageHeader
        title={subject.name}
        desc={`${p.lessonsDone} من ${p.lessons} دروس مكتملة · ${p.done} من ${p.total} مهام`}
        action={
          <div className="header-actions">
            <button type="button" className="secondary-btn" onClick={onBack}><ArrowRight size={16} /> كل المواد</button>
            <button type="button" className="primary-btn" onClick={() => openModal({ type: 'lesson', subjectId: subject.id })}><Plus size={17} /> إضافة درس</button>
          </div>
        }
      />

      <section className="panel" aria-labelledby="lessons-title">
        <div className="panel-head"><div><h3 id="lessons-title">الدروس ({myLessons.length})</h3><p>الدرس بيكتمل لما كل مهامه تخلص، أو تعلّمه بإيدك.</p></div></div>
        {myLessons.length === 0 ? (
          <Empty icon={ListPlus} title="لسه مفيش دروس" desc="أضف دروس المادة وبعدها حوّل كل درس لمهمة مذاكرة." action={() => openModal({ type: 'lesson', subjectId: subject.id })} actionLabel="إضافة درس" />
        ) : (
          myLessons.map((l) => {
            const linked = tasks.filter((t) => t.lessonId === l.id)
            return (
              <div className={`task-row ${l.done ? 'is-done' : ''}`} key={l.id}>
                <button type="button" role="checkbox" aria-checked={l.done} className={`check ${l.done ? 'checked' : ''}`} onClick={() => actions.toggleLesson(l.id)} aria-label={`${l.done ? 'إلغاء إتمام' : 'إتمام'} الدرس: ${l.title}`}>
                  {l.done && <Check size={15} aria-hidden="true" />}
                </button>
                <div className="task-main">
                  <strong>{l.title}</strong>
                  <div className="task-meta"><span>{linked.length ? `${linked.filter((t) => t.done).length} من ${linked.length} مهام مكتملة` : 'مفيش مهام مرتبطة'}</span></div>
                </div>
                <button type="button" className="text-btn small" onClick={() => openModal({ type: 'task', defaults: { subjectId: subject.id, lessonId: l.id, title: `مذاكرة: ${l.title}` } })}>
                  <CalendarPlus size={14} /> حوّل لمهمة
                </button>
                <div className="row-actions">
                  <button type="button" className="icon-btn subtle" onClick={() => openModal({ type: 'lesson', subjectId: subject.id, lesson: l })} aria-label={`تعديل الدرس: ${l.title}`} title="تعديل"><Pencil size={15} /></button>
                  <button type="button" className="icon-btn subtle danger" onClick={() => askDeleteLesson(l)} aria-label={`حذف الدرس: ${l.title}`} title="حذف"><Trash2 size={15} /></button>
                </div>
              </div>
            )
          })
        )}
      </section>

      <section className="panel" aria-labelledby="subject-tasks-title">
        <div className="panel-head">
          <div><h3 id="subject-tasks-title">مهام المادة ({myTasks.length})</h3></div>
          <button type="button" className="secondary-btn" onClick={() => openModal({ type: 'task', defaults: { subjectId: subject.id } })}><Plus size={16} /> مهمة للمادة</button>
        </div>
        {myTasks.length === 0 ? <p className="muted">مفيش مهام للمادة دي لسه.</p> : myTasks.map((t) => (
          <TaskRow key={t.id} task={t} subject={subject} lesson={lessons.find((l) => l.id === t.lessonId)} today={today} settings={settings} showDate />
        ))}
      </section>
    </>
  )
}
