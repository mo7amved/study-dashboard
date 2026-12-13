import React, { useRef, useState } from 'react'
import { CalendarX2, Download, RotateCcw, Upload } from 'lucide-react'
import { effectiveCapacity, isFridayOff } from '../lib/availability.js'
import { addDays, formatDate, timeToMinutes, weekday } from '../lib/dates.js'
import { DraftField, Field, dateParser, intParser, timeParser } from '../components/fields.jsx'
import { PageHeader, Spinner } from '../components/common.jsx'
import { useActions, useStudy } from '../state/StudyContext.jsx'
import { useUIActions } from '../state/UIContext.jsx'

function Section({ title, desc, children }) {
  return (
    <section className="panel settings-section">
      <div className="panel-head"><div><h3>{title}</h3>{desc && <p>{desc}</p>}</div></div>
      <div className="settings-grid">{children}</div>
    </section>
  )
}

function nextOffFridays(settings, today, n = 3) {
  const out = []
  for (let i = 0; i < 120 && out.length < n; i++) {
    const d = addDays(today, i)
    if (isFridayOff(d, settings)) out.push(d)
  }
  return out
}

export default function Settings() {
  const { data, today } = useStudy()
  const actions = useActions()
  const { confirm, navigate } = useUIActions()
  const { settings: s } = data
  const fileRef = useRef(null)
  const [importing, setImporting] = useState(false)
  const set = (key) => (value) => actions.updateSettings({ [key]: value })
  const fridayMode = !s.fridayOff ? 'none' : s.alternateFriday ? 'alternate' : 'all'
  const offFridays = nextOffFridays(s, today)

  const onImport = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = '' // lets you pick the same file again later
    if (!file) return
    setImporting(true)
    await actions.importFile(file)
    setImporting(false)
  }

  return (
    <>
      <PageHeader title="الإعدادات" desc="كل تغيير بيتحفظ تلقائيًا ويتطبق في المخطط الذكي." />

      <Section title="الملف الشخصي">
        <DraftField label="الاسم" value={s.profileName} parse={(v) => (v.trim() && v.trim().length <= 30 ? { ok: true, value: v.trim() } : { ok: false, error: 'اكتب اسم من 1 إلى 30 حرف.' })} onCommit={set('profileName')} />
      </Section>

      <Section title="وقت المذاكرة" desc="المخطط بيوزع المهام جوه الفترة دي وبحد يومي مايتعداهوش.">
        <DraftField label="بداية المذاكرة" type="time" value={s.studyStart} parse={timeParser((v) => (timeToMinutes(v) >= timeToMinutes(s.studyEnd) ? 'البداية لازم تكون قبل النهاية.' : ''))} onCommit={set('studyStart')} />
        <DraftField label="نهاية المذاكرة" type="time" value={s.studyEnd} parse={timeParser((v) => (timeToMinutes(v) <= timeToMinutes(s.studyStart) ? 'النهاية لازم تكون بعد البداية.' : ''))} onCommit={set('studyEnd')} />
        <DraftField label="الحد اليومي (دقيقة)" type="number" value={s.dailyCapacity} parse={intParser(30, 600)} onCommit={set('dailyCapacity')} hint={`الحد الفعلي المستخدم: ${effectiveCapacity(s)} دقيقة (الأقل بين الحد وطول الفترة).`} inputProps={{ inputMode: 'numeric' }} />
      </Section>

      <Section title="المواعيد النهائية">
        <DraftField label="موعد إنهاء المتراكم" type="date" value={s.deadline} parse={dateParser()} onCommit={set('deadline')} />
        <DraftField label="نهاية الخطة الدراسية" type="date" value={s.endGoal} parse={dateParser((v) => (v < s.deadline ? 'لازم تكون بعد موعد المتراكم أو في نفس اليوم.' : ''))} onCommit={set('endGoal')} />
      </Section>

      <Section title="أيام الراحة" desc="الجمعة بس هي اللي بتتأثر بالإعداد ده. الأيام التانية بتتحدد من التقويم.">
        <Field label="الجمعة">
          {(p) => (
            <select {...p} value={fridayMode} onChange={(e) => { const v = e.target.value; actions.updateSettings({ fridayOff: v !== 'none', alternateFriday: v === 'alternate' }) }}>
              <option value="none">أذاكر كل الجمع</option>
              <option value="alternate">إجازة جمعة وجمعة آه وجمعة لأ</option>
              <option value="all">إجازة كل جمعة</option>
            </select>
          )}
        </Field>
        {fridayMode === 'alternate' && (
          <DraftField label="أول جمعة إجازة (نقطة البداية)" type="date" value={s.fridayAnchor} parse={dateParser((v) => (weekday(v) === 5 ? '' : 'لازم يكون يوم جمعة.'))} onCommit={set('fridayAnchor')} />
        )}
        <p className="settings-note">
          {offFridays.length ? `الجمع الإجازة الجاية: ${offFridays.map((d) => formatDate(d, { day: 'numeric', month: 'long' })).join(' · ')}` : 'مفيش جمع إجازة قريبة.'}
        </p>
        <div className="settings-note">
          <button type="button" className="secondary-btn" onClick={() => navigate('calendar')}><CalendarX2 size={16} /> إدارة الأيام غير المتاحة ({s.excludedDates.length})</button>
        </div>
      </Section>

      <Section title="مؤقت التركيز (Pomodoro)">
        <DraftField label="مدة التركيز (دقيقة)" type="number" value={s.focusMinutes} parse={intParser(1, 180)} onCommit={set('focusMinutes')} inputProps={{ inputMode: 'numeric' }} />
        <DraftField label="الاستراحة القصيرة (دقيقة)" type="number" value={s.breakMinutes} parse={intParser(1, 60)} onCommit={set('breakMinutes')} inputProps={{ inputMode: 'numeric' }} />
        <DraftField label="الاستراحة الطويلة (دقيقة)" type="number" value={s.longBreakMinutes} parse={intParser(1, 90)} onCommit={set('longBreakMinutes')} inputProps={{ inputMode: 'numeric' }} />
        <DraftField label="جلسات قبل الاستراحة الطويلة" type="number" value={s.cyclesBeforeLongBreak} parse={intParser(2, 8)} onCommit={set('cyclesBeforeLongBreak')} inputProps={{ inputMode: 'numeric' }} />
        <label className="check-row"><input type="checkbox" checked={s.soundOn} onChange={(e) => actions.updateSettings({ soundOn: e.target.checked })} /><span>نغمة تنبيه عند انتهاء الجلسة</span></label>
      </Section>

      <Section title="النسخ الاحتياطي والبيانات" desc="بياناتك محفوظة في المتصفح بس. نزّل نسخة احتياطية من وقت للتاني.">
        <div className="settings-actions">
          <button type="button" className="secondary-btn" onClick={actions.exportData}><Download size={16} /> تنزيل نسخة احتياطية</button>
          <button type="button" className="secondary-btn" onClick={() => fileRef.current?.click()} disabled={importing}>
            {importing ? <Spinner /> : <Upload size={16} />} {importing ? 'جاري الاسترجاع...' : 'استرجاع من ملف'}
          </button>
          <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={onImport} aria-label="اختيار ملف النسخة الاحتياطية" />
          <button type="button" className="danger-btn" onClick={() => confirm({ title: 'مسح كل البيانات؟', message: 'هيتم حذف كل المواد والمهام والجلسات والرجوع للإعدادات الأصلية. نزّل نسخة احتياطية الأول لو محتاجها.', confirmLabel: 'امسح كل حاجة', danger: true, onConfirm: actions.resetAll })}>
            <RotateCcw size={16} /> مسح كل البيانات
          </button>
        </div>
      </Section>
    </>
  )
}
