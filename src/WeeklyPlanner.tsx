import { useEffect, useState } from 'react'
import { ActivityManager, ActivitySelect } from './Customization'
import { useAppStore } from './store/useAppStore'
import { addDaysKey, getWeekStart } from './domain/date'
import { activityFor, goalForWeek } from './domain/customization'
import type { DayPeriod, WeekPlanItem } from './domain/model'

const periods: DayPeriod[] = ['上午', '下午', '晚上']
const days = ['周一', '周二', '周三', '周四', '周五', '周六', '周日']

export function WeeklyPlanner() {
  const plan = useAppStore((state) => state.weekPlan)
  const activities = useAppStore((state) => state.activities)
  const projects = useAppStore((state) => state.projects)
  const goals = useAppStore((state) => state.goals)
  const saveWeekPlan = useAppStore((state) => state.saveWeekPlan)
  const saveGoal = useAppStore((state) => state.saveGoal)
  const previousWeekPlan = useAppStore((state) => state.previousWeekPlan)
  const week = getWeekStart(Date.now())
  const goal = goalForWeek(goals, week)
  const [draft, setDraft] = useState(plan)
  const [selectedDay, setSelectedDay] = useState(0)
  const [targets, setTargets] = useState<number[]>([])
  const [notice, setNotice] = useState('')
  const [nodes, setNodes] = useState(goal.nodes)
  const [hours, setHours] = useState(goal.minutes / 60)
  const [effectiveWeek, setEffectiveWeek] = useState(week)
  const savedPlanKey = JSON.stringify(plan)
  useEffect(() => setDraft(plan), [savedPlanKey])
  useEffect(() => { const next = goalForWeek(goals, effectiveWeek); setNodes(next.nodes); setHours(next.minutes / 60) }, [goals, effectiveWeek])
  const changed = JSON.stringify(draft) !== JSON.stringify(plan)
  const todayItems = draft.filter((item) => item.dayIndex === selectedDay)
  function update(id: string, patch: Partial<WeekPlanItem>) { setDraft((items) => items.map((item) => item.id === id ? { ...item, ...patch } : item)); setNotice('') }
  function add() {
    setDraft((items) => [...items, { id: crypto.randomUUID(), weekStart: week, dayIndex: selectedDay, dayLabel: days[selectedDay], type: '创作', periods: ['晚上'], start: '', end: '', countsAsPlannedNode: true, note: '', projectId: null, updatedAt: Date.now() }])
  }
  async function copyLast() {
    const previous = await previousWeekPlan()
    if (!previous.length) { setNotice('上周还没有计划，可先添加本周安排。'); return }
    if (changed && !window.confirm('沿用上周会替换当前草稿，是否继续？')) return
    setDraft(previous.map((item) => ({ ...item, id: crypto.randomUUID(), weekStart: week, updatedAt: Date.now() })))
    setNotice('已载入上周安排，检查后保存。')
  }
  function copyDay() {
    setDraft((items) => [...items.filter((item) => !targets.includes(item.dayIndex)), ...targets.flatMap((dayIndex) => todayItems.map((item) => ({ ...item, id: crypto.randomUUID(), dayIndex, dayLabel: days[dayIndex] })))])
    setTargets([]); setNotice('已复制到所选日期，保存后生效。')
  }
  return <>
    <article className="card weekly-goal-card"><p className="eyebrow">本周创作边界</p><h2>{goal.nodes} 个节点 · {goal.minutes / 60} 小时</h2><p>同一天计入目标的活动累计满 30 分钟，点亮一个节点。计划之外的记录也会计入。</p><details><summary>调整每周目标</summary><div className="two-column-form"><label>节点数<input type="number" min={1} max={7} value={nodes} onChange={(event) => setNodes(Number(event.target.value))} /></label><label>小时<input type="number" min={0.5} max={168} step={0.5} value={hours} onChange={(event) => setHours(Number(event.target.value))} /></label></div><label>从哪一周开始（周一）<input type="date" min={week} step={7} value={effectiveWeek} onChange={(event) => setEffectiveWeek(event.target.value)} /></label><button type="button" className="secondary-button" onClick={async () => { await saveGoal({ effectiveWeek, nodes, minutes: hours * 60 }); if (!useAppStore.getState().error) setNotice('目标已保存，已结束的周不会受影响。') }}>保存目标</button></details></article>
    <article className="card weekly-planner"><div className="section-heading"><h2>给这一周留出时间</h2><button type="button" className="text-button" onClick={() => void copyLast()}>沿用上周</button></div><div className="week-calendar" aria-label="选择日期">{days.map((day, index) => <button key={day} type="button" className={`calendar-day ${selectedDay === index ? 'selected' : ''}`} onClick={() => setSelectedDay(index)}><b>{day.slice(1)}</b><small>{draft.filter((item) => item.dayIndex === index).length} 项</small></button>)}</div>
      <div className="day-plan-editor"><div className="section-heading"><div><p className="eyebrow">{addDaysKey(week, selectedDay)}</p><h2>{days[selectedDay]}的安排</h2></div><button type="button" className="text-button" onClick={add}>＋ 添加安排</button></div>{!todayItems.length && <p className="empty-copy">留白也可以。需要时再添加一项安排。</p>}{todayItems.map((item) => {
        const name = activities.find((activity) => activity.id === item.activityId)?.name ?? item.type
        const isLegacyCreative = item.type === '创作' && !item.activityId
        return <section className="plan-entry" key={item.id}><div className="section-heading"><span className="eyebrow">{item.periods?.join(' · ') || '灵活安排'}</span><button type="button" className="text-button" onClick={() => setDraft((items) => items.filter((entry) => entry.id !== item.id))}>移除安排</button></div><ActivitySelect value={isLegacyCreative ? '创作连接' : name} onChange={(type) => { const activity = activityFor(type, activities); update(item.id, { type, activityId: activity?.id, countsAsPlannedNode: activity?.countsAsGoal ?? false }) }} /><label>关联项目（可选）<select value={item.projectId ?? ''} onChange={(event) => update(item.id, { projectId: event.target.value || null })}><option value="">不关联项目</option>{projects.filter((project) => project.status === 'active' || project.id === item.projectId).map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}</select></label><label>具体任务（可选）<input value={item.note} onChange={(event) => update(item.id, { note: event.target.value })} placeholder="例如：整理第二位受访者的采访" /></label><div className="period-choice-grid" aria-label="大致时段，可多选">{periods.map((period) => <button type="button" key={period} className={item.periods?.includes(period) ? 'selected' : ''} aria-pressed={item.periods?.includes(period)} onClick={() => update(item.id, { periods: item.periods?.includes(period) ? item.periods.filter((value) => value !== period) : [...(item.periods ?? []), period] })}>{period}</button>)}</div></section>
      })}</div>
      <details className="copy-day"><summary>复制当天安排到其他日期</summary><p className="muted-copy">会替换所选日期的全部安排；保存前仍可修改。</p><div className="copy-targets">{days.map((day, index) => index !== selectedDay && <label className="check-label" key={day}><input type="checkbox" checked={targets.includes(index)} onChange={() => setTargets((values) => values.includes(index) ? values.filter((value) => value !== index) : [...values, index])} />{day}</label>)}</div><button type="button" className="secondary-button" disabled={!targets.length} onClick={copyDay}>复制到所选日期</button></details>
      <button className="primary-button save-week-button" disabled={!changed} type="button" onClick={async () => { await saveWeekPlan(draft); if (!useAppStore.getState().error) setNotice('本周计划已保存') }}>{changed ? '保存本周计划' : '本周计划已保存'}</button><p role="status">{notice}</p>
    </article><ActivityManager />
  </>
}
