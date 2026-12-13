// All data changes go through this pure reducer. It never mutates the previous state.
import { PROTECTED_DATES, SUBJECT_COLORS } from '../lib/constants.js'
import { isValidISO, uid } from '../lib/dates.js'
import { createDefaultState, sanitizeSettings, sanitizeTask } from '../lib/storage.js'

const ctxFor = (state, today, fresh = true) => ({
  usedIds: fresh ? new Set() : new Set(state.tasks.map((t) => t.id)),
  lessonIds: new Set(state.lessons.map((l) => l.id)),
  today,
})

/** A lesson is "done" when it has tasks and all of them are done. */
function syncLesson(state, lessonId) {
  if (!lessonId) return state
  const linked = state.tasks.filter((t) => t.lessonId === lessonId)
  if (!linked.length) return state
  const done = linked.every((t) => t.done)
  return { ...state, lessons: state.lessons.map((l) => (l.id === lessonId && l.done !== done ? { ...l, done } : l)) }
}

export function reducer(state, action) {
  switch (action.type) {
    case 'ADD_TASK': {
      const task = sanitizeTask(
        { ...action.fields, id: uid(), done: false, createdAt: action.today, completedAt: null },
        ctxFor(state, action.today, false),
      )
      return task ? { ...state, tasks: [task, ...state.tasks] } : state
    }
    case 'UPDATE_TASK': {
      const old = state.tasks.find((t) => t.id === action.id)
      if (!old) return state
      const merged = { ...old, ...action.fields, id: old.id, done: old.done, createdAt: old.createdAt, completedAt: old.completedAt }
      const clean = sanitizeTask(merged, ctxFor(state, action.today))
      if (!clean) return state
      clean.id = old.id
      return { ...state, tasks: state.tasks.map((t) => (t.id === old.id ? clean : t)) }
    }
    case 'DELETE_TASK':
      return { ...state, tasks: state.tasks.filter((t) => t.id !== action.id) }
    case 'RESTORE_TASK': {
      if (state.tasks.some((t) => t.id === action.task.id)) return state
      const tasks = [...state.tasks]
      tasks.splice(Math.min(Math.max(action.index, 0), tasks.length), 0, action.task)
      return { ...state, tasks }
    }
    case 'TOGGLE_TASK': {
      const old = state.tasks.find((t) => t.id === action.id)
      if (!old) return state
      const done = !old.done
      const next = { ...state, tasks: state.tasks.map((t) => (t.id === old.id ? { ...t, done, completedAt: done ? action.today : null } : t)) }
      return syncLesson(next, old.lessonId)
    }
    case 'SET_SCHEDULES': {
      // action.map: { [taskId]: 'YYYY-MM-DD' | null } - only the "scheduled" field is touched
      const map = action.map
      return { ...state, tasks: state.tasks.map((t) => (t.id in map && !t.done ? { ...t, scheduled: map[t.id] } : t)) }
    }

    case 'ADD_SUBJECT': {
      const name = String(action.name ?? '').trim().slice(0, 60)
      if (!name) return state
      const color = /^#[0-9a-f]{6}$/i.test(action.color) ? action.color : SUBJECT_COLORS[state.subjects.length % SUBJECT_COLORS.length]
      return { ...state, subjects: [...state.subjects, { id: uid(), name, color }] }
    }
    case 'UPDATE_SUBJECT': {
      const name = String(action.name ?? '').trim().slice(0, 60)
      if (!name) return state
      return {
        ...state,
        subjects: state.subjects.map((s) =>
          s.id === action.id ? { ...s, name, color: /^#[0-9a-f]{6}$/i.test(action.color) ? action.color : s.color } : s,
        ),
      }
    }
    case 'DELETE_SUBJECT': {
      // cascade: the subject's lessons and tasks go with it (the UI asks for confirmation first)
      return {
        ...state,
        subjects: state.subjects.filter((s) => s.id !== action.id),
        lessons: state.lessons.filter((l) => l.subjectId !== action.id),
        tasks: state.tasks.filter((t) => t.subjectId !== action.id),
        completedSessions: state.completedSessions,
      }
    }

    case 'ADD_LESSON': {
      const title = String(action.title ?? '').trim().slice(0, 120)
      if (!title || !state.subjects.some((s) => s.id === action.subjectId)) return state
      return { ...state, lessons: [...state.lessons, { id: uid(), subjectId: action.subjectId, title, done: false, createdAt: action.today }] }
    }
    case 'UPDATE_LESSON': {
      const title = String(action.title ?? '').trim().slice(0, 120)
      if (!title) return state
      return { ...state, lessons: state.lessons.map((l) => (l.id === action.id ? { ...l, title } : l)) }
    }
    case 'TOGGLE_LESSON':
      return { ...state, lessons: state.lessons.map((l) => (l.id === action.id ? { ...l, done: !l.done } : l)) }
    case 'DELETE_LESSON':
      return {
        ...state,
        lessons: state.lessons.filter((l) => l.id !== action.id),
        tasks: state.tasks.map((t) => (t.lessonId === action.id ? { ...t, lessonId: null } : t)),
      }

    case 'UPDATE_SETTINGS': {
      const { settings } = sanitizeSettings({ ...state.settings, ...action.patch }, state.settings)
      return { ...state, settings }
    }
    case 'ADD_UNAVAILABLE': {
      const dates = (action.dates || []).filter(isValidISO)
      if (!dates.length) return state
      const note = String(action.note ?? '').trim().slice(0, 60)
      const dateNotes = { ...state.settings.dateNotes }
      if (note) for (const d of dates) dateNotes[d] = note
      const { settings } = sanitizeSettings(
        { ...state.settings, excludedDates: [...state.settings.excludedDates, ...dates], dateNotes },
        state.settings,
      )
      return { ...state, settings }
    }
    case 'REMOVE_UNAVAILABLE': {
      if (PROTECTED_DATES[action.date]) return state // special events can not be removed
      const dateNotes = { ...state.settings.dateNotes }
      delete dateNotes[action.date]
      return {
        ...state,
        settings: { ...state.settings, excludedDates: state.settings.excludedDates.filter((d) => d !== action.date), dateNotes },
      }
    }

    case 'ADD_SESSION': {
      const minutes = Math.round(Number(action.session?.minutes))
      if (!Number.isFinite(minutes) || minutes < 1) return state
      const s = action.session
      return {
        ...state,
        completedSessions: [...state.completedSessions, { date: s.date, minutes, taskId: s.taskId || '', partial: s.partial === true }],
      }
    }

    case 'REPLACE_ALL':
      return action.state
    case 'RESET':
      return createDefaultState(action.today)
    default:
      return state
  }
}
