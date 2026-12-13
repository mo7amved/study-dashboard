import { createDefaultState } from '../src/lib/storage.js'

export const TODAY = '2026-12-10' // a Thursday

let n = 0
export function makeTask(over = {}) {
  n++
  return {
    id: `t${n}`,
    title: `Task ${n}`,
    subjectId: 'arabic',
    lessonId: null,
    kind: 'backlog',
    minutes: 45,
    scheduled: null,
    deadline: null,
    priority: 'normal',
    locked: false,
    done: false,
    createdAt: '2026-12-01',
    completedAt: null,
    ...over,
  }
}

export function makeSettings(over = {}) {
  return { ...createDefaultState(TODAY).settings, ...over }
}

export function deepFreeze(o) {
  if (o && typeof o === 'object' && !Object.isFrozen(o)) {
    Object.freeze(o)
    Object.values(o).forEach(deepFreeze)
  }
  return o
}
