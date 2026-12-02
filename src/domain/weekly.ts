import { isDateInWeek } from './date'
import type { CreativeSession, WeeklySummary, GoalVersion } from './model'
import { goalForWeek } from './customization'

export const WEEKLY_NODE_GOAL = 4
export const WEEKLY_MINUTE_GOAL = 14 * 60
export const CREATIVE_NODE_MINUTES = 30

export function isCreativeSession(session: CreativeSession): boolean {
  return (session.countsAsGoal ?? session.type !== '健身') && session.durationMinutes > 0
}

export function summarizeWeek(sessions: CreativeSession[], weekStart: string, goals: GoalVersion[] = []): WeeklySummary {
  const goal = goalForWeek(goals, weekStart)
  const inWeek = sessions.filter((session) => isDateInWeek(session.dateKey, weekStart))
  const creative = inWeek.filter(isCreativeSession)
  const minutesByDate = creative.reduce<Record<string, number>>((totals, session) => {
    totals[session.dateKey] = (totals[session.dateKey] ?? 0) + session.durationMinutes
    return totals
  }, {})
  const nodeDateKeys = Object.entries(minutesByDate)
    .filter(([, minutes]) => minutes >= CREATIVE_NODE_MINUTES)
    .map(([dateKey]) => dateKey)
    .sort()
  const creativeMinutes = creative.reduce(
    (total, session) => total + session.durationMinutes,
    0
  )
  const gymCount = inWeek.filter((session) => session.activityId === 'builtin:健身' || (!session.activityId && session.type === '健身')).length

  return {
    nodeCount: nodeDateKeys.length,
    creativeMinutes,
    gymCount,
    passed: nodeDateKeys.length >= goal.nodes && creativeMinutes >= goal.minutes,
    nodeDateKeys
  }
}
