import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from './db'
import { prepareFormalPhase2 } from './prepare-phase2'

const now = Date.parse('2026-12-02T12:00:00+08:00')

describe('formal Phase 2 bootstrap', () => {
  beforeEach(async () => {
    await db.delete()
    await db.open()
  })
  afterEach(() => vi.unstubAllGlobals())

  it('seeds a truly empty formal database without opening the test database', async () => {
    await prepareFormalPhase2(now)
    expect(db.name).toBe('creativePlanetV2')
    expect((await db.appState.get('schemaVersion'))?.value).toBe(2)
    expect(await db.projects.count()).toBe(3)
    expect(await db.weekPlans.count()).toBe(7)
    expect((await indexedDB.databases()).map(row => row.name)).not.toContain('creativePlanetCustomizationPreview')
  })

  it('retains legacy localStorage migration on a genuinely empty database', async () => {
    const getItem = vi.fn((key: string) => key === 'creativePlanetSingleScreenV2'
      ? JSON.stringify({ projects: [{ id: 'saved', name: '旧版项目', next: '继续写', stage: '第一稿' }], currentProject: 'saved' })
      : null)
    vi.stubGlobal('localStorage', { getItem })
    await prepareFormalPhase2(now)
    expect(await db.projects.count()).toBe(1)
    expect((await db.projects.get('saved'))?.name).toBe('旧版项目')
    expect((await db.appState.get('legacyImported'))?.value).toBe(true)
    expect(getItem).toHaveBeenCalledWith('creativePlanetSingleScreenV2')
  })

  it('adds only a marker to a populated backup missing its marker', async () => {
    const project = { id: 'p1', name: '保留原项目', stage: '阶段', nextAction: '继续', status: 'active' as const, createdAt: 1, updatedAt: 2 }
    const earlierReview = { weekStart: '2026-11-23', done: '旧复盘', nextWeekGoal: '下一步', createdAt: 1, updatedAt: 2 }
    await db.projects.put(project)
    await db.weekReviews.put(earlierReview)
    await db.appState.put({ key: 'personal', value: { nick: '保留' } })
    const getItem = vi.fn()
    vi.stubGlobal('localStorage', { getItem })
    await prepareFormalPhase2(now)
    expect(await db.projects.toArray()).toEqual([project])
    expect(await db.weekReviews.toArray()).toEqual([earlierReview])
    expect(await db.weekPlans.count()).toBe(0)
    expect((await db.appState.get('schemaVersion'))?.value).toBe(2)
    expect((await db.appState.get('personal'))?.value).toEqual({ nick: '保留' })
    expect(getItem).not.toHaveBeenCalled()
  })

  it('does not touch data in an already initialized database even if intentionally empty', async () => {
    const marker = { key: 'schemaVersion', value: 2 }
    await db.appState.put(marker)
    await prepareFormalPhase2(now)
    expect(await db.appState.toArray()).toEqual([marker])
    expect(await db.projects.count()).toBe(0)
    expect(await db.weekPlans.count()).toBe(0)
  })
})
