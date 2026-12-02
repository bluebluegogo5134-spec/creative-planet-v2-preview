import { CREATIVE_TYPES, type ActivityDefinition, type CreativeSession, type GoalVersion } from './model'

export const DEFAULT_ACTIVITIES: ActivityDefinition[] = [
  ...CREATIVE_TYPES.map((name) => ({ id: `builtin:${name}`, name, icon: (name === '研究' || name === '阅读输入' ? 'book' : 'feather') as ActivityDefinition['icon'], countsAsGoal: true, active: true })),
  { id: 'builtin:健身', name: '健身', icon: 'gym', countsAsGoal: false, active: true },
  { id: 'builtin:学习', name: '学习', icon: 'book', countsAsGoal: false, active: true },
  { id: 'builtin:自由', name: '自由', icon: 'star', countsAsGoal: false, active: true }
]

export function activityFor(name: string, activities: ActivityDefinition[]): ActivityDefinition | undefined {
  return activities.find((activity) => activity.name === name)
}

export function resolveSession(session: CreativeSession, activities: ActivityDefinition[]): CreativeSession {
  const activity = activities.find((item) => item.id === (session.activityId ?? `builtin:${session.type}`))
  return { ...session, activityId: activity?.id ?? session.activityId, type: activity?.name ?? session.type,
    countsAsGoal: session.countsAsGoal ?? (session.type !== '健身') }
}

export function goalForWeek(versions: GoalVersion[], week: string): GoalVersion {
  return [...versions].filter((version) => version.effectiveWeek <= week)
    .sort((a, b) => b.effectiveWeek.localeCompare(a.effectiveWeek))[0]
    ?? { effectiveWeek: '0000-01-01', nodes: 4, minutes: 840 }
}
