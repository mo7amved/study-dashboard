// Shared constants. Everything here is plain data so it can be used by the UI and by Node tests.

export const STORAGE_KEY = 'study-reset-v1' // same key as the first version -> old data keeps working
export const SCHEMA_VERSION = 2

// Dates that can never receive study tasks, no matter what is stored in LocalStorage.
export const PROTECTED_DATES = Object.freeze({ '2026-12-19': 'إيفنت خاص' })

export const KINDS = ['backlog', 'new', 'review']
export const KIND_LABELS = { backlog: 'متراكم', new: 'جديد', review: 'مراجعة' }

export const PRIORITIES = ['high', 'normal', 'low']
export const PRIORITY_LABELS = { high: 'مهمة', normal: 'متوسطة', low: 'عادية' }

export const MIN_TASK_MINUTES = 5
export const MAX_TASK_MINUTES = 600

export const SUBJECT_COLORS = ['#8b78dc', '#4d9b91', '#d69b54', '#5d8ed5', '#cb78a2']

export const DEFAULT_SUBJECTS = [
  { id: 'arabic', name: 'اللغة العربية', color: '#8b78dc' },
  { id: 'english', name: 'اللغة الإنجليزية', color: '#4d9b91' },
  { id: 'history', name: 'التاريخ', color: '#d69b54' },
  { id: 'programming', name: 'البرمجة', color: '#5d8ed5' },
  { id: 'course', name: 'كورس البرمجة', color: '#cb78a2' },
]

export const DEFAULT_SETTINGS = Object.freeze({
  studyStart: '15:00',
  studyEnd: '19:00',
  fridayOff: true,
  alternateFriday: true,
  fridayAnchor: '2026-12-04', // a Friday that is OFF; every second Friday after/before it is off too
  deadline: '2026-12-31', // backlog must be finished by this date
  endGoal: '2027-05-01', // end of the academic plan
  dailyCapacity: 210,
  focusMinutes: 25,
  breakMinutes: 5,
  longBreakMinutes: 15,
  cyclesBeforeLongBreak: 4,
  soundOn: true,
  profileName: 'محمد',
  excludedDates: ['2026-12-19'],
  dateNotes: { '2026-12-19': 'إيفنت خاص' },
})

export const PAGES = [
  { id: 'dashboard', label: 'نظرة عامة' },
  { id: 'subjects', label: 'المواد' },
  { id: 'tasks', label: 'المتراكم والمهام' },
  { id: 'planner', label: 'المخطط الذكي' },
  { id: 'calendar', label: 'التقويم' },
  { id: 'focus', label: 'غرفة التركيز' },
  { id: 'analytics', label: 'الإحصائيات' },
  { id: 'settings', label: 'الإعدادات' },
]
