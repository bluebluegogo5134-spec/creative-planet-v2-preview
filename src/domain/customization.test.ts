import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '../data/db'
import { useAppStore } from '../store/useAppStore'
import { DEFAULT_ACTIVITIES, goalForWeek } from './customization'
import { summarizeWeek } from './weekly'
import { createBackup, restoreBackup } from '../data/backup'
import { getWeekStart, addDaysKey } from './date'

describe('custom activities, plans and historical compatibility', () => {
  beforeEach(async () => {
    await db.delete(); await db.open()
    useAppStore.setState({ ready: false, busy: false, error: null, activities: DEFAULT_ACTIVITIES, goals: [] })
    await useAppStore.getState().init()
  })
  const store = () => useAppStore.getState()

  it('adds a custom type and records its goal classification', async () => {
    await store().saveActivities([...store().activities, { id: 'listening', name: '英语听力', icon: 'book', active: true, countsAsGoal: false }])
    await store().addManualSession({ projectId: null, dateKey: '2026-12-02', type: '英语听力', minutes: 60, done: '听懂一段访谈' })
    expect(store().sessions[0]).toMatchObject({ type: '英语听力', activityId: 'listening', countsAsGoal: false })
    expect(summarizeWeek(store().sessions, '2026-11-30').creativeMinutes).toBe(0)
  })

  it('renames and disables an activity without changing historical goal results', async () => {
    await store().addManualSession({ projectId: 'p1', dateKey: '2026-12-02', type: '写作', minutes: 45, done: '初稿' })
    await store().saveActivities(store().activities.map((item) => item.name === '写作' ? { ...item, name: '文字创作', active: false, countsAsGoal: false } : item))
    expect(store().sessions[0]).toMatchObject({ type: '文字创作', countsAsGoal: true })
    expect(summarizeWeek(store().sessions, '2026-11-30').nodeCount).toBe(1)
    const record = store().sessions[0]
    await store().updateSession(record.id, { dateKey: record.dateKey, projectId: 'p1', type: '文字创作', minutes: 50, done: '修订', nextAction: '', mood: '' })
    expect(store().sessions[0].countsAsGoal).toBe(true)
  })

  it('retains legacy entries and freezes their classification before renaming', async () => {
    await store().addManualSession({ projectId: 'p1', dateKey: '2026-12-02', type: '采访', minutes: 40, done: '' })
    const legacy = store().sessions[0]
    await db.sessions.put({ ...legacy, activityId: undefined, countsAsGoal: undefined })
    await store().saveActivities(store().activities.map((item) => item.name === '采访' ? { ...item, name: '深度访谈', countsAsGoal: false } : item))
    expect(store().sessions[0]).toMatchObject({ type: '深度访谈', countsAsGoal: true })
  })

  it('stores multiple tasks on a day and removes deleted tasks, including an entirely empty week', async () => {
    const week = getWeekStart(Date.now())
    const first = store().weekPlan[0]
    await store().saveWeekPlan([first, { ...first, id: 'second', type: '学习', note: '读一章书', countsAsPlannedNode: false }])
    expect(store().weekPlan).toHaveLength(2)
    await store().saveWeekPlan([first])
    expect(await db.weekPlans.get('second')).toBeUndefined()
    await store().saveWeekPlan([])
    expect(await db.weekPlans.where('weekStart').equals(week).count()).toBe(0)
    await store().saveActivities(store().activities)
    expect(store().weekPlan).toHaveLength(0)
  })

  it('keeps previous goals unchanged and rejects backdated changes', async () => {
    const week = getWeekStart(Date.now())
    await store().saveGoal({ effectiveWeek: week, nodes: 2, minutes: 120 })
    expect(goalForWeek(store().goals, addDaysKey(week, -7)).nodes).toBe(4)
    expect(goalForWeek(store().goals, week).nodes).toBe(2)
    await store().saveGoal({ effectiveWeek: addDaysKey(week, -7), nodes: 1, minutes: 30 })
    expect(store().error).toBeTruthy()
    expect(store().goals).toHaveLength(1)
  })

  it('round-trips custom definitions, goals, tasks and classification through backup', async () => {
    const week = getWeekStart(Date.now())
    await store().saveActivities([...store().activities, { id: 'custom', name: '练琴', icon: 'star', active: true, countsAsGoal: true }])
    await store().saveGoal({ effectiveWeek: week, nodes: 3, minutes: 180 })
    await store().addManualSession({ projectId: 'p1', dateKey: addDaysKey(week, 1), type: '练琴', minutes: 40, done: '练习第一节' })
    const backup = await createBackup()
    await restoreBackup(backup)
    useAppStore.setState({ ready: false }); await store().init()
    expect(store().activities.some((item) => item.name === '练琴')).toBe(true)
    expect(store().sessions[0].countsAsGoal).toBe(true)
    expect(store().goals[0].nodes).toBe(3)
  })
})
