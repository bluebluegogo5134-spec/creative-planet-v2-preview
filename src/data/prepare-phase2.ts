import { bootstrapDatabase } from './bootstrap'
import { db } from './db'

/**
 * Prepare only the formal database before starting the shared Phase 2 runtime.
 * A restored/partially populated database without the marker is not a fresh
 * install. Never seed over it, nor replay a legacy import into it.
 */
export async function prepareFormalPhase2(now = Date.now()): Promise<void> {
  // Fast path: the shared runtime can do its normal week-plan maintenance.
  if (await db.appState.get('schemaVersion')) return

  const tables = [db.projects, db.sessions, db.weekPlans, db.weekReviews, db.appState]
  await db.transaction('rw', tables, async () => {
    // Another tab may have completed the initialization while we waited.
    if (await db.appState.get('schemaVersion')) return
    const counts = await Promise.all(tables.map(table => table.count()))
    if (counts.some(Boolean)) {
      await db.appState.put({ key: 'schemaVersion', value: 2 })
      return
    }

    // Retains the released app's legacy localStorage import and first-run defaults.
    await bootstrapDatabase(now)
  })
}
